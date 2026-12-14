import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import {
  BatteryCharging, CalendarCheck, ChevronRight, CircleGauge, Menu, Phone,
  ShieldCheck, Wrench, X, Zap, LayoutDashboard, CalendarDays, Users,
  Package, ClipboardCheck, Search, Download,
  ArrowRight, Box, CircleDollarSign, Eye, EyeOff,
  Disc3, Lightbulb, Gauge, Battery, MapPin, Bike, Cog
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import axios from 'axios'
import type { AxiosProgressEvent } from 'axios'
import DepotOrderButton from './components/ui/depot-order-button'
import EveeSideNav from './components/ui/evee-side-nav'
import AdminResourcePage from './components/admin/AdminResourcePage'
import { CardFolder } from '@/components/ui/card-folder'
import { DigitSwap } from '@/components/ui/card-folder-utils/digit-swap'
import api, {
  ApiConfigurationError,
  ApiResponseError,
  apiConfigurationError,
  parseApiArray,
  parseApiArrayField,
  parseApiPage,
  parseApiRecord,
} from './lib/api'
const copyrightYear = new Date().getFullYear()

/* ============================================================
   SERVICE DATA — Extended with Scooter + Bike specific services
   ============================================================ */
const featuredServices = [
  { icon: Wrench, title: 'General Maintenance', text: 'Routine service and maintenance to help keep your ride dependable.' },
  { icon: BatteryCharging, title: 'Battery Inspection', text: 'Battery health and charging system inspection for electric scooters.' },
  { icon: Zap, title: 'Electrical System Inspection', text: 'Diagnosis of lights, wiring, switches and electrical components.' },
  { icon: Disc3, title: 'Brake Inspection', text: 'Inspection of brake components and adjustments as required.' },
  { icon: Cog, title: 'Motor Inspection', text: 'Motor and drivetrain inspection and diagnostics.' },
  { icon: CircleGauge, title: 'Tyre Replacement', text: 'Tyre inspection and replacement when required.' },
]

const serviceIcons: Record<string, LucideIcon> = {
  'general-maintenance': Wrench,
  'brake-inspection': Disc3,
  'electrical-inspection': Zap,
  'battery-inspection': BatteryCharging,
  'motor-inspection': Cog,
  'tyre-replacement': CircleGauge,
}

const vehicleTypes = [
  { id: 'scooter', label: 'EVEE Scooter', icon: BatteryCharging, note: 'Electric scooter service' },
  { id: 'bike', label: 'Motorcycle', icon: Bike, note: 'Ask about service availability' },
] as const

type ServiceRecord = {
  id: number
  name: string
  slug: string
  description: string
  price: number | string | null
  duration_minutes: number | null
}

type ProductRecord = {
  id: number
  name: string
  description: string | null
  price: number | string
  stock: number
  image?: string | null
  sku?: string | null
}

type ProductDetailRecord = ProductRecord & {
  category?: ProductCategory | null
  specifications?: unknown
}

type SiteMediaPlacement = 'hero' | 'card' | 'banner' | 'gallery'

type SiteMedia = {
  id: number
  placement: SiteMediaPlacement
  slot: number | null
  media_type: 'image' | 'video'
  media_url: string
  title: string
  subtitle: string | null
  description: string | null
  alt_text: string | null
  cta_label: string | null
  cta_url: string | null
  sort_order: number
  is_active?: boolean
  created_at?: string
}

type ProductCategory = {
  id: number
  name: string
  slug: string
}

type BookingRecord = {
  id: number
  reference: string
  scooter_model: string
  status: string
  created_at: string
}

type BookingPageData = {
  data: BookingRecord[]
  total: number
}

type DashboardStats = {
  bookings: number
  customers: number
  pending_bookings: number
  completed_jobs: number
  confirmed_bookings: number
  technicians: number
  products: number
  low_stock_products: number
  revenue: number | string
  total_sales: number | string
  todays_sales: number | string
  monthly_sales: number | string
  total_orders: number
  total_purchases: number | string
  total_expenses: number | string
  outstanding_payments: number | string
  inventory_value: number | string
  service_bookings: number
  completed_services: number
}

type SalesReport = {
  gross_sales: number
  discounts: number
  taxes: number
  payments_received: number
  outstanding: number
}

type CustomerRecord = {
  id: number
  name: string
  email: string
  phone: string | null
  address: string | null
  created_at: string
}

type InventoryRecord = {
  id: number
  name: string
  sku: string | null
  price: number | string
  stock: number
  minimum_stock: number
  active: boolean
  inventory_quantity: number | null
  updated_at: string
}

type TechnicianRecord = {
  id: number
  full_name: string | null
  active: boolean
  email: string | null
  phone: string | null
  created_at: string
}

type AdminModuleRecord = {
  id: number
  name?: string
  title?: string
  reference?: string
  email?: string
  role_name?: string
  active?: boolean
  status?: string
  price?: number | string
  stock?: number
  sku?: string
  key?: string
  value?: string
}

type AdminProfileRecord = {
  id: number
  name: string
  email: string
  phone: string | null
  role_name: string
  active: boolean
  active_sessions: number
  created_at: string
}

type ActivityRecord = {
  id: number
  action: string
  subject_type: string | null
  subject_id: number | null
  changes: string | null
  created_at: string
  user_name: string | null
  user_email: string | null
}

function productImageUrl(image: string) {
  if (/^https?:\/\//i.test(image)) return image
  const origin = new URL(api.defaults.baseURL || window.location.origin, window.location.origin).origin
  const path = image.startsWith('/') ? image : `/storage/${image.replace(/^storage\//, '')}`
  return new URL(path, origin).toString()
}

function mediaCtaTarget(url: string | null) {
  const value = url?.trim()
  if (!value) return null
  if (value.startsWith('/') && !value.startsWith('//')) return { href: value, external: false }
  if (value.startsWith('#')) return { href: value, external: false }
  try {
    const target = new URL(value)
    if (target.protocol === 'https:' || target.protocol === 'http:') return { href: target.toString(), external: true }
  } catch {
    return null
  }
  return null
}

function apiErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiConfigurationError || error instanceof ApiResponseError) return error.message
  if (!axios.isAxiosError(error)) return fallback
  const response = error.response?.data as { message?: unknown; errors?: Record<string, unknown> } | undefined
  if (typeof response?.message === 'string') return response.message
  const firstFieldError = Object.values(response?.errors ?? {}).flat().find(value => typeof value === 'string')
  return typeof firstFieldError === 'string' ? firstFieldError : fallback
}

function ProductArtwork({ product, className = '' }: { product: ProductRecord; className?: string }) {
  const [imageFailed, setImageFailed] = useState(false)
  const image = product.image ? productImageUrl(product.image) : ''

  return (
    <div className={`product-image-frame ${className}`}>
      {image && !imageFailed ? (
        <img
          src={image}
          alt={product.name}
          loading="lazy"
          decoding="async"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className="product-image-empty" role="img" aria-label={`${product.name}: product image not supplied`}>
          <Box size={34} strokeWidth={1.2} />
          <span>Product image not supplied</span>
        </div>
      )}
    </div>
  )
}

type SaleRecord = {
  id: number
  reference: string
  customer_name: string
  phone: string
  total: number | string
  paid_amount: number | string
  payment_status: string
  created_at: string
}

type PurchaseRecord = {
  id: number
  reference: string
  business_name: string
  status: string
  total: number | string
  paid_amount: number | string
  payment_status: string
  created_at: string
}

type ExpenseRecord = {
  id: number
  reference: string
  category_name: string
  description: string
  amount: number | string
  expense_date: string
  payment_method: string
}

type InvoiceRecord = {
  id: number
  reference: string
  customer_name: string | null
  total: number | string
  status: string
  paid_amount: number | string
  remaining_amount: number | string
  created_at: string
}

type CustomerProfile = {
  user: {
    name: string
    email: string
    phone: string | null
  }
}

type CustomerOrderRecord = {
  id: number
  reference: string
  total: number | string
  status: string
  payment_status: string
}

type NotificationRecord = {
  id: number
  type: string
  message: string
}

type TechnicianJobRecord = {
  id: number
  reference: string
  scooter_model: string
  preferred_date: string
  preferred_time: string
  status: string
}

type CartItemRecord = {
  id: number
  name: string
  sku: string | null
  stock: number
  active: boolean
  quantity: number
  current_price: number | string
}

type CartRecord = {
  session_id?: string
  items: CartItemRecord[]
  subtotal: number | string
}

type TrackedBooking = {
  reference: string
  status: string
  scooter_model: string
  preferred_date: string
  preferred_time: string
}

type TrackedOrder = {
  reference: string
  status: string
  payment_status: string
  timeline?: Array<{ id: number; status: string; created_at: string }>
}

type CheckoutResult = {
  reference: string
  status: string
  payment_status: string
}

async function fetchCart(sessionId: string): Promise<CartRecord> {
  const { data } = await api.get<unknown>('/cart', { params: { session_id: sessionId } })
  const cartData = parseApiRecord<Omit<CartRecord, 'items'>>(data, '/cart')
  return { ...cartData, items: parseApiArrayField<CartItemRecord>(data, 'items', '/cart') }
}

function useServiceCatalog() {
  const [services, setServices] = useState<ServiceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get<unknown>('/services')
      .then(({ data }) => { if (active) setServices(parseApiArray<ServiceRecord>(data, '/services')) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load services. Please try again shortly.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [retryKey])

  const retry = () => {
    setError('')
    setLoading(true)
    setRetryKey(key => key + 1)
  }

  return { services, loading, error, retry }
}

/* ============================================================
   HEADER
   ============================================================ */
function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const navLinkClass = (path: string) => location.pathname === path ? 'active' : undefined
  return (
    <header className="nav">
      <Link className="brand" to="/" aria-label="EVEE Service Center home">
        <span className="brand-mark">E</span>
        <span><strong>EVEE</strong><small>SERVICE CENTER</small></span>
      </Link>
      <nav id="primary-navigation" className={menuOpen ? 'nav-links open' : 'nav-links'} aria-label="Main navigation">
        <Link className={navLinkClass('/')} to="/" onClick={() => setMenuOpen(false)}>Home</Link>
        <Link className={navLinkClass('/contact')} to="/contact" onClick={() => setMenuOpen(false)}>About & contact</Link>
        <Link className={navLinkClass('/vehicles')} to="/vehicles" onClick={() => setMenuOpen(false)}>Products</Link>
        <Link className={navLinkClass('/services')} to="/services" onClick={() => setMenuOpen(false)}>Services</Link>
        <Link to="/#savings" onClick={() => setMenuOpen(false)}>Cost calculator</Link>
        <Link className="mobile-nav-book" to="/booking" onClick={() => setMenuOpen(false)}>Book a service <ArrowRight size={16} /></Link>
      </nav>
      <div className="nav-actions">
        <a className="phone-link" href="tel:+923194209660" aria-label="Call EVEE service center"><Phone size={17} /></a>
        <Link className="nav-icon-link" to="/account" aria-label="Customer account"><Users size={18} /></Link>
        <Link className="nav-icon-link nav-cart" to="/cart" aria-label="Shopping cart"><Package size={18} /></Link>
        <Link className="button button-small nav-book" to="/booking">Book service</Link>
      </div>
      <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation" aria-expanded={menuOpen} aria-controls="primary-navigation">{menuOpen ? <X /> : <Menu />}</button>
    </header>
  )
}

/* ============================================================
   SERVICE TIMELINE
   ============================================================ */
function ServiceTimeline() {
  const sectionRef = useRef<HTMLElement>(null)
  const reducedMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  })
  const trackX = useTransform(scrollYProgress, [0, 1], ['0%', '-65%'])
  const progressScale = useTransform(scrollYProgress, [0, 1], [0.06, 1])
  const steps = [
    { number: '01', title: 'Request a service', text: 'Share your contact details, scooter or bike information and the concern you want the workshop to look at.', icon: CalendarCheck },
    { number: '02', title: 'Workshop inspection', text: 'The service team reviews the request and checks your EVEE scooter or bike to understand the reported issue.', icon: CircleGauge },
    { number: '03', title: 'Discuss next steps', text: 'Review the recommended work and any quotation with the team before repairs proceed.', icon: ClipboardCheck },
    { number: '04', title: 'Service and updates', text: 'Maintenance, diagnostics or repair is carried out as agreed, with live status through service tracking.', icon: Wrench },
    { number: '05', title: 'Back to your ride', text: 'Collect your scooter or bike from the service center and ask the team about any care guidance.', icon: Zap },
  ]

  return (
    <section ref={sectionRef} className={`service-timeline${reducedMotion ? ' is-static' : ''}`} id="journey" aria-labelledby="timeline-title">
      <div className="timeline-sticky">
        <div className="timeline-heading">
          <div><span className="eyebrow">YOUR SERVICE JOURNEY</span><h2 id="timeline-title">A clearer path<br />back to your ride.</h2></div>
          <p>From your first request to collection, see how service moves forward for your EVEE scooter or bike.</p>
        </div>
        <motion.div className="timeline-track" style={{ x: reducedMotion ? 0 : trackX }}>
          {steps.map(({ number, title, text, icon: Icon }) => (
            <article className="timeline-card" key={number}>
              <span className="timeline-number">{number} <i /></span>
              <div className="timeline-icon"><Icon size={22} strokeWidth={1.6} /></div>
              <span className="timeline-step-label">EVEE SERVICE / {number}</span>
              <h3>{title}</h3>
              <p>{text}</p>
              {number === '01' && <Link to="/booking" className="text-link">Start a booking <ArrowRight size={15} /></Link>}
              {number === '04' && <Link to="/track" className="text-link">Track a service <ArrowRight size={15} /></Link>}
            </article>
          ))}
        </motion.div>
        <div className="timeline-progress" aria-hidden="true"><motion.span style={{ scaleX: reducedMotion ? 1 : progressScale }} /></div>
        <div className="timeline-footer"><span>KEEP YOUR EVEE MOVING</span><span>SCROLL TO FOLLOW THE JOURNEY <ArrowRight size={14} /></span></div>
      </div>
    </section>
  )
}

/* ============================================================
   VEHICLE SELECTOR (Scooter vs Bike)
   ============================================================ */
function VehicleShowcase() {
  const [active, setActive] = useState<'scooter' | 'bike'>('scooter')
  const reducedMotion = useReducedMotion()

  const vehicleDetails = {
    scooter: {
      eyebrow: 'ELECTRIC SCOOTER SERVICE',
      title: 'EVEE electric scooter',
      description: 'Request an inspection for battery, motor, electrical or braking concerns. The workshop confirms findings and recommendations after assessment.',
      checks: [
        { icon: Battery, label: 'Battery', value: 'Health & charging' },
        { icon: Gauge, label: 'Motor', value: 'Inspection' },
        { icon: Zap, label: 'Electrical', value: 'System check' },
        { icon: Disc3, label: 'Brakes', value: 'Safety inspection' },
      ],
    },
    bike: {
      eyebrow: 'MOTORCYCLE SERVICE REQUEST',
      title: 'Motorcycle care',
      description: 'Share your motorcycle model and the issue you are experiencing. Contact the workshop to confirm service availability before your visit.',
      checks: [
        { icon: Cog, label: 'Engine', value: 'Inspection request' },
        { icon: Bike, label: 'Drive', value: 'Condition check' },
        { icon: Disc3, label: 'Brakes', value: 'Safety inspection' },
        { icon: Lightbulb, label: 'Electrical', value: 'System check' },
      ],
    },
  } as const
  const details = vehicleDetails[active]

  return (
    <section className="vehicle-showcase-section">
      <div className="vehicle-showcase-inner">
        <div className="vehicle-showcase-head">
          <span className="eyebrow">OUR VEHICLES / 05</span>
          <h2>Two rides.<br /><em>One standard of care.</em></h2>
          <p>Choose your vehicle to see the inspection options and request the right service.</p>
        </div>

        <div className="vehicle-tabs" role="group" aria-label="Vehicle types">
          {vehicleTypes.map(({ id, label, icon: Icon, note }) => (
            <button
              key={id}
              type="button"
              aria-pressed={active === id}
              className={`vehicle-tab${active === id ? ' active' : ''}`}
              onClick={() => setActive(id)}
            >
              <Icon size={24} strokeWidth={1.6} />
              <span className="vehicle-tab-label">{label}</span>
              <span className="vehicle-tab-note">{note}</span>
            </button>
          ))}
        </div>

        <motion.div
          key={active}
          className="vehicle-panel"
          initial={reducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <div className="vehicle-panel-art" aria-label={`${active === 'scooter' ? 'Electric scooter' : 'Motorcycle'} service request`}>
            <div className="vehicle-service-visual">
              {active === 'scooter' ? <BatteryCharging size={72} strokeWidth={1.1} /> : <Bike size={72} strokeWidth={1.1} />}
              <span>WORKSHOP SERVICE REQUEST</span>
              <strong>{active === 'scooter' ? 'Electric scooter' : 'Motorcycle'}</strong>
              <small>Inspection confirmed after assessment</small>
            </div>
          </div>

          <div className="vehicle-panel-info">
            <span className="component-kicker">{details.eyebrow}</span>
            <h3>{details.title}</h3>
            <p>{details.description}</p>
            <div className="vehicle-specs">
              {details.checks.map(({ icon: Icon, label, value }) => (
                <div className="vehicle-spec" key={label}>
                  <Icon size={16} strokeWidth={1.6} />
                  <span className="vehicle-spec-label">{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <Link to="/booking" className="text-link">Request {active === 'scooter' ? 'scooter' : 'motorcycle'} service <ArrowRight size={15} /></Link>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

/* ============================================================
   SAVINGS CALCULATOR
   ============================================================ */
const formatPKR = (amount: number) => new Intl.NumberFormat('en-PK', {
  style: 'currency',
  currency: 'PKR',
  maximumFractionDigits: 0,
}).format(amount)

function SavingsCalculator() {
  const [assumptions, setAssumptions] = useState({
    dailyDistance: '',
    petrolPrice: '',
    petrolEfficiency: '',
    electricityPrice: '',
    evConsumption: '',
    petrolMaintenance: '',
    evMaintenance: '',
  })

  const dailyDistance = Number(assumptions.dailyDistance)
  const petrolPrice = Number(assumptions.petrolPrice)
  const petrolEfficiency = Number(assumptions.petrolEfficiency)
  const electricityPrice = Number(assumptions.electricityPrice)
  const evConsumption = Number(assumptions.evConsumption)
  const petrolMaintenance = Number(assumptions.petrolMaintenance)
  const evMaintenance = Number(assumptions.evMaintenance)
  const hasAllInputs = Object.values(assumptions).every(value => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0)
  const inputsInRange = hasAllInputs
    && dailyDistance > 0
    && petrolPrice > 0
    && petrolEfficiency > 0
    && electricityPrice > 0
    && evConsumption > 0

  const annualDistance = dailyDistance * 365
  const annualPetrolCost = annualDistance / petrolEfficiency * petrolPrice + petrolMaintenance * 12
  const annualEvCost = annualDistance * evConsumption / 100 * electricityPrice + evMaintenance * 12
  const difference = annualPetrolCost - annualEvCost
  const canCalculate = inputsInRange
    && Number.isFinite(annualDistance)
    && Number.isFinite(annualPetrolCost)
    && Number.isFinite(annualEvCost)
    && Number.isFinite(difference)

  const fields = [
    { key: 'dailyDistance', label: 'Daily distance', unit: 'km / day' },
    { key: 'petrolPrice', label: 'Petrol price', unit: 'PKR / litre' },
    { key: 'petrolEfficiency', label: 'Petrol bike efficiency', unit: 'km / litre' },
    { key: 'electricityPrice', label: 'Electricity cost', unit: 'PKR / unit' },
    { key: 'evConsumption', label: 'EV energy use', unit: 'kWh / 100 km' },
    { key: 'petrolMaintenance', label: 'Petrol maintenance', unit: 'PKR / month' },
    { key: 'evMaintenance', label: 'EV maintenance', unit: 'PKR / month' },
  ] as const

  return (
    <section className="savings-section" id="savings" aria-labelledby="savings-title">
      <div className="savings-heading">
        <span className="eyebrow">YOUR ROUTE / YOUR ASSUMPTIONS</span>
        <h2 id="savings-title">Make the numbers<br /><em>your own.</em></h2>
        <p>Compare estimated yearly running costs using values you provide. No vehicle performance or savings figures are assumed.</p>
      </div>
      <div className="savings-calculator">
        <div className="savings-inputs">
          {fields.map(({ key, label, unit }) => (
            <label className="savings-field" key={key}>
              <span>{label}</span>
              <span className="savings-input-wrap">
                <input
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={assumptions[key]}
                  onChange={event => setAssumptions(current => ({ ...current, [key]: event.target.value }))}
                  aria-label={`${label}, ${unit}`}
                />
                <small>{unit}</small>
              </span>
            </label>
          ))}
        </div>
        <div className="savings-results" aria-live="polite">
          <span className="savings-result-label">ESTIMATED ANNUAL COST</span>
          {canCalculate ? (
            <>
              <div className="savings-cost-row"><span>Petrol bike</span><strong>{formatPKR(annualPetrolCost)}</strong></div>
              <div className="savings-cost-row"><span>Electric vehicle</span><strong>{formatPKR(annualEvCost)}</strong></div>
              <div className="savings-total">
                <span>{difference >= 0 ? 'Estimated annual savings' : 'Estimated additional EV cost'}</span>
                <strong>{formatPKR(Math.abs(difference))}</strong>
              </div>
            </>
          ) : (
            <p className="savings-empty">Enter all seven values. Monthly maintenance can be zero; distance, prices, efficiency, and energy use must be greater than zero.</p>
          )}
          <small className="savings-disclaimer">Uses a 365-day year and your inputs only. Excludes purchase price, financing, insurance, and costs not entered above. This is an estimate, not a quote.</small>
        </div>
      </div>
    </section>
  )
}

function FAQSection() {
  const questions = [
    {
      question: 'How do I request workshop service?',
      answer: 'Use the booking form to share your contact details, vehicle information, and preferred appointment slot. The workshop reviews the request and confirms next steps.',
    },
    {
      question: 'Where can I see current EVEE product information?',
      answer: 'Browse the product catalog for details currently published by EVEE. Price, stock, images, and specifications appear only when supplied in the catalog.',
    },
    {
      question: 'Can I add a product to my cart?',
      answer: 'Open a product page to review its current availability. Add to cart is disabled when the catalog reports no stock, and the order is submitted through the existing cart flow.',
    },
  ]

  return (
    <section className="faq-section" aria-labelledby="faq-title">
      <div className="faq-heading">
        <span className="eyebrow">GOOD TO KNOW</span>
        <h2 id="faq-title">Clear answers.<br /><em>No guesswork.</em></h2>
      </div>
      <div className="faq-list">
        {questions.map(({ question, answer }) => (
          <details className="faq-item" key={question}>
            <summary>{question}<span aria-hidden="true">+</span></summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

/* ============================================================
   SITE MEDIA
   ============================================================ */
function SiteMediaElement({ media, className = '', hero = false, autoPlayVideo = true }: { media: SiteMedia; className?: string; hero?: boolean; autoPlayVideo?: boolean }) {
  const src = productImageUrl(media.media_url)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playbackBlocked, setPlaybackBlocked] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!hero || !video) return
    if (!autoPlayVideo) {
      video.pause()
      return
    }
    void video.play().then(() => setPlaybackBlocked(false)).catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setPlaybackBlocked(true)
    })
  }, [autoPlayVideo, hero, media.id])

  if (media.media_type === 'video') {
    return (
      <video
        ref={videoRef}
        className={className}
        src={src}
        aria-label={media.alt_text || media.title}
        autoPlay={hero && autoPlayVideo}
        loop={hero}
        muted={hero}
        playsInline
        preload={hero ? 'auto' : 'metadata'}
        controls={!hero || !autoPlayVideo || playbackBlocked}
      />
    )
  }
  return <img className={className} src={src} alt={media.alt_text || media.title} loading={hero ? 'eager' : 'lazy'} decoding="async" />
}

function MediaAction({ media, className = 'text-link' }: { media: SiteMedia; className?: string }) {
  const target = mediaCtaTarget(media.cta_url)
  if (!target || !media.cta_label) return null
  const content = <>{media.cta_label} <ArrowRight size={16} /></>
  return target.external
    ? <a className={className} href={target.href} target="_blank" rel="noopener noreferrer">{content}</a>
    : <Link className={className} to={target.href}>{content}</Link>
}

function HomeHeroCarousel({ slides }: { slides: SiteMedia[] }) {
  const prefersReducedMotion = useReducedMotion()
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const current = slides[activeIndex] ?? null

  useEffect(() => {
    if (paused || prefersReducedMotion || slides.length < 2 || current?.media_type === 'video') return
    const timer = window.setInterval(() => {
      setActiveIndex(index => (index + 1) % slides.length)
    }, 6500)
    return () => window.clearInterval(timer)
  }, [current?.media_type, paused, prefersReducedMotion, slides.length])

  return (
    <section className="home-page-hero" aria-labelledby="hero-title">
      <div className="home-banner-frame" role="region" aria-label="Featured EVEE media">
        <div className="home-banner-media">
          {current
            ? <SiteMediaElement media={current} className="home-banner-asset" hero autoPlayVideo={!paused && !prefersReducedMotion} />
            : <img className="home-banner-asset" src="/images/evee-service-banner.jpeg" alt="EVEE Service Center banner featuring electric scooters, workshop services, phone number, and Karachi address." fetchPriority="high" decoding="async" />}
        </div>
      </div>
      {slides.length > 1 && (
        <div className="home-carousel-controls" role="group" aria-label="Featured slides">
          <button type="button" className="home-carousel-arrow previous" aria-label="Previous hero slide" onClick={() => setActiveIndex(index => (index - 1 + slides.length) % slides.length)}><ChevronRight size={19} /></button>
          <div className="home-carousel-dots" role="group" aria-label="Choose hero slide">
            {slides.map((slide, index) => (
              <button key={slide.id} type="button" className={index === activeIndex ? 'active' : ''} aria-label={`Show slide ${index + 1}: ${slide.title}`} aria-pressed={index === activeIndex} onClick={() => setActiveIndex(index)} />
            ))}
          </div>
          <button type="button" className="home-carousel-toggle" onClick={() => setPaused(value => !value)}>{paused ? 'Play' : 'Pause'} slideshow</button>
          <button type="button" className="home-carousel-arrow" aria-label="Next hero slide" onClick={() => setActiveIndex(index => (index + 1) % slides.length)}><ChevronRight size={19} /></button>
        </div>
      )}
      <div className={`home-hero-content${slides.length > 1 ? ' with-carousel-controls' : ''}`} aria-live="off">
        <div className="home-hero-copy">
          <span className="eyebrow">{current?.subtitle || 'EVEE ELECTRIC MOBILITY · KARACHI'}</span>
          <h1 id="hero-title">{current?.title || <>Care for every<br /><em>EVEE ride.</em></>}</h1>
          <p>{current?.description || 'Explore the current EVEE catalog, get workshop support, and find genuine parts for your ride.'}</p>
          <div className="hero-actions">
            {current?.cta_label && current.cta_url
              ? <MediaAction media={current} className="button hero-primary" />
              : <Link className="button hero-primary" to="/vehicles">Explore vehicles <ArrowRight size={17} /></Link>}
            <Link className="hero-secondary" to="/booking">Book a service <ArrowRight size={16} /></Link>
          </div>
        </div>
        <div className="home-hero-location"><MapPin size={17} /><span>F.B. Area, Karachi</span><a href="tel:+923194209660">0319-4209660</a></div>
      </div>
    </section>
  )
}

function HomepageMediaSections({ media }: { media: SiteMedia[] }) {
  const cards = media.filter(item => item.placement === 'card')
  const banners = media.filter(item => item.placement === 'banner')
  const gallery = media.filter(item => item.placement === 'gallery')

  return (
    <>
      {cards.length > 0 && (
        <section className="cms-home-media-cards" aria-labelledby="cms-cards-title">
          <div className="cms-home-media-heading"><span className="eyebrow">EVEE / UPDATES</span><h2 id="cms-cards-title">More from EVEE.</h2><p>News, stories and product highlights from the EVEE team.</p></div>
          <div className="cms-home-card-grid">
            {cards.map(item => (
              <article className="cms-home-media-card" key={item.id}>
                <div className="cms-media-card-frame"><SiteMediaElement media={item} /></div>
                <div className="cms-media-card-copy"><span>{item.subtitle || 'EVEE UPDATE'}</span><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}<MediaAction media={item} /></div>
              </article>
            ))}
          </div>
        </section>
      )}
      {banners.map(item => (
        <section className="cms-home-banner-section" key={item.id} aria-label={item.title}>
          <div className="cms-home-banner-media"><SiteMediaElement media={item} /></div>
          <div className="cms-home-banner-copy"><span className="eyebrow">{item.subtitle || 'EVEE / FEATURED'}</span><h2>{item.title}</h2>{item.description && <p>{item.description}</p>}<MediaAction media={item} className="button hero-primary" /></div>
        </section>
      ))}
      {gallery.length > 0 && (
        <section className="cms-home-gallery" aria-labelledby="cms-gallery-title">
          <div className="cms-home-media-heading"><span className="eyebrow">EVEE / GALLERY</span><h2 id="cms-gallery-title">Ride smart. Ride EVEE.</h2><p>Photos and videos from the EVEE team.</p></div>
          <div className="cms-home-gallery-grid">
            {gallery.map(item => <article className="cms-home-gallery-item" key={item.id}><SiteMediaElement media={item} /><div><span>{item.subtitle || 'EVEE'}</span><h3>{item.title}</h3></div></article>)}
          </div>
        </section>
      )}
    </>
  )
}

/* ============================================================
   HOME PAGE
   ============================================================ */
function Home() {
  const reduceMotion = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const [activeComponent, setActiveComponent] = useState('Battery')
  const [lineup, setLineup] = useState<ProductRecord[]>([])
  const [lineupLoading, setLineupLoading] = useState(true)
  const [lineupError, setLineupError] = useState('')
  const [siteMedia, setSiteMedia] = useState<SiteMedia[]>([])
  const [siteMediaError, setSiteMediaError] = useState('')
  const [lineupRetryKey, setLineupRetryKey] = useState(0)
  const [mediaRetryKey, setMediaRetryKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get<unknown>('/products', { params: { per_page: 6 } })
      .then(({ data }) => {
        const page = parseApiPage<ProductRecord>(data, '/products')
        if (active) setLineup(page.data)
      })
      .catch((catalogError: unknown) => {
        if (active) setLineupError(apiErrorMessage(catalogError, 'Unable to load published EVEE products.'))
      })
      .finally(() => { if (active) setLineupLoading(false) })
    return () => { active = false }
  }, [lineupRetryKey])
  useEffect(() => {
    let active = true
    api.get<unknown>('/cms/media')
      .then(({ data }) => { if (active) setSiteMedia(parseApiArray<SiteMedia>(data, '/cms/media')) })
      .catch((mediaError: unknown) => {
        if (active) setSiteMediaError(apiErrorMessage(mediaError, 'Homepage media is temporarily unavailable.'))
      })
    return () => { active = false }
  }, [mediaRetryKey])
  const heroSlides = siteMedia
    .filter(item => item.placement === 'hero')
    .sort((a, b) => (a.slot ?? 5) - (b.slot ?? 5) || a.sort_order - b.sort_order)
    .slice(0, 4)
  const componentInfo: Record<string, { icon: typeof Battery; description: string }> = {
    Battery: { icon: Battery, description: 'Battery condition and charging concerns are checked during a scooter service inspection.' },
    Motor: { icon: Gauge, description: 'Scooter motors and bike engines are assessed by a technician as part of diagnostics.' },
    Brakes: { icon: Disc3, description: 'Braking components across scooters and bikes are checked for wear and safe operation.' },
    Lighting: { icon: Lightbulb, description: 'Lighting and electrical concerns on both vehicle types can be inspected at the workshop.' },
  }
  const ActiveComponentIcon = componentInfo[activeComponent].icon

  return (
    <main className="cinematic-home">
      <motion.div className="scroll-progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" />

      <HomeHeroCarousel slides={heroSlides} />
      {siteMediaError && <p className="cms-media-status" role="status">
        {siteMediaError} Showing the default EVEE banner.
        <button type="button" className="inline-retry" onClick={() => {
          setSiteMediaError('')
          setMediaRetryKey(key => key + 1)
        }}>Retry</button>
      </p>}

      <section className="home-trust-strip" aria-label="EVEE service options">
        <Link className="trust-item" to="/services">
          <span className="trust-icon"><Wrench size={19} /></span>
          <span><small>Workshop care</small><strong>Expert inspections</strong></span>
          <ArrowRight size={16} />
        </Link>
        <Link className="trust-item" to="/parts">
          <span className="trust-icon"><Package size={19} /></span>
          <span><small>Parts support</small><strong>Fitment guidance</strong></span>
          <ArrowRight size={16} />
        </Link>
        <Link className="trust-item" to="/track">
          <span className="trust-icon"><ShieldCheck size={19} /></span>
          <span><small>Stay informed</small><strong>Track your service</strong></span>
          <ArrowRight size={16} />
        </Link>
        <a className="trust-item" href="tel:+923194209660">
          <span className="trust-icon"><Phone size={19} /></span>
          <span><small>Speak to the team</small><strong>0319-4209660</strong></span>
          <ArrowRight size={16} />
        </a>
      </section>

      <HomepageMediaSections media={siteMedia} />

      <section className="lineup-section" aria-labelledby="lineup-title">
        <div className="lineup-heading">
          <div>
            <span className="eyebrow">THE EVEE LINEUP / CURRENT CATALOG</span>
            <h2 id="lineup-title">Explore current<br /><em>EVEE products.</em></h2>
          </div>
          <Link className="text-link" to="/vehicles">View all vehicles <ArrowRight size={16} /></Link>
        </div>
        {lineupLoading ? (
          <p className="catalog-message" role="status">Loading published EVEE products…</p>
        ) : lineupError ? (
          <div className="form-error catalog-message" role="alert">
            <span>{lineupError}</span>
            <button type="button" className="inline-retry" onClick={() => {
              setLineupError('')
              setLineupLoading(true)
              setLineupRetryKey(key => key + 1)
            }}>Retry</button>
          </div>
        ) : lineup.length > 0 ? (
          <div className="lineup-grid">
            {lineup.slice(0, 4).map((product, index) => (
              <motion.article
                className="lineup-card"
                key={product.id}
                initial={reduceMotion ? false : { opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
              >
                <div className="lineup-card-art">
                  <span className="lineup-card-number">{String(index + 1).padStart(2, '0')}</span>
                  <ProductArtwork product={product} />
                </div>
                <div className="lineup-card-info">
                  <span>{product.sku ? `SKU ${product.sku}` : 'EVEE PRODUCT'}</span>
                  <h3>{product.name}</h3>
                  <p>{product.description || 'View availability and details from the EVEE catalog.'}</p>
                  <div className="lineup-card-footer">
                    <strong>{Number(product.price) > 0 ? `PKR ${Number(product.price).toLocaleString('en-PK')}` : 'Ask for price'}</strong>
                    <Link to={`/vehicles/${product.id}`} aria-label={`Explore ${product.name}`}><ArrowRight size={17} /></Link>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        ) : (
          <div className="lineup-empty">Vehicle catalog will appear here when products are published.</div>
        )}
      </section>

      <SavingsCalculator />

      <section className="machine-section" id="experience">
        <div className="machine-copy"><span className="eyebrow">THE MACHINE / 01</span><h2>Precision in<br />every detail.</h2><p>Thoughtful inspection and careful service for your electric scooter or petrol bike — keeping every ride ready for the road.</p><Link to="/services" className="text-link">Explore service care <ArrowRight size={16} /></Link></div>
        <div className="machine-art" aria-label="Workshop inspection systems">
          <div className="machine-light" />
          <div className="machine-system-grid">
            {([['Battery', BatteryCharging], ['Motor', Cog], ['Electrical', Zap], ['Brakes', Disc3]] as const).map(([label, Icon]) => (
              <div key={label}><Icon size={28} strokeWidth={1.4} /><span>{label}</span></div>
            ))}
          </div>
          <span>POWER / ELECTRICAL / BRAKING / DRIVE</span>
        </div>
      </section>

      <section className="engineering-section">
        <div className="engineering-intro"><span className="eyebrow">THE ENGINEERING / 02</span><h2>Know your ride.<br /><em>Care for every part.</em></h2><p>Choose a system to learn how it can be checked on your EVEE scooter or bike. Specific findings depend on the vehicle and a technician's inspection.</p></div>
        <div className="engineering-panel">
          <div className="component-selector" role="group" aria-label="Vehicle systems">
            {Object.entries(componentInfo).map(([name, item]) => <button key={name} type="button" aria-pressed={activeComponent === name} className={activeComponent === name ? 'active' : ''} onClick={() => setActiveComponent(name)}><item.icon size={16} />{name}</button>)}
          </div>
          <motion.div className="component-detail" key={activeComponent} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}><div className="component-visual"><ActiveComponentIcon size={64} strokeWidth={1} /><span className="component-pulse" /></div><div><span className="component-kicker">SYSTEM INSPECTION / {activeComponent.toUpperCase()}</span><h3>{activeComponent} inspection</h3><p>{componentInfo[activeComponent].description}</p><Link to="/booking" className="text-link">Request an inspection <ArrowRight size={15} /></Link></div></motion.div>
          <span className="spec-disclaimer">No model specifications shown. Inspection and service recommendations are confirmed by the workshop for both scooters and bikes.</span>
        </div>
      </section>

      <section className="care-section">
        <div className="care-workshop"><div className="workshop-glow" /><div className="workshop-lines" /><Wrench size={78} strokeWidth={1} /><span>EVEE SERVICE CENTER · KARACHI</span></div>
        <div className="care-copy"><span className="eyebrow">THE CARE / 03</span><h2>Expert hands.<br /><em>Precision care.</em></h2><p>From electric scooter maintenance to petrol bike diagnostics, start with a clear request and let the workshop assess what your vehicle needs.</p>        <div className="care-services">{featuredServices.slice(0, 4).map(({ icon: Icon, title }) => <span key={title}><Icon size={15} />{title}</span>)}</div><Link className="button hero-primary" to="/services">Discover our services <ArrowRight size={16} /></Link></div>
      </section>

      {/* NEW: Vehicle Showcase (Scooter + Bike) */}
      <VehicleShowcase />

      <section className="parts-section">
        <div className="parts-copy"><span className="eyebrow">GENUINE PARTS / 06</span><h2>The right parts.<br /><em>The right attention.</em></h2><p>Ask our team about available parts and compatibility for your scooter or bike. Product authenticity and fitment are confirmed by the service center.</p><Link to="/parts" className="text-link">Explore parts information <ArrowRight size={16} /></Link></div>
        <div className="parts-orbit" aria-hidden="true"><div className="parts-ring" /><div className="parts-core"><Zap size={42} /></div><span className="parts-tag">PARTS · CHECKED FOR SCOOTERS + BIKES</span><div className="parts-dot parts-dot-a" /><div className="parts-dot parts-dot-b" /><div className="parts-dot parts-dot-c" /></div>
      </section>

      <ServiceTimeline />

      <FAQSection />

      <section className="cinematic-cta">
        <div className="cta-light" /><span className="eyebrow">EVEE SERVICE CENTER / KARACHI</span><h2>KEEP MOVING.<br /><em>WE'LL TAKE CARE OF THE REST.</em></h2><p>Professional electric scooter and petrol bike service, right here in F.B. Area.</p><div className="hero-actions"><Link className="button hero-primary" to="/booking">Book your service <ArrowRight size={17} /></Link><a className="cta-phone" href="tel:+923194209660"><Phone size={16} /> 0319-4209660</a></div>
      </section>
    </main>
  )
}

/* ============================================================
   PAGE HEADING
   ============================================================ */
function PageHeading({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return (
    <section className="page-heading">
      <div className="page-heading-copy">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      <div className="page-heading-media">
        <img
          src="/images/evee-service-banner.jpeg"
          alt="EVEE scooters and service center banner."
          loading="lazy"
          decoding="async"
        />
      </div>
    </section>
  )
}

/* ============================================================
   SERVICES PAGE
   ============================================================ */
function ServicesPage() {
  const { services, loading, error, retry } = useServiceCatalog()

  return (
    <>
      <PageHeading eyebrow="OUR SERVICES" title="Care for every part of your ride" copy="Explore the services currently offered by the EVEE workshop. Findings and recommendations are confirmed after inspection." />
      <section className="section">
        {loading && <p className="catalog-message" role="status">Loading available services…</p>}
        {error && <p className="form-error catalog-message" role="alert">
          {error}
          <button type="button" className="inline-retry" onClick={retry}>Retry</button>
        </p>}
        {!loading && !error && services.length === 0 && <p className="catalog-message">No services are available right now. Please contact the service center.</p>}
        {!loading && !error && services.length > 0 && <div className="service-grid">
          {services.map(({ id, slug, name, description, price, duration_minutes }) => {
            const Icon = serviceIcons[slug] ?? Wrench
            const servicePrice = price === null || price === undefined ? null : Number(price)
            const serviceDuration = typeof duration_minutes === 'number' && Number.isFinite(duration_minutes) ? duration_minutes : null
            return <article className="service-card" key={id}>
              <div className="icon-box"><Icon /></div>
              <h3>{name}</h3>
              <p>{description}</p>
              {(servicePrice !== null && Number.isFinite(servicePrice) || serviceDuration !== null) && (
                <div className="service-card-details">
                  {servicePrice !== null && Number.isFinite(servicePrice) && <span>{formatPKR(servicePrice)}</span>}
                  {serviceDuration !== null && <span>{serviceDuration} min</span>}
                </div>
              )}
              <Link to="/booking">Request service <ChevronRight size={15} /></Link>
            </article>
          })}
        </div>}
      </section>
    </>
  )
}

/* ============================================================
   BOOKING PAGE
   ============================================================ */
function BookingPage() {
  const navigate = useNavigate()
  const catalog = useServiceCatalog()
  const [availableSlots, setAvailableSlots] = useState<string[]>([])
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [availabilityError, setAvailabilityError] = useState('')
  const [minimumBookingDate] = useState(() => {
    const now = new Date()
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  })
  const [step, setStep] = useState(1)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submissionInProgress = useRef(false)
  const [reference, setReference] = useState('')
  const [form, setForm] = useState({ customer_name: '', phone: '', email: '', address: '', scooter_model: '', registration_number: '', problem_description: '', service_id: '', preferred_date: '', preferred_time: '' })
  useEffect(() => {
    if (!form.preferred_date) return

    const controller = new AbortController()
    api.get<unknown>('/bookings/availability', {
      params: { date: form.preferred_date },
      signal: controller.signal,
    })
      .then(({ data }) => {
        setAvailableSlots(parseApiArrayField<string>(
          data,
          'available_slots',
          '/bookings/availability',
          (slot): slot is string => typeof slot === 'string',
        ))
      })
      .catch((availabilityRequestError: unknown) => {
        if (axios.isCancel(availabilityRequestError)) return
        setAvailableSlots([])
        setAvailabilityError(apiErrorMessage(availabilityRequestError, 'Unable to check appointment availability. Please try another date.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) setAvailabilityLoading(false)
      })

    return () => controller.abort()
  }, [form.preferred_date])
  const update = (key: string, value: string) => setForm(current => ({ ...current, [key]: value }))
  const continueBooking = () => {
    const requiredFields = step === 1
      ? [['customer_name', 'your name'], ['phone', 'your phone number']]
      : [['scooter_model', 'your vehicle model']]
    const missing = requiredFields
      .filter(([key]) => !form[key as keyof typeof form].trim())
      .map(([, label]) => label)
    if (missing.length) {
      setError(`Please enter ${missing.join(' and ')} to continue.`)
      return
    }
    setError('')
    setStep(current => current + 1)
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (submissionInProgress.current) return
    if (!form.preferred_date || !form.service_id || !form.preferred_time) {
      setError('Choose a service, date and available appointment time before confirming.')
      return
    }
    if (availabilityLoading || availabilityError || !availableSlots.includes(form.preferred_time)) {
      setError('Please choose a time from the currently available appointment slots.')
      return
    }

    submissionInProgress.current = true
    setSubmitting(true)
    try {
      const { data } = await api.post('/bookings', form)
      setReference(data.data.reference)
    } catch (bookingError: unknown) {
      setError(apiErrorMessage(bookingError, 'Unable to submit booking. Please review your details and try again.'))
    } finally {
      submissionInProgress.current = false
      setSubmitting(false)
    }
  }
  if (reference) return <><PageHeading eyebrow="BOOKING CONFIRMED" title="Your request is saved" copy={`Reference: ${reference}`} /><section className="form-section"><div className="success-box"><ShieldCheck /><h2>Thank you</h2><p>Keep this booking reference for service tracking.</p><button className="button" onClick={() => navigate('/track')}>Track Service</button></div></section></>
  return (
    <>
      <PageHeading eyebrow="SERVICE BOOKING" title="Book your service" copy="Tell us about your vehicle and preferred appointment. The workshop will review your request and confirm availability." />
      <form id="evee-booking-form" className="form-section" onSubmit={submit}>
        <div className="stepper" aria-label="Booking progress"><span aria-current={step === 1 ? 'step' : undefined} className={step >= 1 ? 'active' : ''}>1. Customer</span><span aria-current={step === 2 ? 'step' : undefined} className={step >= 2 ? 'active' : ''}>2. Vehicle</span><span aria-current={step === 3 ? 'step' : undefined} className={step >= 3 ? 'active' : ''}>3. Appointment</span></div>
        {step === 1 && <div className="form-grid"><label>Full name<input required value={form.customer_name} onChange={e => update('customer_name', e.target.value)} /></label><label>Phone<input required value={form.phone} onChange={e => update('phone', e.target.value)} /></label><label>Email<input type="email" value={form.email} onChange={e => update('email', e.target.value)} /></label><label>Address<input value={form.address} onChange={e => update('address', e.target.value)} /></label></div>}
        {step === 2 && <div className="form-grid"><label>Vehicle type and model<input required value={form.scooter_model} onChange={e => update('scooter_model', e.target.value)} placeholder="e.g. EVEE electric scooter or motorcycle model" /></label><label>Registration number<input value={form.registration_number} onChange={e => update('registration_number', e.target.value)} /></label><label className="full">What should we inspect?<textarea value={form.problem_description} onChange={e => update('problem_description', e.target.value)} /></label></div>}
        {step === 3 && <div className="form-grid"><label>Preferred date<input required type="date" min={minimumBookingDate} value={form.preferred_date} onChange={e => { const date = e.target.value; setAvailableSlots([]); setAvailabilityError(''); setAvailabilityLoading(Boolean(date)); setError(''); update('preferred_date', date); update('preferred_time', '') }} /></label><label>Appointment slot<select required value={form.preferred_time} onChange={e => update('preferred_time', e.target.value)} disabled={!form.preferred_date || availabilityLoading || Boolean(availabilityError) || availableSlots.length === 0}><option value="">{availabilityLoading ? 'Checking availability…' : availabilityError ? 'Availability unavailable' : !form.preferred_date ? 'Choose a date first' : availableSlots.length ? 'Choose an available time' : 'No times available for this date'}</option>{availableSlots.map(slot => <option key={slot} value={slot}>{slot}</option>)}</select></label><label>Service category<select required value={form.service_id} onChange={e => update('service_id', e.target.value)} disabled={catalog.loading || Boolean(catalog.error) || catalog.services.length === 0}><option value="" disabled>{catalog.loading ? 'Loading services…' : 'Choose a service'}</option>{catalog.services.map(service => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>{availabilityLoading && <p className="catalog-message full" role="status">Checking appointment times…</p>}{availabilityError && <p className="form-error full" role="alert">{availabilityError}</p>}{form.preferred_date && !availabilityLoading && !availabilityError && availableSlots.length === 0 && <p className="catalog-message full" role="status">No appointment times are available on this date. Please choose another date.</p>}        {catalog.error && <p className="form-error full" role="alert">
          {catalog.error}
          <button type="button" className="inline-retry" onClick={catalog.retry}>Retry</button>
        </p>}{!catalog.loading && !catalog.error && catalog.services.length === 0 && <p className="form-error full">No services are available for booking right now.</p>}</div>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">{step > 1 && <button type="button" className="button button-outline" onClick={() => { setError(''); setStep(current => current - 1) }}>Back</button>} {step < 3 ? <button type="button" className="button" onClick={continueBooking}>Continue</button> : <button className="button" type="submit" disabled={submitting || availabilityLoading || Boolean(availabilityError) || !form.preferred_time || !availableSlots.includes(form.preferred_time) || catalog.loading || Boolean(catalog.error) || catalog.services.length === 0}>{submitting ? 'Submitting booking…' : 'Confirm booking'}</button>}</div>
      </form>
    </>
  )
}

/* ============================================================
   TRACK PAGE
   ============================================================ */
function TrackPage() {
  const [form, setForm] = useState({ booking_id: '', phone: '' })
  const [booking, setBooking] = useState<TrackedBooking | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBooking(null)
    setLoading(true)
    try {
      const { data } = await api.post<unknown>('/service-tracking', form)
      setBooking(parseApiRecord<TrackedBooking>(data, '/service-tracking'))
    } catch (e: any) {
      setError(e.response?.data?.message || 'Booking not found. Check the reference and phone number.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <>
      <PageHeading eyebrow="SERVICE TRACKING" title="Check your service status" copy="Enter the booking reference and phone number used when you made the request." />
      <form className="form-section track-form" onSubmit={submit}>
        <div className="form-grid">
          <label>Booking reference<input required value={form.booking_id} onChange={e => setForm(current => ({ ...current, booking_id: e.target.value }))} autoComplete="off" /></label>
          <label>Registered phone<input required type="tel" value={form.phone} onChange={e => setForm(current => ({ ...current, phone: e.target.value }))} autoComplete="tel" /></label>
        </div>
        <button className="button" type="submit" disabled={loading}>{loading ? 'Checking…' : 'Track booking'}</button>
        {error && <p className="form-error" role="alert">{error}</p>}
        {booking && <div className="booking-result" aria-live="polite">
          <span className="booking-result-label">BOOKING UPDATE</span>
          <strong>{booking.reference}</strong>
          <span className={`status status-${String(booking.status).replace('_', '-')}`}>Status: {String(booking.status).replaceAll('_', ' ')}</span>
          <p>Vehicle: {booking.scooter_model}</p>
          <p>Preferred appointment: {booking.preferred_date} at {booking.preferred_time}</p>
        </div>}
      </form>
    </>
  )
}

/* ============================================================
   PARTS PAGE
   ============================================================ */
function ProductDetailPage() {
  const { id = '' } = useParams<{ id: string }>()
  const [product, setProduct] = useState<ProductDetailRecord | null>(null)
  const [error, setError] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [cartMessage, setCartMessage] = useState('')

  useEffect(() => {
    if (!id) return
    api.get<unknown>(`/products/${id}`)
      .then(({ data }) => setProduct(parseApiRecord<ProductDetailRecord>(data, `/products/${id}`)))
      .catch((error: unknown) => setError(apiErrorMessage(error, 'This product could not be found.')))
  }, [id])

  const addToCart = async () => {
    if (!product) return
    let sessionId = localStorage.getItem('evee_cart_session')
    if (!sessionId) {
      sessionId = `guest-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`
      localStorage.setItem('evee_cart_session', sessionId)
    }
    try {
      await api.post('/cart/items', { session_id: sessionId, product_id: product.id, quantity })
      setCartMessage('Added to your EVEE cart.')
    } catch (e: any) {
      setCartMessage(e.response?.data?.message || 'Unable to add this product.')
    }
  }

  if (error) return <><PageHeading eyebrow="PRODUCT" title="Product unavailable" copy={error} /><section className="section"><Link className="button" to="/vehicles">Back to vehicles</Link></section></>
  if (!product) return <><PageHeading eyebrow="PRODUCT" title="Loading vehicle" copy="Fetching verified catalog data." /><section className="section"><p className="catalog-message">Loading product…</p></section></>

  return <>
    <PageHeading eyebrow={product.category?.name || 'EVEE PRODUCT'} title={product.name} copy={product.description || 'Verified EVEE catalog information.'} />
    <section className="product-detail">
      <div className="product-detail-gallery">
        <ProductArtwork product={product} className="product-detail-art" />
      </div>
      <div className="product-detail-info">
        {product.sku && <span className="product-detail-sku">SKU {product.sku}</span>}
        <h2>{Number(product.price) > 0 ? `PKR ${Number(product.price).toLocaleString('en-PK')}` : 'Ask for price'}</h2>
        <p className={product.stock > 0 ? 'product-availability available' : 'product-availability'}>{product.stock > 0 ? `${product.stock} in stock` : 'Check availability'}</p>
        <p>{product.description || 'No additional description is available.'}</p>
        {product.specifications != null && <div className="product-specifications"><span>Available specifications</span><pre>{typeof product.specifications === 'string' ? product.specifications : JSON.stringify(product.specifications, null, 2)}</pre></div>}
        <label className="product-quantity">Quantity<input type="number" min="1" max={Math.max(1, product.stock)} value={quantity} onChange={event => setQuantity(Math.max(1, Number(event.target.value) || 1))} /></label>
        <DepotOrderButton label="Add to cart" doneLabel="Added" doneMessage={`${product.name} was added to your EVEE cart.`} disabled={product.stock <= 0} onAction={() => void addToCart()} />
        {cartMessage && <p className="form-success" role="status">{cartMessage}</p>}
      </div>
    </section>
  </>
}

function CompareProductsPage() {
  const [products, setProducts] = useState<ProductRecord[]>([])
  const [leftId, setLeftId] = useState('')
  const [rightId, setRightId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<unknown>('/products', { params: { per_page: 50 } })
      .then(({ data }) => {
        const products = parseApiPage<ProductRecord>(data, '/products').data
        setProducts(products)
        if (products[0]) setLeftId(String(products[0].id))
        if (products[1]) setRightId(String(products[1].id))
      })
      .catch((error: unknown) => setError(apiErrorMessage(error, 'Unable to load vehicle options.')))
  }, [])

  const left = products.find(product => String(product.id) === leftId)
  const right = products.find(product => String(product.id) === rightId)

  return <>
    <PageHeading eyebrow="COMPARE" title="Compare EVEE products" copy="Only verified catalog fields are displayed. Unavailable specifications remain clearly marked." />
    <section className="compare-section">
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="compare-selectors">
        <label>First vehicle<select value={leftId} onChange={event => setLeftId(event.target.value)}><option value="">Select vehicle</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
        <label>Second vehicle<select value={rightId} onChange={event => setRightId(event.target.value)}><option value="">Select vehicle</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
      </div>
      <div className="compare-grid">
        {[left, right].map((product, index) => <article key={index} className="compare-card">
          <span className="compare-index">{index === 0 ? 'A' : 'B'}</span>
          <h2>{product?.name || 'Select a vehicle'}</h2>
          <dl>
            <div><dt>Starting price</dt><dd>{product ? (Number(product.price) > 0 ? `PKR ${Number(product.price).toLocaleString('en-PK')}` : 'Ask for price') : 'Unavailable'}</dd></div>
            <div><dt>SKU</dt><dd>{product?.sku || 'Unavailable'}</dd></div>
            <div><dt>Availability</dt><dd>{product ? (product.stock > 0 ? `${product.stock} in stock` : 'Check availability') : 'Unavailable'}</dd></div>
            <div><dt>Description</dt><dd>{product?.description || 'Unavailable'}</dd></div>
          </dl>
        </article>)}
      </div>
    </section>
  </>
}

function VehicleCatalogPage() {
  const [catalogState, setCatalogState] = useState<{
    key: string
    catalog: { data: ProductRecord[]; current_page: number; last_page: number } | null
    error: string
  }>({ key: '', catalog: null, error: '' })
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [categoryError, setCategoryError] = useState('')
  const [categoryRetryKey, setCategoryRetryKey] = useState(0)
  const [catalogRetryKey, setCatalogRetryKey] = useState(0)
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [sort, setSort] = useState('newest')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [page, setPage] = useState(1)
  const requestKey = JSON.stringify([categoryId, inStockOnly, page, sort, submittedQuery, catalogRetryKey])
  const loading = catalogState.key !== requestKey
  const catalog = loading ? null : catalogState.catalog
  const error = loading ? '' : catalogState.error

  useEffect(() => {
    const controller = new AbortController()
    api.get<unknown>('/categories', { signal: controller.signal })
      .then(({ data }) => setCategories(parseApiArray<ProductCategory>(data, '/categories')))
      .catch((categoryRequestError: unknown) => {
        if (!axios.isCancel(categoryRequestError)) {
          setCategoryError(apiErrorMessage(categoryRequestError, 'Categories are temporarily unavailable.'))
        }
      })
    return () => controller.abort()
  }, [categoryRetryKey])

  useEffect(() => {
    const controller = new AbortController()
    api.get<unknown>('/search', {
      params: {
        q: submittedQuery || undefined,
        category_id: categoryId || undefined,
        in_stock: inStockOnly ? '1' : undefined,
        sort,
        page,
        per_page: 12,
      },
      signal: controller.signal,
    })
      .then(({ data }) => setCatalogState({ key: requestKey, catalog: parseApiPage<ProductRecord>(data, '/search'), error: '' }))
      .catch((catalogRequestError: unknown) => {
        if (!axios.isCancel(catalogRequestError)) {
          setCatalogState({
            key: requestKey,
            catalog: null,
            error: apiErrorMessage(catalogRequestError, 'Unable to load the vehicle catalog.'),
          })
        }
      })
    return () => controller.abort()
  }, [categoryId, inStockOnly, page, requestKey, sort, submittedQuery])

  const search = (event: FormEvent) => {
    event.preventDefault()
    setPage(1)
    setSubmittedQuery(query.trim())
  }

  return <>
    <PageHeading eyebrow="EVEE ELECTRIC MOBILITY" title="Discover the EVEE lineup" copy="Browse published vehicles and product information from the EVEE catalog." />
    <section className="catalog-section section">
      <div className="vehicle-catalog-toolbar">
        <form className="catalog-search" onSubmit={search}>
          <label htmlFor="vehicle-search">Find a vehicle or part</label>
          <div className="catalog-search-control">
            <Search size={17} aria-hidden="true" />
            <input id="vehicle-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search products by name or details" />
            <button type="submit">Search</button>
          </div>
        </form>
        <div className="catalog-filters">
          <label>Category
            <select value={categoryId} onChange={event => { setCategoryId(event.target.value); setPage(1) }} disabled={Boolean(categoryError)}>
              <option value="">All categories</option>
              {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <label>Sort by
            <select value={sort} onChange={event => { setSort(event.target.value); setPage(1) }}>
              <option value="newest">Latest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </label>
          <label className="catalog-stock-filter">
            <input type="checkbox" checked={inStockOnly} onChange={event => { setInStockOnly(event.target.checked); setPage(1) }} />
            In stock
          </label>
        </div>
      </div>
      {categoryError && <p className="catalog-filter-error" role="alert">
        {categoryError}
        <button type="button" className="inline-retry" onClick={() => {
          setCategoryError('')
          setCategoryRetryKey(key => key + 1)
        }}>Retry categories</button>
      </p>}
      {loading && <div className="lineup-grid vehicle-catalog-grid catalog-skeleton-grid" aria-label="Loading catalog" aria-busy="true">
        {Array.from({ length: 4 }, (_, index) => <div className="catalog-skeleton-card" key={index}><div /><span /><strong /><small /></div>)}
      </div>}
      {error && <p className="form-error catalog-message" role="alert">
        {error}
        <button type="button" className="inline-retry" onClick={() => setCatalogRetryKey(key => key + 1)}>Retry</button>
      </p>}
      {!loading && !error && catalog?.data.length === 0 && <div className="empty-state catalog-empty"><Bike /><h2>No matching products</h2><p>Try changing your search or filters to see available EVEE products.</p></div>}
      {!loading && !error && catalog && catalog.data.length > 0 && <div className="lineup-grid vehicle-catalog-grid">
        {catalog.data.map((product, index) => <article className="lineup-card" key={product.id}>
          <div className="lineup-card-art">
            <span className="lineup-card-number">{String(index + 1).padStart(2, '0')}</span>
            <ProductArtwork product={product} />
          </div>
          <div className="lineup-card-info">
            <span>{product.sku ? `SKU ${product.sku}` : 'EVEE VEHICLE'}</span>
            <h3>{product.name}</h3>
            <p>{product.description || 'View this vehicle for availability and details.'}</p>
            <div className="lineup-card-footer"><strong>{Number(product.price) > 0 ? `PKR ${Number(product.price).toLocaleString('en-PK')}` : 'Ask for price'}</strong><Link to={`/vehicles/${product.id}`} aria-label={`View ${product.name}`}><ArrowRight size={17} /></Link></div>
          </div>
        </article>)}
      </div>}
      {!loading && !error && catalog && catalog.last_page > 1 && <nav className="catalog-pagination" aria-label="Vehicle catalog pages">
        <button type="button" disabled={loading || page <= 1} onClick={() => setPage(current => current - 1)}>Previous</button>
        <span>Page {catalog.current_page} of {catalog.last_page}</span>
        <button type="button" disabled={loading || page >= catalog.last_page} onClick={() => setPage(current => current + 1)}>Next</button>
      </nav>}
    </section>
  </>
}

/* ============================================================
   PARTS PAGE
   ============================================================ */
function PartsPage() {
  const [catalog, setCatalog] = useState<{ data: ProductRecord[]; current_page: number; last_page: number } | null>(null)
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cartMessage, setCartMessage] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let active = true
    api.get<unknown>('/products', {
      params: { search: submittedQuery || undefined, page, per_page: 12 },
    })
      .then(({ data }) => { if (active) setCatalog(parseApiPage<ProductRecord>(data, '/products')) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load the parts catalogue. Please try again shortly.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [submittedQuery, page, retryKey])

  const search = (event: FormEvent) => {
    event.preventDefault()
    const nextQuery = query.trim()
    if (nextQuery === submittedQuery && page === 1) return
    setError('')
    setLoading(true)
    setPage(1)
    setSubmittedQuery(nextQuery)
  }

  const addToCart = async (productId: number) => {
    let sessionId = localStorage.getItem('evee_cart_session')
    if (!sessionId) {
      sessionId = `guest-${crypto.randomUUID ? crypto.randomUUID() : Date.now()}`
      localStorage.setItem('evee_cart_session', sessionId)
    }
    try {
      await api.post('/cart/items', { session_id: sessionId, product_id: productId, quantity: 1 })
      setCartMessage('Added to cart.')
    } catch (e: any) {
      setCartMessage(e.response?.data?.message || 'Unable to add this item.')
    }
  }

  return (
    <>
      <PageHeading eyebrow="SPARE PARTS" title="Parts, checked by the workshop" copy="Browse items currently listed by the service center. Contact the team to confirm compatibility and availability for your vehicle." />
      <section className="catalog-section section">
        {cartMessage && <p className="catalog-message" role="status">{cartMessage}</p>}
        <form className="catalog-search" onSubmit={search}>
          <label htmlFor="parts-search">Find a part</label>
          <div className="catalog-search-control">
            <Search size={17} aria-hidden="true" />
            <input id="parts-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search parts by name" />
            <button type="submit">Search</button>
          </div>
        </form>
        {loading && <p className="catalog-message" role="status">Loading parts…</p>}
        {error && <p className="form-error catalog-message" role="alert">
          {error}
          <button type="button" className="inline-retry" onClick={() => {
            setError('')
            setLoading(true)
            setRetryKey(key => key + 1)
          }}>Retry</button>
        </p>}
        {!loading && !error && catalog?.data.length === 0 && <div className="empty-state catalog-empty"><Wrench /><h2>No parts found</h2><p>Try a different search or contact the service center for help.</p></div>}
        {!loading && !error && catalog && catalog.data.length > 0 && <>
          <div className="product-grid">
            {catalog.data.map(product => (
              <article className="product-card" key={product.id}>
                <ProductArtwork product={product} className="product-art" />
                <div className="product-card-info">
                  <span className={product.stock > 0 ? 'product-availability available' : 'product-availability'}>{product.stock > 0 ? 'In stock' : 'Check availability'}</span>
                  <h2>{product.name}</h2>
                  <p>{product.description || 'Contact the service center for product details and fitment information.'}</p>
                  <div className="product-card-footer">
                    <strong>{Number(product.price) > 0 ? new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(Number(product.price)) : 'Ask for price'}</strong>
                    <DepotOrderButton
                      label="Add to cart"
                      doneLabel="Added"
                      doneMessage={`${product.name} was added to your EVEE cart.`}
                      onAction={() => void addToCart(product.id)}
                      className="evee-mini-depot"
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
          {catalog.last_page > 1 && <nav className="catalog-pagination" aria-label="Parts pages">
            <button type="button" disabled={loading || page <= 1} onClick={() => { setError(''); setLoading(true); setPage(current => current - 1) }}>Previous</button>
            <span>Page {catalog.current_page} of {catalog.last_page}</span>
            <button type="button" disabled={loading || page >= catalog.last_page} onClick={() => { setError(''); setLoading(true); setPage(current => current + 1) }}>Next</button>
          </nav>}
        </>}
      </section>
    </>
  )
}

/* ============================================================
   CONTACT PAGE
   ============================================================ */
function ContactPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError('')
    setSent(false)
    const form = new FormData(event.currentTarget)
    try { await api.post('/contact', Object.fromEntries(form.entries())); setSent(true); event.currentTarget.reset() } catch (e: any) { setError(e.response?.data?.message || 'Unable to send message.') }
  }
  return <>
    <PageHeading eyebrow="CONTACT EVEE" title="Talk to the service center" copy="Visit us in F.B. Area, Karachi, or send a message and the team will get back to you." />
    <section className="contact-layout">
      <div className="contact-details">
        <span className="eyebrow">VISIT / CALL</span>
        <h2>Evee Service Center</h2>
        <p>Shop No. 1, Plot R-767, Block 14,<br />Water Pump, Main Auto Parts Market,<br />F.B. Area, Karachi, Pakistan.</p>
        <a className="contact-phone" href="tel:+923194209660"><Phone size={17} /> 0319-4209660</a>
        <a className="button" href="https://maps.google.com/?q=Water+Pump+Main+Auto+Parts+Market+Karachi" target="_blank" rel="noreferrer">Open Google Maps <ArrowRight size={15} /></a>
      </div>
      <form className="form-grid contact-form" onSubmit={submit}>
        <label>Name<input name="name" autoComplete="name" required /></label>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Phone<input name="phone" type="tel" autoComplete="tel" /></label>
        <label className="full">Message<textarea name="message" required /></label>
        {sent && <p className="form-success full" role="status">Your message was submitted.</p>}
        {error && <p className="form-error full" role="alert">{error}</p>}
        <button className="button full" type="submit">Send message <ArrowRight size={15} /></button>
      </form>
    </section>
  </>
}

/* ============================================================
   STOREFRONT CART + CHECKOUT
   ============================================================ */
function CartPage() {
  const navigate = useNavigate()
  const [sessionId] = useState(() => localStorage.getItem('evee_cart_session'))
  const [cart, setCart] = useState<CartRecord | null>(() => sessionId ? null : { items: [], subtotal: '0.00' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(sessionId))
  const loadCart = async () => {
    if (!sessionId) return
    setCart(await fetchCart(sessionId))
  }
  useEffect(() => {
    if (!sessionId) return
    let active = true
    fetchCart(sessionId)
      .then(value => { if (active) setCart(value) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load cart.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [sessionId])
  const updateQuantity = async (id: number, quantity: number) => {
    if (!sessionId) return
    setError('')
    try {
      await api.put(`/cart/items/${id}`, { session_id: sessionId, quantity })
      await loadCart()
    } catch (error: unknown) {
      setError(apiErrorMessage(error, 'Unable to update the cart item.'))
    }
  }
  const removeItem = async (id: number) => {
    if (!sessionId) return
    setError('')
    try {
      await api.delete(`/cart/items/${id}`, { data: { session_id: sessionId } })
      await loadCart()
    } catch (error: unknown) {
      setError(apiErrorMessage(error, 'Unable to remove the cart item.'))
    }
  }
  return <>
    <PageHeading eyebrow="SHOPPING CART" title="Your EVEE cart" copy="Review availability and quantities before secure checkout." />
    <section className="section">
      {loading && <p className="catalog-message">Loading cart…</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {!loading && cart && cart.items.length === 0 && <div className="empty-state catalog-empty"><Package /><h2>Your cart is empty</h2><Link className="button" to="/parts">Continue shopping</Link></div>}
      {!loading && cart && cart.items.length > 0 && <div className="cart-layout">
        <div className="cart-items">
          {cart.items.map(item => <article className="cart-item" key={item.id}>
            <div className="cart-item-art"><Wrench size={28} /></div>
            <div><strong>{item.name}</strong><span>{item.sku || 'EVEE part'}</span><small>{item.active && item.stock > 0 ? `${item.stock} available` : 'Unavailable'}</small></div>
            <label>Quantity<input type="number" min="1" max={item.stock} value={item.quantity} onChange={event => void updateQuantity(item.id, Number(event.target.value))} /></label>
            <strong>PKR {Number(item.current_price).toLocaleString('en-PK')}</strong>
            <button type="button" className="button button-outline" onClick={() => void removeItem(item.id)}>Remove</button>
          </article>)}
        </div>
        <aside className="cart-summary"><span>Subtotal</span><strong>PKR {Number(cart.subtotal).toLocaleString('en-PK')}</strong><DepotOrderButton label="Proceed to checkout" doneLabel="Checkout" doneMessage="Opening secure EVEE checkout." onAction={() => navigate('/checkout')} /></aside>
      </div>}
    </section>
  </>
}

function CheckoutPage() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState<any>(null)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const sessionId = localStorage.getItem('evee_cart_session')
    if (!sessionId) { setError('Your cart is empty.'); return }
    try {
      const { data } = await api.post<unknown>('/checkout', {
        session_id: sessionId,
        customer_name: form.get('customer_name'),
        email: form.get('email'),
        phone: form.get('phone'),
        country: form.get('country'),
        city: form.get('city'),
        address: form.get('address'),
        postal_code: form.get('postal_code'),
        delivery_instructions: form.get('delivery_instructions'),
        payment_method: form.get('payment_method'),
        payment_reference: form.get('payment_reference'),
        shipping: form.get('shipping') || 0,
      })
      setSubmitted(parseApiRecord<CheckoutResult>(data, '/checkout'))
      localStorage.removeItem('evee_cart_session')
    } catch (e: any) {
      setError(e.response?.data?.message || 'Unable to complete checkout.')
    }
  }
  if (submitted) return <><PageHeading eyebrow="ORDER CONFIRMED" title="Thank you for your order" copy={`Your order reference is ${submitted.reference}.`} /><section className="form-section"><div className="success-box"><ShieldCheck /><h2>Order submitted</h2><p>Status: {submitted.status}. Payment: {submitted.payment_status}.</p><button className="button" onClick={() => navigate(`/track-order/${submitted.reference}`)}>Track order</button></div></section></>
  return <>
    <PageHeading eyebrow="SECURE CHECKOUT" title="Delivery and payment" copy="Your totals and stock are verified by the EVEE backend." />
    <form id="evee-checkout-form" className="form-section" onSubmit={submit}>
      <div className="form-grid">
        <label>Full name<input name="customer_name" required /></label>
        <label>Email<input name="email" type="email" /></label>
        <label>Phone<input name="phone" required /></label>
        <label>Country<input name="country" defaultValue="Pakistan" required /></label>
        <label>City<input name="city" required /></label>
        <label>Postal code<input name="postal_code" /></label>
        <label className="full">Delivery address<textarea name="address" required /></label>
        <label className="full">Delivery instructions<textarea name="delivery_instructions" /></label>
        <label>Payment method<select name="payment_method" required><option>Cash on Delivery</option><option>Bank Transfer</option><option>Manual Payment</option><option>Other</option></select></label>
        <label>Payment reference<input name="payment_reference" /></label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-actions"><Link className="button button-outline" to="/cart">Back to cart</Link><DepotOrderButton label="Place order" doneLabel="Order placed" doneMessage="Your EVEE order is being submitted." onAction={() => (document.getElementById('evee-checkout-form') as HTMLFormElement | null)?.requestSubmit()} /></div>
    </form>
  </>
}

function CustomerAccountPage() {
  const [token] = useState(() => localStorage.getItem('evee_token'))
  const [profile, setProfile] = useState<CustomerProfile | null>(null)
  const [orders, setOrders] = useState<CustomerOrderRecord[]>([])
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [error, setError] = useState('')
  const [securityMessage, setSecurityMessage] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  useEffect(() => {
    if (!token) return
    const config = { headers: { Authorization: `Bearer ${token}` } }
    Promise.all([
      api.get<unknown>('/customer/profile', config)
        .then(({ data }) => setProfile(parseApiRecord<CustomerProfile>(data, '/customer/profile')))
        .catch((error: unknown) => setError(apiErrorMessage(error, 'Unable to load the customer profile.'))),
      api.get<unknown>('/customer/orders', config)
        .then(({ data }) => setOrders(parseApiPage<CustomerOrderRecord>(data, '/customer/orders').data))
        .catch((error: unknown) => setError(apiErrorMessage(error, 'Unable to load customer orders.'))),
      api.get<unknown>('/notifications', config)
        .then(({ data }) => setNotifications(parseApiPage<NotificationRecord>(data, '/notifications').data))
        .catch((error: unknown) => setError(apiErrorMessage(error, 'Unable to load notifications.'))),
    ])
  }, [token])
  const changePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSecurityMessage('')
    setError('')
    const form = new FormData(event.currentTarget)
    const token = localStorage.getItem('evee_token')
    try {
      await api.put('/customer/password', {
        current_password: form.get('current_password'),
        password: form.get('password'),
        password_confirmation: form.get('password_confirmation'),
      }, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      setSecurityMessage('Password changed successfully.')
      event.currentTarget.reset()
    } catch (e: any) {
      setError(e.response?.data?.message || 'Unable to change password.')
    }
  }
  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProfileMessage('')
    setError('')
    const form = new FormData(event.currentTarget)
    const token = localStorage.getItem('evee_token')
    try {
      const { data } = await api.put('/customer/profile', {
        name: form.get('name'),
        phone: form.get('phone'),
      }, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      setProfile(data.data)
      setProfileMessage('Profile updated successfully.')
    } catch (e: any) {
      setError(e.response?.data?.message || 'Unable to update profile.')
    }
  }
  return <>
    <PageHeading eyebrow="MY EVEE" title="Customer account" copy="Manage your profile, orders and service activity." />
    <section className="section">
      {!token && <p className="form-error" role="alert">Please sign in to open your account.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {profile && <div className="customer-summary"><strong>{profile.user.name}</strong><span>{profile.user.email}</span><span>{profile.user.phone || 'No phone added'}</span></div>}
      {profile && <form className="form-section track-form" onSubmit={updateProfile}><h2>Profile</h2><div className="form-grid"><label>Full name<input name="name" defaultValue={profile.user.name} required /></label><label>Phone<input name="phone" type="tel" defaultValue={profile.user.phone || ''} /></label></div>{profileMessage && <p className="form-success" role="status">{profileMessage}</p>}<button className="button" type="submit">Save profile</button></form>}
      <div className="customer-order-grid">{orders.length ? orders.map(order => <article className="service-card" key={order.id}><span className="eyebrow">{order.reference}</span><h3>PKR {Number(order.total).toLocaleString('en-PK')}</h3><p>Status: {order.status} · Payment: {order.payment_status}</p><Link to={`/track-order/${order.reference}`}>Track order <ChevronRight size={15} /></Link></article>) : <div className="empty-state"><Box /><h2>No orders yet</h2><Link className="text-link" to="/parts">Explore EVEE parts</Link></div>}</div>
      {notifications.length > 0 && <div className="notification-list"><h2>Notifications</h2>{notifications.map(item => <article key={item.id}><strong>{item.type}</strong><p>{item.message}</p></article>)}</div>}
      <form className="form-section track-form" onSubmit={changePassword}>
        <h2>Account security</h2>
        <div className="form-grid">
          <label>Current password<input name="current_password" type="password" required /></label>
          <label>New password<input name="password" type="password" autoComplete="new-password" required /></label>
          <label>Confirm new password<input name="password_confirmation" type="password" autoComplete="new-password" required /></label>
        </div>
        {securityMessage && <p className="form-success" role="status">{securityMessage}</p>}
        <button className="button" type="submit">Change password</button>
      </form>
    </section>
  </>
}

function TechnicianPortalPage() {
  const [token] = useState(() => localStorage.getItem('evee_token'))
  const [jobs, setJobs] = useState<TechnicianJobRecord[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (!token) return
    api.get<unknown>('/technician/jobs', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => setJobs(parseApiPage<TechnicianJobRecord>(data, '/technician/jobs').data))
      .catch((error: unknown) => setError(apiErrorMessage(error, 'Assigned jobs are unavailable for this account.')))
  }, [token])
  return <><PageHeading eyebrow="TECHNICIAN PORTAL" title="Assigned service jobs" copy="Only appointments assigned to your technician account are displayed." /><section className="section">{!token && <p className="form-error" role="alert">Please sign in as a technician.</p>}{error && <p className="form-error" role="alert">{error}</p>}<div className="customer-order-grid">{jobs.map(job => <article className="service-card" key={job.id}><span className="eyebrow">{job.reference}</span><h3>{job.scooter_model}</h3><p>{job.preferred_date} · {job.preferred_time}</p><p>Status: {job.status}</p></article>)}{jobs.length === 0 && !error && token && <div className="empty-state"><Wrench /><h2>No assigned jobs</h2></div>}</div></section></>
}

function OrderTrackingPage() {
  const { reference = '' } = useParams<{ reference: string }>()
  const [form, setForm] = useState({ phone: '' })
  const [order, setOrder] = useState<TrackedOrder | null>(null)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      const { data } = await api.post<unknown>('/orders/track', { reference, phone: form.phone })
      setOrder(parseApiRecord<TrackedOrder>(data, '/orders/track'))
    } catch (e: any) {
      setError(e.response?.data?.message || 'Order could not be found.')
    }
  }
  return <><PageHeading eyebrow="ORDER TRACKING" title="Track your EVEE order" copy="Enter the phone number used at checkout and your order reference." /><form className="form-section" onSubmit={submit}><div className="form-grid"><label>Order reference<input value={reference} readOnly /></label><label>Registered phone<input value={form.phone} onChange={event => setForm({ phone: event.target.value })} required /></label></div>{error && <p className="form-error" role="alert">{error}</p>}<button className="button" type="submit">Track order</button>{order && <div className="booking-result"><strong>{order.reference}</strong><p>Status: {order.status}</p><p>Payment: {order.payment_status}</p>{order.timeline?.map((step: any) => <p key={step.id}>{step.status} · {step.created_at}</p>)}</div>}</form></>
}

/* ============================================================
   LOGIN PAGE
   ============================================================ */
function LoginPage() {
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [searchParams] = useSearchParams()
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>(() => (
    searchParams.get('mode') === 'reset' ? 'reset' : 'login'
  ))
  const navigate = useNavigate()
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    const form = new FormData(event.currentTarget)
    try {
      if (mode === 'forgot') {
        const email = String(form.get('email') || '')
        const { data } = await api.post<{ message: string }>('/auth/forgot-password', { email })
        setNotice(data.message)
        return
      }
      if (mode === 'reset') {
        await api.post('/auth/reset-password', {
          token: searchParams.get('token'),
          email: searchParams.get('email') || form.get('email'),
          password: form.get('password'),
          password_confirmation: form.get('password_confirmation'),
        })
        setMode('login')
        setNotice('Password reset. Sign in with your new password.')
        navigate('/login', { replace: true })
        return
      }
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register'
      const payload = mode === 'login'
        ? { email: form.get('email'), password: form.get('password') }
        : {
            name: form.get('name'),
            email: form.get('email'),
            phone: form.get('phone'),
            password: form.get('password'),
            password_confirmation: form.get('password_confirmation'),
          }
      const { data } = await api.post<unknown>(endpoint, payload)
      const credentials = parseApiRecord<{ token: string }>(data, endpoint)
      const me = await api.get<unknown>('/auth/me', { headers: { Authorization: `Bearer ${credentials.token}` } })
      const user = parseApiRecord<{ role_name: string }>(me.data, '/auth/me')
      localStorage.setItem('evee_token', credentials.token)
      navigate(['super_admin', 'admin', 'sub_admin', 'manager', 'product_manager'].includes(user.role_name) ? '/dashboard' : user.role_name === 'technician' ? '/technician' : '/account')
    } catch (error: unknown) {
      setError(apiErrorMessage(error, mode === 'login' ? 'Login failed.' : 'Registration failed.'))
    } finally {
      setBusy(false)
    }
  }
  const title = mode === 'login'
    ? 'EVEE account access'
    : mode === 'register'
      ? 'Register for EVEE'
      : mode === 'forgot'
        ? 'Reset your password'
        : 'Choose a new password'
  const copy = mode === 'login'
    ? 'Sign in to view the dashboard and the bookings linked to your account.'
    : mode === 'register'
      ? 'Create a customer account to track orders and service bookings.'
      : mode === 'forgot'
        ? 'If an account exists for that email, reset instructions will be sent.'
        : 'Set a new password to regain access to your EVEE account.'
  return (
    <>
      <PageHeading eyebrow={mode === 'register' ? 'CREATE ACCOUNT' : 'SECURE ACCOUNT ACCESS'} title={title} copy={copy} />
      <form className="form-section track-form" onSubmit={submit} aria-busy={busy}>
        <div className="form-grid">
          {mode === 'register' && <><label>Full name<input name="name" autoComplete="name" required /></label><label>Phone<input name="phone" type="tel" autoComplete="tel" required /></label></>}
          {mode !== 'reset' || !searchParams.get('email') ? <label>Email<input name="email" type="email" autoComplete="email" defaultValue={searchParams.get('email') || ''} required /></label> : null}
          {(mode === 'login' || mode === 'register' || mode === 'reset') && <label>Password<span className="password-field"><input name="password" type={passwordVisible ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'reset' ? 8 : undefined} /><button type="button" aria-label={passwordVisible ? 'Hide password' : 'Show password'} onClick={() => setPasswordVisible(value => !value)}>{passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label>}
          {(mode === 'register' || mode === 'reset') && <label>Confirm password<input name="password_confirmation" type="password" autoComplete="new-password" required /></label>}
        </div>
        {notice && <p className="form-success" role="status">{notice}</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Reset password'}</button>
        {mode === 'login' && <button type="button" className="text-link" onClick={() => { setError(''); setNotice(''); setMode('forgot') }}>Forgot password?</button>}
        {mode === 'login' && <button type="button" className="button button-outline" onClick={() => { setError(''); setNotice(''); setMode('register') }}>Create an account</button>}
        {mode !== 'login' && <button type="button" className="button button-outline" onClick={() => { setError(''); setNotice(''); setMode('login') }}>Back to sign in</button>}
      </form>
    </>
  )
}

/* ============================================================
   ADMIN SITE MEDIA MANAGER
   ============================================================ */
type SiteMediaForm = {
  placement: SiteMediaPlacement
  slot: string
  title: string
  subtitle: string
  description: string
  alt_text: string
  cta_label: string
  cta_url: string
  sort_order: string
  is_active: boolean
}

const emptySiteMediaForm: SiteMediaForm = {
  placement: 'hero',
  slot: '1',
  title: '',
  subtitle: '',
  description: '',
  alt_text: '',
  cta_label: '',
  cta_url: '',
  sort_order: '0',
  is_active: true,
}

function SiteMediaManager() {
  const [media, setMedia] = useState<SiteMedia[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState<SiteMediaForm>(emptySiteMediaForm)
  const [file, setFile] = useState<File | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploadPercent, setUploadPercent] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [fileInputKey, setFileInputKey] = useState(0)

  useEffect(() => {
    let active = true
    const token = localStorage.getItem('evee_token')
    api.get<unknown>('/admin/site-media', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(({ data }) => { if (active) setMedia(parseApiArray<SiteMedia>(data, '/admin/site-media')) })
      .catch((error: unknown) => {
        if (active) setListError(apiErrorMessage(error, 'Unable to load website media.'))
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reloadKey])

  const resetForm = () => {
    setForm(emptySiteMediaForm)
    setFile(null)
    setEditingId(null)
    setFileInputKey(key => key + 1)
  }

  const editMedia = (item: SiteMedia) => {
    setActionError('')
    setNotice('')
    setEditingId(item.id)
    setFile(null)
    setFileInputKey(key => key + 1)
    setForm({
      placement: item.placement,
      slot: item.slot?.toString() ?? '',
      title: item.title,
      subtitle: item.subtitle || '',
      description: item.description || '',
      alt_text: item.alt_text || '',
      cta_label: item.cta_label || '',
      cta_url: item.cta_url || '',
      sort_order: item.sort_order.toString(),
      is_active: item.is_active ?? true,
    })
  }

  const saveMedia = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setActionError('')
    setNotice('')
    if (!editingId && !file) {
      setActionError('Choose an image or video file before adding media.')
      return
    }

    const payload = new FormData()
    Object.entries(form).forEach(([key, value]) => payload.append(key, key === 'is_active' ? (value ? '1' : '0') : String(value)))
    if (file) payload.append('file', file)
    const token = localStorage.getItem('evee_token')
    const config = {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      onUploadProgress: (event: AxiosProgressEvent) => {
        if (event.total && event.total > 0) setUploadPercent(Math.round((event.loaded / event.total) * 100))
      },
    }

    setSaving(true)
    setUploadPercent(null)
    try {
      if (editingId) {
        await api.post(`/admin/site-media/${editingId}`, payload, config)
      } else {
        await api.post('/admin/site-media', payload, config)
      }
      setNotice(editingId ? 'Website media updated.' : 'Media uploaded and saved.')
      resetForm()
      setReloadKey(key => key + 1)
    } catch (error: unknown) {
      setActionError(apiErrorMessage(error, 'Unable to save website media.'))
    } finally {
      setSaving(false)
      setUploadPercent(null)
    }
  }

  const deleteMedia = async (item: SiteMedia) => {
    if (!window.confirm(`Delete "${item.title}" and its uploaded file?`)) return
    setActionError('')
    setNotice('')
    setDeletingId(item.id)
    const token = localStorage.getItem('evee_token')
    try {
      await api.delete(`/admin/site-media/${item.id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      setMedia(items => items.filter(existing => existing.id !== item.id))
      if (editingId === item.id) resetForm()
      setNotice('Media item deleted.')
    } catch (error: unknown) {
      setActionError(apiErrorMessage(error, 'Unable to delete this media item.'))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="site-media-manager">
      <div className="site-media-manager-intro">
        <div><h3>Website media library</h3><p>Upload and organize the homepage slideshow, cards, banners and gallery. Only active items appear publicly.</p></div>
        <span>IMAGES · VIDEO · UP TO 50 MB</span>
      </div>
      {actionError && <p className="glass-alert" role="alert">{actionError}</p>}
      {notice && <p className="site-media-notice" role="status">{notice}</p>}

      <div className="site-media-admin-layout">
        <form className="site-media-form" onSubmit={saveMedia}>
          <div className="site-media-form-heading"><h4>{editingId ? 'Edit media item' : 'Add website media'}</h4>{editingId && <button type="button" className="site-media-cancel" onClick={resetForm}>Cancel edit</button>}</div>
          <label>Placement
            <select value={form.placement} onChange={event => {
              const placement = event.target.value as SiteMediaPlacement
              setForm(value => ({ ...value, placement, slot: placement === 'hero' ? value.slot || '1' : '' }))
            }}>
              <option value="hero">Hero slideshow</option>
              <option value="card">Homepage card</option>
              <option value="banner">Wide banner</option>
              <option value="gallery">Gallery</option>
            </select>
          </label>
          {form.placement === 'hero' && (
            <label>Hero slide position
              <select value={form.slot} onChange={event => setForm(value => ({ ...value, slot: event.target.value }))} required>
                <option value="">Choose a slot</option>
                {[1, 2, 3, 4].map(slot => {
                  const occupied = media.some(item => item.placement === 'hero' && item.slot === slot && item.id !== editingId)
                  return <option key={slot} value={slot} disabled={occupied}>{slot}{occupied ? ' · already used' : ' · available'}</option>
                })}
              </select>
            </label>
          )}
          <label>Title<input value={form.title} onChange={event => setForm(value => ({ ...value, title: event.target.value }))} maxLength={255} required /></label>
          <label>Subtitle<input value={form.subtitle} onChange={event => setForm(value => ({ ...value, subtitle: event.target.value }))} maxLength={255} /></label>
          <label>Description<textarea value={form.description} onChange={event => setForm(value => ({ ...value, description: event.target.value }))} maxLength={3000} rows={3} /></label>
          <label>Image description (alt text)<input value={form.alt_text} onChange={event => setForm(value => ({ ...value, alt_text: event.target.value }))} maxLength={500} /></label>
          <div className="site-media-form-row">
            <label>Button label<input value={form.cta_label} onChange={event => setForm(value => ({ ...value, cta_label: event.target.value }))} maxLength={100} /></label>
            <label>Button link<input value={form.cta_url} onChange={event => setForm(value => ({ ...value, cta_url: event.target.value }))} placeholder="/vehicles or https://…" maxLength={1000} /></label>
          </div>
          <div className="site-media-form-row">
            <label>Display order<input type="number" min="0" max="100000" value={form.sort_order} onChange={event => setForm(value => ({ ...value, sort_order: event.target.value }))} /></label>
            <label className="site-media-active-toggle"><input type="checkbox" checked={form.is_active} onChange={event => setForm(value => ({ ...value, is_active: event.target.checked }))} /> Show on website</label>
          </div>
          <label>Upload image or video
            <input key={fileInputKey} type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" required={!editingId} onChange={event => setFile(event.target.files?.[0] ?? null)} />
            <small>JPG, PNG, WebP, GIF, MP4, WebM or MOV. Choose a new file to replace the current one.</small>
          </label>
          <button className="glass-export site-media-submit" type="submit" disabled={saving}>
            {saving ? uploadPercent === null ? 'Saving media…' : `Uploading ${uploadPercent}%…` : editingId ? 'Save changes' : 'Upload media'}
          </button>
        </form>

        <section className="site-media-admin-library" aria-label="Uploaded website media">
          <div className="site-media-library-heading"><h4>Uploaded media</h4><span>{media.length} items</span></div>
          {loading && <p className="glass-empty" role="status">Loading media library…</p>}
          {listError && <p className="glass-alert" role="alert">
            {listError}
            <button type="button" className="inline-retry" onClick={() => {
              setLoading(true)
              setListError('')
              setReloadKey(key => key + 1)
            }}>Retry</button>
          </p>}
          {!loading && !listError && media.length === 0 && <p className="glass-empty">No media uploaded yet. Add the first homepage image or video.</p>}
          <div className="site-media-library-grid">
            {media.map(item => (
              <article className="site-media-admin-card" key={item.id}>
                <div className="site-media-admin-preview"><SiteMediaElement media={item} /></div>
                <div className="site-media-admin-card-body">
                  <div className="site-media-card-meta"><span>{item.placement}{item.placement === 'hero' ? ` · slide ${item.slot}` : ''}</span><b className={item.is_active ? 'published' : ''}>{item.is_active ? 'LIVE' : 'DRAFT'}</b></div>
                  <h5>{item.title}</h5>
                  {item.description && <p>{item.description}</p>}
                  <div className="site-media-card-actions">
                    <button type="button" onClick={() => editMedia(item)}>Edit</button>
                    <button type="button" className="delete" onClick={() => void deleteMedia(item)} disabled={deletingId === item.id}>{deletingId === item.id ? 'Deleting…' : 'Delete'}</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}

function EveeCardArtwork({ detailsVisible }: { detailsVisible: boolean }) {
  const membershipNumber = 'EVEE 2048 8840'
  const maskedNumber = '•••• •••• 8840'
  const contourRadii = Array.from({ length: 18 }, (_, index) => 72 + index * 24)

  return (
    <span className="evee-card-artwork">
      <svg aria-hidden="true" viewBox="0 0 640 404" className="evee-card-contours">
        {contourRadii.map(radius => (
          <circle key={radius} cx="-20" cy="-28" r={radius} fill="none" stroke="currentColor" strokeOpacity={0.32 - (radius - 72) * 0.00018} strokeWidth="1.5" />
        ))}
      </svg>
      <span className="evee-card-art-glow" />
      <span className="evee-card-art-copy">
        <span>EVEE ADMIN</span>
        <DigitSwap
          value={detailsVisible ? membershipNumber : maskedNumber}
          animationKey={detailsVisible ? 'revealed' : 'masked'}
          direction={detailsVisible ? 'up' : 'down'}
          suffixLength={4}
          glyphClassName={detailsVisible ? 'evee-card-number evee-card-number-visible' : 'evee-card-number'}
          suffixClassName="evee-card-number-suffix"
          className="evee-card-number-row"
        />
      </span>
      <span className="evee-card-chip"><i /><i /><i /><i /></span>
      <span className="evee-card-brand">EVEE <i /></span>
      <span className="evee-card-validity">
        <span><small>VALIDITY</small><strong>12/29</strong></span>
        <span><small>CODE</small><DigitSwap value={detailsVisible ? '884' : '•••'} animationKey={detailsVisible ? 'revealed-code' : 'masked-code'} direction={detailsVisible ? 'up' : 'down'} className="evee-card-code" /></span>
      </span>
    </span>
  )
}

/* ============================================================
   DASHBOARD PAGE
   ============================================================ */
function DashboardPage() {
  const navigate = useNavigate()
  const { section } = useParams()
  const viewBySlug: Record<string, string> = {
    overview: 'Overview',
    bookings: 'Bookings',
    profile: 'Profile',
    activity: 'Activity',
    products: 'Products',
    categories: 'Categories',
    services: 'Services',
    quotations: 'Quotations',
    users: 'Users',
    settings: 'Settings',
    sales: 'Sales',
    purchases: 'Purchases',
    expenses: 'Expenses',
    invoices: 'Invoices',
    payments: 'Payments',
    reports: 'Reports',
    customers: 'Customers',
    inventory: 'Inventory',
    technicians: 'Technicians',
    'website-media': 'Website media',
    'website-pages': 'Website pages',
  }
  const [hasToken] = useState(() => Boolean(localStorage.getItem('evee_token')))
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [statsError, setStatsError] = useState('')
  const [error, setError] = useState('')
  const [roleData, setRoleData] = useState<BookingPageData | null>(null)
  const [customers, setCustomers] = useState<CustomerRecord[]>([])
  const [inventory, setInventory] = useState<InventoryRecord[]>([])
  const [technicians, setTechnicians] = useState<TechnicianRecord[]>([])
  const [sales, setSales] = useState<SaleRecord[]>([])
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([])
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([])
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([])
  const [products, setProducts] = useState<AdminModuleRecord[]>([])
  const [categories, setCategories] = useState<AdminModuleRecord[]>([])
  const [services, setServices] = useState<AdminModuleRecord[]>([])
  const [quotations, setQuotations] = useState<AdminModuleRecord[]>([])
  const [users, setUsers] = useState<AdminModuleRecord[]>([])
  const [settings, setSettings] = useState<AdminModuleRecord[]>([])
  const [salesReport, setSalesReport] = useState<SalesReport | null>(null)
  const [adminProfile, setAdminProfile] = useState<AdminProfileRecord | null>(null)
  const [activities, setActivities] = useState<ActivityRecord[]>([])
  const [eveeCardOpen, setEveeCardOpen] = useState(false)
  const [eveeCardDetails, setEveeCardDetails] = useState(false)
  const [eveeCardMenuOpen, setEveeCardMenuOpen] = useState(false)
  const [loading, setLoading] = useState(hasToken)
  const activeView = section ? viewBySlug[section] || 'Overview' : 'Overview'
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today')
  const [exportFormat, setExportFormat] = useState<'csv' | 'pdf' | 'xlsx'>('csv')
  const [today] = useState(() => new Date())
  useEffect(() => {
    let active = true
    const token = localStorage.getItem('evee_token')
    if (!token) return () => { active = false }
    const config = { headers: { Authorization: `Bearer ${token}` } }
    const statsRequest = api.get<unknown>('/admin/dashboard', config)
      .then(({ data }) => { if (active) setStats(parseApiRecord<DashboardStats>(data, '/admin/dashboard')) })
      .catch((error: unknown) => { if (active) setStatsError(apiErrorMessage(error, 'Admin summary metrics are unavailable for this account.')) })
    const bookingsRequest = api.get<unknown>('/bookings', config)
      .then(({ data }) => { if (active) setRoleData(parseApiPage<BookingRecord>(data, '/bookings')) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load dashboard bookings.')) })
    const customersRequest = api.get<unknown>('/admin/customers', config)
      .then(({ data }) => { if (active) setCustomers(parseApiPage<CustomerRecord>(data, '/admin/customers').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin customers.')) })
    const inventoryRequest = api.get<unknown>('/admin/inventory', config)
      .then(({ data }) => { if (active) setInventory(parseApiPage<InventoryRecord>(data, '/admin/inventory').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin inventory.')) })
    const techniciansRequest = api.get<unknown>('/admin/technicians', config)
      .then(({ data }) => { if (active) setTechnicians(parseApiPage<TechnicianRecord>(data, '/admin/technicians').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin technicians.')) })
    const salesRequest = api.get<unknown>('/admin/sales', config)
      .then(({ data }) => { if (active) setSales(parseApiPage<SaleRecord>(data, '/admin/sales').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin sales.')) })
    const purchasesRequest = api.get<unknown>('/admin/purchases', config)
      .then(({ data }) => { if (active) setPurchases(parseApiPage<PurchaseRecord>(data, '/admin/purchases').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin purchases.')) })
    const expensesRequest = api.get<unknown>('/admin/expenses', config)
      .then(({ data }) => { if (active) setExpenses(parseApiPage<ExpenseRecord>(data, '/admin/expenses').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin expenses.')) })
    const invoicesRequest = api.get<unknown>('/admin/invoices', config)
      .then(({ data }) => { if (active) setInvoices(parseApiPage<InvoiceRecord>(data, '/admin/invoices').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin invoices.')) })
    const salesReportRequest = api.get<unknown>('/admin/reports/sales', config)
      .then(({ data }) => { if (active) setSalesReport(parseApiRecord<SalesReport>(data, '/admin/reports/sales')) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load the sales report.')) })
    const productRequest = api.get<unknown>('/admin/products', config)
      .then(({ data }) => { if (active) setProducts(parseApiPage<AdminModuleRecord>(data, '/admin/products').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin products.')) })
    const categoryRequest = api.get<unknown>('/admin/categories', config)
      .then(({ data }) => { if (active) setCategories(parseApiPage<AdminModuleRecord>(data, '/admin/categories').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin categories.')) })
    const serviceRequest = api.get<unknown>('/admin/services', config)
      .then(({ data }) => { if (active) setServices(parseApiPage<AdminModuleRecord>(data, '/admin/services').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin services.')) })
    const quotationRequest = api.get<unknown>('/admin/quotations', config)
      .then(({ data }) => { if (active) setQuotations(parseApiPage<AdminModuleRecord>(data, '/admin/quotations').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin quotations.')) })
    const userRequest = api.get<unknown>('/admin/users', config)
      .then(({ data }) => { if (active) setUsers(parseApiPage<AdminModuleRecord>(data, '/admin/users').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin users.')) })
    const settingsRequest = api.get<unknown>('/admin/settings', config)
      .then(({ data }) => { if (active) setSettings(parseApiArray<AdminModuleRecord>(data, '/admin/settings')) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load business settings.')) })
    const profileRequest = api.get<unknown>('/admin/profile', config)
      .then(({ data }) => { if (active) setAdminProfile(parseApiRecord<AdminProfileRecord>(data, '/admin/profile')) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load admin profile.')) })
    const activityRequest = api.get<unknown>('/admin/activity', config)
      .then(({ data }) => { if (active) setActivities(parseApiPage<ActivityRecord>(data, '/admin/activity').data) })
      .catch((error: unknown) => { if (active) setError(apiErrorMessage(error, 'Unable to load administrator activity.')) })
    Promise.all([
      statsRequest, bookingsRequest, customersRequest, inventoryRequest, techniciansRequest,
      salesRequest, purchasesRequest, expensesRequest, invoicesRequest, salesReportRequest,
      productRequest, categoryRequest, serviceRequest, quotationRequest, userRequest, settingsRequest,
      profileRequest, activityRequest,
    ]).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const navItems = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Bookings', icon: CalendarDays },
    { label: 'Profile', icon: Users },
    { label: 'Activity', icon: ClipboardCheck },
    { label: 'Products', icon: Package },
    { label: 'Categories', icon: Box },
    { label: 'Services', icon: Wrench },
    { label: 'Quotations', icon: ClipboardCheck },
    { label: 'Users', icon: Users },
    { label: 'Settings', icon: Gauge },
    { label: 'Sales', icon: CircleDollarSign },
    { label: 'Purchases', icon: Package },
    { label: 'Expenses', icon: Download },
    { label: 'Invoices', icon: ClipboardCheck },
    { label: 'Payments', icon: CircleGauge },
    { label: 'Reports', icon: LayoutDashboard },
    { label: 'Customers', icon: Users },
    { label: 'Inventory', icon: Package },
    { label: 'Technicians', icon: ClipboardCheck },
    { label: 'Website pages', icon: LayoutDashboard },
    { label: 'Website media', icon: Package },
  ]
  const metricCards = [
    { label: 'Total sales', value: stats ? `PKR ${Number(stats.total_sales).toLocaleString('en-PK')}` : '—', icon: CircleDollarSign, trend: 'All confirmed sales', tone: 'featured' },
    { label: 'Today’s sales', value: stats ? `PKR ${Number(stats.todays_sales).toLocaleString('en-PK')}` : '—', icon: CalendarCheck, trend: 'Today', tone: 'green' },
    { label: 'Monthly sales', value: stats ? `PKR ${Number(stats.monthly_sales).toLocaleString('en-PK')}` : '—', icon: LayoutDashboard, trend: 'Current month', tone: 'cream' },
    { label: 'Total orders', value: stats?.total_orders ?? '—', icon: Package, trend: 'Sales records', tone: 'cream' },
    { label: 'Total purchases', value: stats ? `PKR ${Number(stats.total_purchases).toLocaleString('en-PK')}` : '—', icon: Package, trend: 'Purchase orders', tone: 'cream' },
    { label: 'Total expenses', value: stats ? `PKR ${Number(stats.total_expenses).toLocaleString('en-PK')}` : '—', icon: Download, trend: 'Operating costs', tone: 'cream' },
    { label: 'Outstanding', value: stats ? `PKR ${Number(stats.outstanding_payments).toLocaleString('en-PK')}` : '—', icon: CircleGauge, trend: 'Customer balances', tone: 'cream' },
    { label: 'Inventory value', value: stats ? `PKR ${Number(stats.inventory_value).toLocaleString('en-PK')}` : '—', icon: Box, trend: 'Stock at retail value', tone: 'cream' },
    { label: 'Low stock', value: stats?.low_stock_products ?? '—', icon: Package, trend: 'Needs restocking', tone: 'cream' },
    { label: 'Service bookings', value: stats?.service_bookings ?? '—', icon: CalendarDays, trend: 'All appointments', tone: 'cream' },
    { label: 'Completed services', value: stats?.completed_services ?? '—', icon: ClipboardCheck, trend: 'Delivered', tone: 'green' },
  ]
  const bookings = roleData?.data ?? []
  const filteredBookings = bookings.filter(row => {
    const searchMatches = `${row.reference} ${row.scooter_model} ${row.status}`.toLowerCase().includes(searchTerm.trim().toLowerCase())
    const statusMatches = statusFilter === 'all' || row.status === statusFilter
    const created = new Date(row.created_at)
    const dateMatches = Number.isNaN(created.getTime()) || (
      period === 'today'
        ? created.toDateString() === today.toDateString()
        : period === 'week'
          ? created >= new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)
          : created.getFullYear() === today.getFullYear() && created.getMonth() === today.getMonth()
    )
    return searchMatches && statusMatches && dateMatches
  })
  const exportBookings = () => {
    const columns = ['Reference', 'Vehicle model', 'Status', 'Created at']
    const rows = filteredBookings.map(row => [row.reference, row.scooter_model, row.status, row.created_at])
    const csv = [columns, ...rows]
      .map(row => row.map(value => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'evee-bookings.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  }
  const logout = async () => {
    const token = localStorage.getItem('evee_token')
    try {
      if (token) await api.post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } })
    } catch {
      // Local session cleanup still occurs even if the server revocation request fails.
    } finally {
      localStorage.removeItem('evee_token')
      navigate('/login', { replace: true })
    }
  }
  const saveAdminProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const token = localStorage.getItem('evee_token')
    try {
      const response = await api.put<unknown>('/admin/profile', {
        name: form.get('name'),
        phone: form.get('phone') || null,
      }, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      setAdminProfile(current => current ? {
        ...current,
        name: parseApiRecord<AdminProfileRecord>(response.data, '/admin/profile').name,
        phone: parseApiRecord<AdminProfileRecord>(response.data, '/admin/profile').phone,
      } : current)
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Unable to save administrator profile.'))
    }
  }
  const changeAdminPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const token = localStorage.getItem('evee_token')
    try {
      await api.put('/customer/password', {
        current_password: form.get('current_password'),
        password: form.get('password'),
        password_confirmation: form.get('password_confirmation'),
      }, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      localStorage.removeItem('evee_token')
      navigate('/login', { replace: true })
    } catch (caught) {
      setError(apiErrorMessage(caught, 'Unable to change administrator password.'))
    }
  }
  return (
    <main className="glass-dashboard">
      <aside className="glass-rail">
        <Link className="glass-brand" to="/">
          <span className="brand-mark">E</span>
          <span><strong>EVEE</strong><small>CONTROL CENTER</small></span>
        </Link>
        <nav className="glass-nav" aria-label="Admin navigation">
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} aria-label={label} className={activeView === label ? 'active' : ''} onClick={() => {
              const slug = Object.entries(viewBySlug).find(([, view]) => view === label)?.[0] || 'overview'
              navigate(slug === 'overview' ? '/dashboard' : `/dashboard/${slug}`)
            }}>
              <Icon size={18} /><span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <section className={`glass-workspace${activeView === 'Website media' ? ' media-workspace' : ''}`}>
        {apiConfigurationError && <div className="glass-alert" role="alert">{apiConfigurationError}</div>}
        <header className="glass-topbar">
          <div>
            <span className="glass-kicker">EVEE WORKSPACE</span>
            <h1>{activeView}</h1>
          </div>
          <label className="glass-search"><Search size={16} /><input aria-label="Search bookings" placeholder="Search bookings…" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} /></label>
          <div className="glass-actions">
            <button type="button" className="glass-avatar" aria-label="Open administrator profile" onClick={() => navigate('/dashboard/profile')}>{adminProfile?.name?.slice(0, 2).toUpperCase() || 'EV'}</button>
            <button type="button" className="secondary-button" onClick={() => void logout()}>Logout</button>
          </div>
        </header>

        {(error || statsError || !hasToken) && <div className="glass-alert" role="alert">{error || statsError || 'Please sign in to open the dashboard.'}</div>}

        {activeView === 'Overview' && (
          <motion.section
            className="evee-card-folder-section"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
          >
            <div className="evee-card-folder-heading">
              <div><span>EVEE WORKSPACE</span><h2>Administrator identity</h2></div>
              <span className="evee-card-folder-status"><i /> Systems active</span>
            </div>
            <div className="evee-card-folder-stage">
              <CardFolder
                title={adminProfile?.name || 'EVEE Admin'}
                cardNumber="EVEE20488840"
                expiry="12/29"
                cvv="884"
                open={eveeCardOpen}
                onOpenChange={setEveeCardOpen}
                detailsVisible={eveeCardDetails}
                onDetailsVisibleChange={setEveeCardDetails}
                onClick={() => setEveeCardMenuOpen(false)}
                onAction={() => setEveeCardMenuOpen(current => !current)}
                ariaLabel="EVEE administrator membership folder"
                actionLabel="Open EVEE administrator actions"
                card={<EveeCardArtwork detailsVisible={eveeCardDetails} />}
                className="evee-card-folder"
                cardClassName="evee-card-folder-card"
              />
              {eveeCardMenuOpen && (
                <div className="evee-card-action-menu" role="menu">
                  <button type="button" role="menuitem" onClick={() => { navigate('/dashboard/profile'); setEveeCardMenuOpen(false) }}>Open profile</button>
                  <button type="button" role="menuitem" onClick={() => { navigate('/dashboard/activity'); setEveeCardMenuOpen(false) }}>View activity</button>
                  <button type="button" role="menuitem" onClick={() => { navigate('/dashboard/users'); setEveeCardMenuOpen(false) }}>Manage users</button>
                </div>
              )}
            </div>
          </motion.section>
        )}

        {activeView === 'Overview' && (<div className="glass-toolbar">
          <div className="glass-period">
            {(['today', 'week', 'month'] as const).map(value => <button key={value} className={period === value ? 'active' : ''} aria-pressed={period === value} onClick={() => setPeriod(value)}>{value[0].toUpperCase() + value.slice(1)}</button>)}
          </div>
          <select className="glass-filter" aria-label="Export format" value={exportFormat} onChange={event => setExportFormat(event.target.value as 'csv' | 'pdf' | 'xlsx')}>
            <option value="csv">CSV</option>
            <option value="pdf">PDF</option>
            <option value="xlsx">Excel XLSX</option>
          </select>
          <button
            className="glass-export"
            onClick={() => {
              exportBookings()
            }}
            disabled={filteredBookings.length === 0}
          >
            <Download size={15} /> Export report
          </button>
        </div>)}

        {activeView === 'Overview' && (
        <><div className="glass-metrics">
          {metricCards.map(({ label, value, icon: Icon, trend, tone }) => (
            <motion.article className={`glass-metric ${tone}`} key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className="glass-metric-head"><span>{label}</span><span className="glass-metric-icon"><Icon size={16} /></span></div>
              <strong>{value}</strong>
              <span className="glass-trend">{trend}</span>
            </motion.article>
          ))}
        </div>

        <div className="glass-grid">
          <article className="glass-panel glass-operations">
            <div className="glass-panel-head"><div><h2>Service operations</h2><p>Booking status from the database</p></div></div>
            <div className="operation-row"><span>Completed jobs</span><strong>{stats?.completed_jobs ?? '—'}</strong></div>
            <div className="operation-track"><i style={{ width: `${stats?.bookings ? Math.min(100, ((stats.completed_jobs || 0) / stats.bookings) * 100) : 0}%` }} /></div>
            <div className="operation-row"><span>Pending jobs</span><strong>{stats?.pending_bookings ?? '—'}</strong></div>
            <div className="operation-track warning"><i style={{ width: `${stats?.bookings ? Math.min(100, ((stats.pending_bookings || 0) / stats.bookings) * 100) : 0}%` }} /></div>
          </article>

          <article className="glass-panel glass-chart">
            <div className="glass-panel-head"><div><h2>Workshop snapshot</h2><p>Current totals</p></div></div>
            <div className="snapshot-stats">
              <div><span>Confirmed bookings</span><strong>{stats?.confirmed_bookings ?? '—'}</strong></div>
              <div><span>Active technicians</span><strong>{stats?.technicians ?? '—'}</strong></div>
              <div><span>Listed parts</span><strong>{stats?.products ?? '—'}</strong></div>
              <div><span>Low-stock items</span><strong>{stats?.low_stock_products ?? '—'}</strong></div>
            </div>
          </article>
        </div></>
        )}

        <article className="glass-panel glass-table">
          <div className="glass-panel-head"><div><h2>{activeView === 'Overview' ? 'Recent bookings' : activeView}</h2><p>{activeView === 'Overview' || activeView === 'Bookings' ? `${filteredBookings.length} bookings match the selected filters` : `${activeView} records loaded from the EVEE database`}</p></div>
            {(activeView === 'Overview' || activeView === 'Bookings') && <select className="glass-filter" aria-label="Filter bookings by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="technician_assigned">Technician assigned</option>
              <option value="inspection">Inspection</option>
              <option value="in_progress">In progress</option>
              <option value="waiting_for_parts">Waiting for parts</option>
              <option value="ready_for_delivery">Ready for delivery</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>}
          </div>
          {loading ? <div className="glass-empty" role="status">Loading dashboard…</div> : activeView !== 'Overview' && activeView !== 'Bookings' ? (
            activeView === 'Website pages' ? (
              <div className="website-pages-grid">
                {[
                  ['Homepage', '/', 'Hero, services, catalog, savings and homepage sections'],
                  ['Vehicles', '/vehicles', 'Catalog listing and vehicle detail routes'],
                  ['Services', '/services', 'Public service catalogue'],
                  ['Parts', '/parts', 'Parts catalogue and search'],
                  ['Booking', '/booking', 'Customer appointment workflow'],
                  ['Track', '/track', 'Service and order tracking'],
                  ['Contact', '/contact', 'Business contact and inquiries'],
                  ['Account', '/account', 'Customer profile and account security'],
                  ['Cart', '/cart', 'Shopping cart'],
                  ['Checkout', '/checkout', 'Checkout and order creation'],
                ].map(([label, path, description]) => (
                  <Link key={path} className="website-page-card" to={path}>
                    <span className="record-icon"><LayoutDashboard size={16} /></span>
                    <div><strong>{label}</strong><p>{description}</p><small>{path}</small></div>
                    <ArrowRight size={16} />
                  </Link>
                ))}
              </div>
            ) : activeView === 'Website media' ? (
              <SiteMediaManager />
            ) : activeView === 'Products' ? (
              <AdminResourcePage kind="products" title="Products" description="Manage vehicle inventory, pricing and availability." />
            ) : activeView === 'Categories' ? (
              <AdminResourcePage kind="categories" title="Categories" description="Organize the EVEE product catalog." />
            ) : activeView === 'Services' ? (
              <AdminResourcePage kind="services" title="Services" description="Manage service offerings, pricing and duration." />
            ) : activeView === 'Quotations' ? (
              <AdminResourcePage kind="quotations" title="Quotations" description="Create quotations with server-calculated totals and status." />
            ) : activeView === 'Users' ? (
              <AdminResourcePage kind="users" title="Users" description="Create staff accounts and manage account roles and status." />
            ) : activeView === 'Settings' ? (
              <AdminResourcePage kind="settings" title="Settings" description="Manage approved business and website configuration." />
            ) : activeView === 'Inventory' ? (
              <AdminResourcePage kind="inventory" title="Inventory" description="Review stock levels and create protected adjustments." />
            ) : activeView === 'Profile' ? (
              adminProfile ? (
                <div className="admin-profile-layout">
                  <article className="glass-panel admin-profile-card">
                    <div className="admin-profile-summary">
                      <span className="glass-avatar">{adminProfile.name.slice(0, 2).toUpperCase()}</span>
                      <div><strong>{adminProfile.name}</strong><span>{adminProfile.email}</span><small>{adminProfile.role_name.replaceAll('_', ' ')}</small></div>
                    </div>
                    <div className="snapshot-stats">
                      <div><span>Active sessions</span><strong>{adminProfile.active_sessions}</strong></div>
                      <div><span>Account status</span><strong>{adminProfile.active ? 'Active' : 'Inactive'}</strong></div>
                    </div>
                    <form className="admin-profile-form" onSubmit={saveAdminProfile}>
                      <label><span>Full name</span><input name="name" defaultValue={adminProfile.name} required /></label>
                      <label><span>Phone</span><input name="phone" type="tel" defaultValue={adminProfile.phone || ''} /></label>
                      <button type="submit" className="primary-button">Save profile</button>
                    </form>
                  </article>
                  <article className="glass-panel admin-security-card">
                    <h2>Account security</h2>
                    <p>Changing the password revokes active sessions.</p>
                    <form className="admin-profile-form" onSubmit={changeAdminPassword}>
                      <label><span>Current password</span><input name="current_password" type="password" required /></label>
                      <label><span>New password</span><input name="password" type="password" minLength={12} required /></label>
                      <label><span>Confirm new password</span><input name="password_confirmation" type="password" minLength={12} required /></label>
                      <button type="submit" className="primary-button">Change password</button>
                    </form>
                  </article>
                </div>
              ) : <div className="glass-empty"><Users size={24} /><strong>Profile unavailable</strong><span>Unable to load the administrator profile.</span></div>
            ) : activeView === 'Activity' ? (
              activities.length ? (
                <div className="glass-records">
                  {activities.map(activity => (
                    <div className="glass-record" key={activity.id}>
                      <span className="record-icon"><ClipboardCheck size={15} /></span>
                      <strong>{activity.action.replaceAll('_', ' ')}</strong>
                      <span>{activity.user_name || activity.user_email || 'System'}</span>
                      <span>{activity.subject_type || 'activity'}{activity.subject_id ? ` #${activity.subject_id}` : ''}</span>
                      <span>{new Date(activity.created_at).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              ) : <div className="glass-empty"><ClipboardCheck size={24} /><strong>No administrator activity</strong><span>Login and account events will appear here.</span></div>
            ) : activeView === 'Sales' ? (
              sales.length ? <div className="glass-records">{sales.map(sale => (
                <div className="glass-record" key={sale.id}><span className="record-icon"><CircleDollarSign size={15} /></span><strong>{sale.reference}</strong><span>{sale.customer_name}</span><strong>PKR {Number(sale.total).toLocaleString('en-PK')}</strong><span className={`status status-${sale.payment_status.replaceAll('_', '-')}`}>{sale.payment_status.replaceAll('_', ' ')}</span></div>
              ))}</div> : <div className="glass-empty"><CircleDollarSign size={24} /><strong>No sales recorded</strong><span>New sales will appear here after they are saved.</span></div>
            ) : activeView === 'Purchases' ? (
              purchases.length ? <div className="glass-records">{purchases.map(purchase => (
                <div className="glass-record" key={purchase.id}><span className="record-icon"><Package size={15} /></span><strong>{purchase.reference}</strong><span>{purchase.business_name}</span><strong>PKR {Number(purchase.total).toLocaleString('en-PK')}</strong><span className={`status status-${purchase.status.replaceAll('_', '-')}`}>{purchase.status.replaceAll('_', ' ')}</span></div>
              ))}</div> : <div className="glass-empty"><Package size={24} /><strong>No purchases recorded</strong><span>Supplier purchase orders will appear here.</span></div>
            ) : activeView === 'Expenses' ? (
              expenses.length ? <div className="glass-records">{expenses.map(expense => (
                <div className="glass-record" key={expense.id}><span className="record-icon"><Download size={15} /></span><strong>{expense.reference}</strong><span>{expense.category_name}</span><strong>PKR {Number(expense.amount).toLocaleString('en-PK')}</strong><span>{expense.expense_date}</span></div>
              ))}</div> : <div className="glass-empty"><Download size={24} /><strong>No expenses recorded</strong><span>Operating expenses will appear here.</span></div>
            ) : activeView === 'Invoices' ? (
              invoices.length ? <div className="glass-records">{invoices.map(invoice => (
                <div className="glass-record" key={invoice.id}><span className="record-icon"><ClipboardCheck size={15} /></span><strong>{invoice.reference}</strong><span>{invoice.customer_name || 'Walk-in customer'}</span><strong>PKR {Number(invoice.total).toLocaleString('en-PK')}</strong><span className={`status status-${invoice.status.replaceAll('_', '-')}`}>{invoice.status.replaceAll('_', ' ')}</span></div>
              ))}</div> : <div className="glass-empty"><ClipboardCheck size={24} /><strong>No invoices generated</strong><span>Invoices are created automatically with each confirmed sale.</span></div>
            ) : activeView === 'Payments' ? (
              <div className="glass-empty"><CircleGauge size={24} /><strong>Payment ledger</strong><span>{salesReport ? `Outstanding receivables: PKR ${Number(salesReport.outstanding || 0).toLocaleString('en-PK')}` : 'Payment records are available in the sales and transaction APIs.'}</span></div>
            ) : activeView === 'Reports' ? (
              <div className="snapshot-stats">
                <div><span>Gross sales</span><strong>PKR {Number(salesReport?.gross_sales || 0).toLocaleString('en-PK')}</strong></div>
                <div><span>Discounts</span><strong>PKR {Number(salesReport?.discounts || 0).toLocaleString('en-PK')}</strong></div>
                <div><span>Taxes</span><strong>PKR {Number(salesReport?.taxes || 0).toLocaleString('en-PK')}</strong></div>
                <div><span>Payments received</span><strong>PKR {Number(salesReport?.payments_received || 0).toLocaleString('en-PK')}</strong></div>
              </div>
            ) : activeView === 'Customers' ? (
              customers.length ? (
                <div className="glass-records">
                  {customers.map(customer => (
                    <div className="glass-record" key={customer.id}><span className="record-icon"><Users size={15} /></span><strong>{customer.name}</strong><span>{customer.email}</span><span>{customer.phone || 'No phone'}</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><Users size={24} /><strong>No customers found</strong><span>Registered customer accounts will appear here.</span></div>
            ) : activeView === 'Inventory' ? (
              inventory.length ? (
                <div className="glass-records">
                  {inventory.map(item => (
                    <div className="glass-record" key={item.id}><span className="record-icon"><Package size={15} /></span><strong>{item.name}</strong><span>{item.sku || 'No SKU'}</span><span className={item.stock <= item.minimum_stock ? 'status status-cancelled' : 'status status-completed'}>{item.stock} in stock</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><Package size={24} /><strong>No inventory found</strong><span>Active and archived parts are managed in the inventory database.</span></div>
            ) : activeView === 'Technicians' ? (
              technicians.length ? (
                <div className="glass-records">
                  {technicians.map(technician => (
                    <div className="glass-record" key={technician.id}><span className="record-icon"><ClipboardCheck size={15} /></span><strong>{technician.full_name || 'Unnamed technician'}</strong><span>{technician.phone || technician.email || 'No contact details'}</span><span className={technician.active ? 'status status-completed' : 'status status-cancelled'}>{technician.active ? 'Active' : 'Inactive'}</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><ClipboardCheck size={24} /><strong>No technicians found</strong><span>Technician profiles will appear here when assigned.</span></div>
            ) : activeView === 'Products' ? (
              products.length ? (
                <div className="glass-records">
                  {products.map(product => (
                    <div className="glass-record" key={product.id}><span className="record-icon"><Package size={15} /></span><strong>{product.name}</strong><span>{product.sku || 'No SKU'}</span><strong>PKR {Number(product.price || 0).toLocaleString('en-PK')}</strong><span className={product.active ? 'status status-completed' : 'status status-cancelled'}>{product.active ? 'Active' : 'Inactive'}</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><Package size={24} /><strong>No products found</strong><span>Create approved catalog records through the admin API or import workflow.</span></div>
            ) : activeView === 'Categories' ? (
              categories.length ? (
                <div className="glass-records">
                  {categories.map(category => (
                    <div className="glass-record" key={category.id}><span className="record-icon"><Box size={15} /></span><strong>{category.name}</strong><span className={category.active ? 'status status-completed' : 'status status-cancelled'}>{category.active ? 'Active' : 'Inactive'}</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><Box size={24} /><strong>No categories found</strong><span>Create approved categories before importing products.</span></div>
            ) : activeView === 'Services' ? (
              services.length ? (
                <div className="glass-records">
                  {services.map(service => (
                    <div className="glass-record" key={service.id}><span className="record-icon"><Wrench size={15} /></span><strong>{service.name}</strong><strong>{service.price === null || service.price === undefined ? 'Price on request' : `PKR ${Number(service.price).toLocaleString('en-PK')}`}</strong><span className={service.active ? 'status status-completed' : 'status status-cancelled'}>{service.active ? 'Active' : 'Inactive'}</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><Wrench size={24} /><strong>No services found</strong><span>Approved services will appear here.</span></div>
            ) : activeView === 'Quotations' ? (
              quotations.length ? (
                <div className="glass-records">
                  {quotations.map(quotation => (
                    <div className="glass-record" key={quotation.id}><span className="record-icon"><ClipboardCheck size={15} /></span><strong>{quotation.reference}</strong><span>{quotation.name || 'Customer'}</span><span className={`status status-${quotation.status?.replaceAll('_', '-') || 'pending'}`}>{quotation.status || 'draft'}</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><ClipboardCheck size={24} /><strong>No quotations found</strong><span>Quotation records will appear here when created.</span></div>
            ) : activeView === 'Users' ? (
              users.length ? (
                <div className="glass-records">
                  {users.map(user => (
                    <div className="glass-record" key={user.id}><span className="record-icon"><Users size={15} /></span><strong>{user.name}</strong><span>{user.email}</span><span>{user.role_name || 'No role'}</span><span className={user.active ? 'status status-completed' : 'status status-cancelled'}>{user.active ? 'Active' : 'Inactive'}</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><Users size={24} /><strong>No users found</strong><span>User accounts will appear here.</span></div>
            ) : activeView === 'Settings' ? (
              settings.length ? (
                <div className="glass-records">
                  {settings.map(setting => (
                    <div className="glass-record" key={setting.key}><span className="record-icon"><Gauge size={15} /></span><strong>{setting.key}</strong><span>{setting.value || 'Not set'}</span></div>
                  ))}
                </div>
              ) : <div className="glass-empty"><Gauge size={24} /><strong>Business settings unavailable</strong><span>No editable settings are configured.</span></div>
            ) : <div className="glass-empty"><Box size={24} /><strong>{activeView}</strong><span>Select a connected workspace view.</span></div>) : filteredBookings.length ? (
            <div className="glass-records">
              {filteredBookings.slice(0, 7).map(row => (
                <div className="glass-record" key={row.id}><span className="record-icon"><Wrench size={15} /></span><strong>{row.reference}</strong><span>{row.scooter_model}</span><span className={`status status-${row.status.replaceAll('_', '-')}`}>{row.status.replaceAll('_', ' ')}</span></div>
              ))}
            </div>
          ) : (
            <div className="glass-empty"><Box size={24} /><strong>{bookings.length ? 'No matching bookings' : 'No bookings to display'}</strong><span>{loading ? '' : 'Try a different date range, status or search term.'}</span></div>
          )}
        </article>
      </section>
    </main>
  )
}

/* ============================================================
   APP + SHELL
   ============================================================ */
function App() {
  return <BrowserRouter><AppShell /></BrowserRouter>
}

function AdminDashboardRoute() {
  return localStorage.getItem('evee_token')
    ? <DashboardPage />
    : <Navigate to="/login" replace />
}

function NotFoundPage() {
  return (
    <main className="not-found-page" aria-labelledby="not-found-title">
      <div className="not-found-content">
        <span className="eyebrow">ERROR / 404</span>
        <h1 id="not-found-title">Looks like this ride took a wrong turn.</h1>
        <p>That page isn't here. Head back to EVEE and find the service or product you need.</p>
        <Link className="not-found-home-link" to="/">Back to homepage <ArrowRight size={16} /></Link>
      </div>
    </main>
  )
}

function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const isDashboard = location.pathname === '/dashboard' || location.pathname.startsWith('/dashboard/')

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' })
      return
    }

    const targetId = decodeURIComponent(location.hash.slice(1))
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
    })

    return () => window.cancelAnimationFrame(frame)
  }, [location.hash, location.pathname])

  useEffect(() => {
    const handleSessionExpired = () => {
      if (location.pathname !== '/login') navigate('/login', { replace: true })
    }
    window.addEventListener('evee:session-expired', handleSessionExpired)
    return () => window.removeEventListener('evee:session-expired', handleSessionExpired)
  }, [location.pathname, navigate])

  return (
    <div className={isDashboard ? 'site-shell dashboard-shell' : location.pathname === '/' ? 'site-shell home-shell' : 'site-shell'}>
      {!isDashboard && <Header key={location.pathname} />}
      {!isDashboard && <EveeSideNav />}
      {!isDashboard && apiConfigurationError && <div className="api-config-alert" role="alert">{apiConfigurationError}</div>}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/parts" element={<PartsPage />} />
        <Route path="/vehicles" element={<VehicleCatalogPage />} />
        <Route path="/vehicles/:id" element={<ProductDetailPage />} />
        <Route path="/compare" element={<CompareProductsPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/account" element={<CustomerAccountPage />} />
        <Route path="/technician" element={<TechnicianPortalPage />} />
        <Route path="/track-order/:reference" element={<OrderTrackingPage />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="/track" element={<TrackPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<AdminDashboardRoute />} />
        <Route path="/dashboard/:section" element={<AdminDashboardRoute />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {!isDashboard && (
        <footer className="site-footer">
          <div className="footer-main">
            <div className="footer-brand-block">
              <Link className="brand footer-brand" to="/" aria-label="EVEE home">
                <span className="brand-mark">E</span>
                <span><strong>EVEE</strong><small>SERVICE CENTER</small></span>
              </Link>
              <p>Electric mobility and workshop care, connected through one EVEE experience.</p>
            </div>
            <div className="footer-link-group">
              <h2>Explore</h2>
              <Link to="/vehicles">Products</Link>
              <Link to="/compare">Compare models</Link>
              <Link to="/parts">Parts</Link>
              <Link to="/#savings">Cost calculator</Link>
            </div>
            <div className="footer-link-group">
              <h2>Support</h2>
              <Link to="/services">Services</Link>
              <Link to="/booking">Book a service</Link>
              <Link to="/track">Track a service</Link>
              <Link to="/contact">About & contact</Link>
              <Link to="/account">Customer account</Link>
              <Link to="/cart">Shopping cart</Link>
            </div>
            <div className="footer-contact">
              <h2>EVEE Service Center</h2>
              <p>Shop No. 1, Plot R-767, Block 14, Water Pump, Main Auto Parts Market, F.B. Area, Karachi, Pakistan.</p>
              <a href="tel:+923194209660">0319-4209660</a>
              <a href="https://maps.google.com/?q=Water+Pump+Main+Auto+Parts+Market+Karachi" target="_blank" rel="noreferrer">Get directions</a>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {copyrightYear} EVEE Service Center</span>
            <span>Ride smart. Ride EVEE.</span>
          </div>
        </footer>
      )}
    </div>
  )
}

export default App
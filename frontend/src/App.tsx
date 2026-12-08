import { useEffect, useRef, useState } from 'react'
import type { FormEvent, PointerEvent as ReactPointerEvent } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import {
  BatteryCharging, CalendarCheck, ChevronRight, CircleGauge, Menu, Phone,
  ShieldCheck, Wrench, X, Zap, LayoutDashboard, CalendarDays, Users,
  Package, ClipboardCheck, Search, Download,
  ArrowRight, Box, CircleDollarSign, ArrowDown,
  Disc3, Lightbulb, Gauge, Battery, MapPin, Bike, Cog
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import axios from 'axios'
import DepotOrderButton from './components/ui/depot-order-button'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL
    || import.meta.env.VITE_API_URL
    || (import.meta.env.DEV ? 'http://127.0.0.1:8000/api/v1' : undefined),
})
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

const tunnelCards = [
  { title: 'Scooter service', label: 'EV CARE', icon: BatteryCharging },
  { title: 'Bike maintenance', label: 'BIKE CARE', icon: Bike },
  { title: 'Battery inspection', label: 'POWER SYSTEM', icon: BatteryCharging },
  { title: 'Electrical diagnostics', label: 'ELECTRICAL', icon: Zap },
  { title: 'Genuine parts', label: 'PARTS SUPPORT', icon: Package },
  { title: 'Brake inspection', label: 'SAFETY CHECK', icon: Disc3 },
  { title: 'Motor inspection', label: 'POWERTRAIN', icon: Cog },
  { title: 'Expert technicians', label: 'WORKSHOP CARE', icon: Cog },
  { title: 'Complete inspection', label: 'RIDE CHECK', icon: Bike },
  { title: 'Tyre replacement', label: 'RIDE CHECK', icon: CircleGauge },
]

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
  sku?: string | null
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

type PaginatedRecords<T> = {
  data: T[]
  total: number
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

function useServiceCatalog() {
  const [services, setServices] = useState<ServiceRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get<{ data: ServiceRecord[] }>('/services')
      .then(({ data }) => { if (active) setServices(data.data) })
      .catch(() => { if (active) setError('Unable to load services. Please try again shortly.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return { services, loading, error }
}

type HeroStage = { width: number; height: number }
type TunnelCard = { title: string; label: string; icon: LucideIcon }

/* ============================================================
   TUNNEL SERVICE CARD
   ============================================================ */
function TunnelServiceCard({ card, index, count, progress, pointer, stage, reducedMotion }: {
  card: TunnelCard
  index: number
  count: number
  progress: MotionValue<number>
  pointer: { x: MotionValue<number>; y: MotionValue<number> }
  stage: HeroStage
  reducedMotion: boolean
}) {
  const angle = index * 137.5 * (Math.PI / 180)
  const radiusX = stage.width * (stage.width < 700 ? 0.31 : 0.32)
  const radiusY = stage.height * (stage.width < 700 ? 0.31 : 0.29)
  const baseX = Math.cos(angle) * radiusX
  const baseY = Math.sin(angle) * radiusY
  const x = useTransform(pointer.x, [-1, 1], [baseX - 18, baseX + 18])
  const y = useTransform(pointer.y, [-1, 1], [baseY - 14, baseY + 14])
  const z = useTransform(progress, [0, 0.78, 1], reducedMotion ? [-80, -80, -80] : [-820 + index * 24, 80 + index * 16, 460])
  const scale = useTransform(progress, [0, 0.78, 1], reducedMotion ? [0.84, 0.84, 0.84] : [0.45, 0.9, 1.55])
  const opacity = useTransform(progress, [0, 0.18, 0.78, 1], reducedMotion ? [0.78, 0.78, 0.78, 0.78] : [0.42, 0.82, 0.88, 0])
  const rotateZ = (index % 2 === 0 ? 1 : -1) * (3 + (index % 4) * 2)
  const Icon = card.icon

  return (
    <motion.article
      className="tunnel-service-card"
      aria-hidden="true"
      style={{ x, y, z, scale, opacity, rotateZ, zIndex: count - index }}
    >
      <div className={`tunnel-card-art tone-${index % 4}`}>
        <span className="tunnel-card-orbit" />
        <Icon size={34} strokeWidth={1.5} />
        <span className="tunnel-card-spark" />
      </div>
      <span className="tunnel-card-label">{card.label}</span>
      <strong>{card.title}</strong>
      <span className="tunnel-card-index">EVEE · {String(index + 1).padStart(2, '0')}</span>
    </motion.article>
  )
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
        <Link className={navLinkClass('/vehicles')} to="/vehicles" onClick={() => setMenuOpen(false)}>Electric vehicles</Link>
        <Link className={navLinkClass('/compare')} to="/compare" onClick={() => setMenuOpen(false)}>Compare</Link>
        <Link className={navLinkClass('/parts')} to="/parts" onClick={() => setMenuOpen(false)}>Parts</Link>
        <Link className={navLinkClass('/services')} to="/services" onClick={() => setMenuOpen(false)}>Services</Link>
        <Link className={navLinkClass('/contact')} to="/contact" onClick={() => setMenuOpen(false)}>About & contact</Link>
      </nav>
      <div className="nav-actions">
        <a className="phone-link" href="tel:+923194209660"><Phone size={17} /></a>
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
          <div className="vehicle-panel-art" aria-hidden="true">
            {active === 'scooter' ? (
              <div className="vehicle-art-scooter">
                <div className="va-wheel va-wheel-rear" />
                <div className="va-wheel va-wheel-front" />
                <div className="va-deck" />
                <div className="va-stem" />
                <div className="va-handle" />
                <div className="va-glow" />
              </div>
            ) : (
              <div className="vehicle-art-bike">
                <div className="vb-wheel vb-wheel-rear" />
                <div className="vb-wheel vb-wheel-front" />
                <div className="vb-tank" />
                <div className="vb-frame" />
                <div className="vb-seat" />
                <div className="vb-handle" />
                <div className="vb-exhaust" />
                <div className="vb-glow" />
              </div>
            )}
            <span className="vehicle-art-label">{active === 'scooter' ? 'EVEE ELECTRIC SCOOTER' : 'MOTORCYCLE SERVICE REQUEST'}</span>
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
   HOME PAGE
   ============================================================ */
function Home() {
  const reduceMotion = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const heroRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<HeroStage>({ width: 1440, height: 900 })
  const { scrollYProgress: heroScroll } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const smoothHeroScroll = useSpring(heroScroll, { stiffness: 80, damping: 30, restDelta: 0.0001 })
  const rawPointerX = useMotionValue(0)
  const rawPointerY = useMotionValue(0)
  const pointer = {
    x: useSpring(rawPointerX, { stiffness: 60, damping: 25, mass: 0.5 }),
    y: useSpring(rawPointerY, { stiffness: 60, damping: 25, mass: 0.5 }),
  }
  const titleScale = useTransform(smoothHeroScroll, [0, 0.7, 1], [1, 1.05, 1.16])
  const titleOpacity = useTransform(smoothHeroScroll, [0, 0.1, 0.76, 1], [1, 1, 0.82, 0.12])
  const promptOpacity = useTransform(smoothHeroScroll, [0, 0.2], [1, 0])
  const [activeComponent, setActiveComponent] = useState('Battery')
  const [lineup, setLineup] = useState<ProductRecord[]>([])

  useEffect(() => {
    const element = stageRef.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setStage({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let active = true
    api.get<{ data: { data: ProductRecord[] } }>('/products', { params: { per_page: 6 } })
      .then(({ data }) => { if (active) setLineup(data.data.data) })
      .catch(() => { if (active) setLineup([]) })
    return () => { active = false }
  }, [])

  const componentInfo: Record<string, { icon: typeof Battery; description: string }> = {
    Battery: { icon: Battery, description: 'Battery condition and charging concerns are checked during a scooter service inspection.' },
    Motor: { icon: Gauge, description: 'Scooter motors and bike engines are assessed by a technician as part of diagnostics.' },
    Brakes: { icon: Disc3, description: 'Braking components across scooters and bikes are checked for wear and safe operation.' },
    Lighting: { icon: Lightbulb, description: 'Lighting and electrical concerns on both vehicle types can be inspected at the workshop.' },
  }
  const ActiveComponentIcon = componentInfo[activeComponent].icon
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reduceMotion) return
    const bounds = event.currentTarget.getBoundingClientRect()
    rawPointerX.set(((event.clientX - bounds.left) / bounds.width - 0.5) * 2)
    rawPointerY.set(((event.clientY - bounds.top) / bounds.height - 0.5) * 2)
  }
  const resetPointer = () => { rawPointerX.set(0); rawPointerY.set(0) }

  return (
    <main className="cinematic-home">
      <motion.div className="scroll-progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" />

      <section ref={heroRef} className="cinematic-hero tunnel-hero" aria-labelledby="hero-title">
        <div className="tunnel-stage" ref={stageRef} onPointerMove={handlePointerMove} onPointerLeave={resetPointer}>
          <div className="tunnel-grid" aria-hidden="true" />
          <div className="tunnel-ring tunnel-ring-outer" aria-hidden="true" />
          <div className="tunnel-ring tunnel-ring-inner" aria-hidden="true" />
          <div className="tunnel-card-plane" aria-hidden="true">
            {tunnelCards.map((card, index) => (
              <TunnelServiceCard key={card.title} card={card} index={index} count={tunnelCards.length} progress={smoothHeroScroll} pointer={pointer} stage={stage} reducedMotion={Boolean(reduceMotion)} />
            ))}
          </div>
          <motion.div className="tunnel-copy" style={reduceMotion ? undefined : { scale: titleScale, opacity: titleOpacity }}>
            <span className="eyebrow">EVEE ELECTRIC MOBILITY <i /></span>
            <h1 id="hero-title">THE NEXT MOVE<br /><em>IS ELECTRIC.</em></h1>
            <p>Discover a smarter way to move. Explore electric mobility designed for modern life.</p>
            <div className="hero-actions">
              <Link className="button hero-primary" to="/vehicles">Explore vehicles <ArrowRight size={17} /></Link>
              <a className="hero-secondary" href="#lineup-title">Discover EVEE <ArrowDown size={16} /></a>
            </div>
            <div className="hero-location"><MapPin size={14} /> F.B. Area, Karachi <span /> Ride smart. Ride EVEE.</div>
          </motion.div>
          <motion.div className="tunnel-scroll-prompt" style={reduceMotion ? undefined : { opacity: promptOpacity }} aria-hidden="true">
            <span>SCROLL TO EXPLORE</span><ArrowDown size={16} />
          </motion.div>
          <span className="tunnel-coordinate" aria-hidden="true">EVEE / SCOOTER + BIKE STUDIO / KARACHI</span>
        </div>
      </section>

      <section className="lineup-section" aria-labelledby="lineup-title">
        <div className="lineup-heading">
          <div>
            <span className="eyebrow">THE EVEE LINEUP / CURRENT CATALOG</span>
            <h2 id="lineup-title">Built for the<br /><em>next move.</em></h2>
          </div>
          <Link className="text-link" to="/vehicles">View all vehicles <ArrowRight size={16} /></Link>
        </div>
        {lineup.length > 0 ? (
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
                <div className="lineup-card-art" aria-hidden="true">
                  <span className="lineup-card-number">{String(index + 1).padStart(2, '0')}</span>
                  <div className="lineup-scooter">
                    <span className="lineup-wheel lineup-wheel-a" />
                    <span className="lineup-wheel lineup-wheel-b" />
                    <span className="lineup-deck" />
                    <span className="lineup-stem" />
                    <span className="lineup-handle" />
                  </div>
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

      <section className="machine-section" id="experience">
        <div className="machine-copy"><span className="eyebrow">THE MACHINE / 01</span><h2>Precision in<br />every detail.</h2><p>Thoughtful inspection and careful service for your electric scooter or petrol bike — keeping every ride ready for the road.</p><Link to="/services" className="text-link">Explore service care <ArrowRight size={16} /></Link></div>
        <div className="machine-art" aria-hidden="true"><div className="machine-light" /><div className="machine-wheel machine-wheel-a" /><div className="machine-wheel machine-wheel-b" /><div className="machine-frame" /><div className="machine-fork" /><div className="machine-handle" /><span>EV / SCOOTER + BIKE STUDIO</span></div>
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
  return <section className="page-heading"><span>{eyebrow}</span><h1>{title}</h1><p>{copy}</p></section>
}

/* ============================================================
   SERVICES PAGE
   ============================================================ */
function ServicesPage() {
  const { services, loading, error } = useServiceCatalog()

  return (
    <>
      <PageHeading eyebrow="OUR SERVICES" title="Care for every part of your ride" copy="Explore the services currently offered by the EVEE workshop. Findings and recommendations are confirmed after inspection." />
      <section className="section">
        {loading && <p className="catalog-message" role="status">Loading available services…</p>}
        {error && <p className="form-error catalog-message" role="alert">{error}</p>}
        {!loading && !error && services.length === 0 && <p className="catalog-message">No services are available right now. Please contact the service center.</p>}
        {!loading && !error && services.length > 0 && <div className="service-grid">
          {services.map(({ id, slug, name, description }) => {
            const Icon = serviceIcons[slug] ?? Wrench
            return <article className="service-card" key={id}>
              <div className="icon-box"><Icon /></div>
              <h3>{name}</h3>
              <p>{description}</p>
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
  const [availableSlots, setAvailableSlots] = useState<string[]>(['09:00','10:30','12:00','14:00','16:00'])
  const [minimumBookingDate] = useState(() => {
    const now = new Date()
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  })
  const [step, setStep] = useState(1)
  const [error, setError] = useState('')
  const [reference, setReference] = useState('')
  const [form, setForm] = useState({ customer_name: '', phone: '', email: '', address: '', scooter_model: '', registration_number: '', problem_description: '', service_id: '', preferred_date: '', preferred_time: '09:00' })
  useEffect(() => {
    if (!form.preferred_date) return
    api.get('/bookings/availability', { params: { date: form.preferred_date } })
      .then(({ data }) => {
        const slots = data.data.available_slots as string[]
        setAvailableSlots(slots)
        setForm(current => ({ ...current, preferred_time: slots.includes(current.preferred_time) ? current.preferred_time : (slots[0] || '') }))
      })
      .catch(() => setAvailableSlots([]))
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
    if (!form.preferred_date || !form.service_id) {
      setError('Choose a preferred date and service before confirming.')
      return
    }
    try {
      const { data } = await api.post('/bookings', form)
      setReference(data.data.reference)
    } catch (e: any) {
      setError(e.response?.data?.message || 'Unable to submit booking.')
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
        {step === 3 && <div className="form-grid"><label>Preferred date<input required type="date" min={minimumBookingDate} value={form.preferred_date} onChange={e => update('preferred_date', e.target.value)} /></label><label>Appointment slot<select value={form.preferred_time} onChange={e => update('preferred_time', e.target.value)} disabled={availableSlots.length === 0}>{availableSlots.map(slot => <option key={slot}>{slot}</option>)}</select></label><label>Service category<select required value={form.service_id} onChange={e => update('service_id', e.target.value)} disabled={catalog.loading || Boolean(catalog.error) || catalog.services.length === 0}><option value="" disabled>{catalog.loading ? 'Loading services…' : 'Choose a service'}</option>{catalog.services.map(service => <option value={service.id} key={service.id}>{service.name}</option>)}</select></label>{catalog.error && <p className="form-error full" role="alert">{catalog.error}</p>}{!catalog.loading && !catalog.error && catalog.services.length === 0 && <p className="form-error full">No services are available for booking right now.</p>}</div>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">{step > 1 && <button type="button" className="button button-outline" onClick={() => { setError(''); setStep(current => current - 1) }}>Back</button>} {step < 3 ? <button type="button" className="button" onClick={continueBooking}>Continue</button> : <DepotOrderButton label="Confirm booking" doneLabel="Booking confirmed" doneMessage="Your EVEE booking request is being submitted." disabled={catalog.loading || Boolean(catalog.error) || catalog.services.length === 0} onAction={() => (document.getElementById('evee-booking-form') as HTMLFormElement | null)?.requestSubmit()} />}</div>
      </form>
    </>
  )
}

/* ============================================================
   TRACK PAGE
   ============================================================ */
function TrackPage() {
  const [form, setForm] = useState({ booking_id: '', phone: '' })
  const [booking, setBooking] = useState<any>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBooking(null)
    setLoading(true)
    try {
      const { data } = await api.post('/service-tracking', form)
      setBooking(data.data)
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
  const [product, setProduct] = useState<any>(null)
  const [error, setError] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [cartMessage, setCartMessage] = useState('')

  useEffect(() => {
    if (!id) return
    api.get<{ data: any }>(`/products/${id}`)
      .then(({ data }) => setProduct(data.data))
      .catch(() => setError('This product could not be found.'))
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
        <div className="product-detail-art" aria-label="Generic electric scooter illustration">
          <span className="product-art-note">ILLUSTRATION</span>
          <div className="lineup-scooter"><span className="lineup-wheel lineup-wheel-a" /><span className="lineup-wheel lineup-wheel-b" /><span className="lineup-deck" /><span className="lineup-stem" /><span className="lineup-handle" /></div>
        </div>
      </div>
      <div className="product-detail-info">
        {product.sku && <span className="product-detail-sku">SKU {product.sku}</span>}
        <h2>{Number(product.price) > 0 ? `PKR ${Number(product.price).toLocaleString('en-PK')}` : 'Ask for price'}</h2>
        <p className={product.stock > 0 ? 'product-availability available' : 'product-availability'}>{product.stock > 0 ? `${product.stock} in stock` : 'Check availability'}</p>
        <p>{product.description || 'No additional description is available.'}</p>
        {product.specifications && <div className="product-specifications"><span>Available specifications</span><pre>{typeof product.specifications === 'string' ? product.specifications : JSON.stringify(product.specifications, null, 2)}</pre></div>}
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
    api.get<{ data: { data: ProductRecord[] } }>('/products', { params: { per_page: 50 } })
      .then(({ data }) => {
        setProducts(data.data.data)
        if (data.data.data[0]) setLeftId(String(data.data.data[0].id))
        if (data.data.data[1]) setRightId(String(data.data.data[1].id))
      })
      .catch(() => setError('Unable to load vehicle options.'))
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
  const [catalog, setCatalog] = useState<{ data: ProductRecord[]; current_page: number; last_page: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get<{ data: { data: ProductRecord[]; current_page: number; last_page: number } }>('/products', {
      params: { per_page: 12 },
    })
      .then(({ data }) => { if (active) setCatalog(data.data) })
      .catch(() => { if (active) setError('Unable to load the vehicle catalog.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return <>
    <PageHeading eyebrow="EVEE ELECTRIC MOBILITY" title="Discover the EVEE lineup" copy="Browse published vehicles and product information from the EVEE catalog." />
    <section className="catalog-section section">
      {loading && <p className="catalog-message">Loading vehicles…</p>}
      {error && <p className="form-error catalog-message" role="alert">{error}</p>}
      {!loading && !error && catalog?.data.length === 0 && <div className="empty-state catalog-empty"><Bike /><h2>No vehicles published</h2><p>Published EVEE vehicles will appear here automatically.</p></div>}
      {!loading && !error && catalog && catalog.data.length > 0 && <div className="lineup-grid vehicle-catalog-grid">
        {catalog.data.map((product, index) => <article className="lineup-card" key={product.id}>
          <div className="lineup-card-art">
            <span className="lineup-card-number">{String(index + 1).padStart(2, '0')}</span>
            <div className="lineup-scooter"><span className="lineup-wheel lineup-wheel-a" /><span className="lineup-wheel lineup-wheel-b" /><span className="lineup-deck" /><span className="lineup-stem" /><span className="lineup-handle" /></div>
          </div>
          <div className="lineup-card-info">
            <span>{product.sku ? `SKU ${product.sku}` : 'EVEE VEHICLE'}</span>
            <h3>{product.name}</h3>
            <p>{product.description || 'View this vehicle for availability and details.'}</p>
            <div className="lineup-card-footer"><strong>{Number(product.price) > 0 ? `PKR ${Number(product.price).toLocaleString('en-PK')}` : 'Ask for price'}</strong><Link to={`/vehicles/${product.id}`} aria-label={`View ${product.name}`}><ArrowRight size={17} /></Link></div>
          </div>
        </article>)}
      </div>}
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

  useEffect(() => {
    let active = true
    api.get<{ data: { data: ProductRecord[]; current_page: number; last_page: number } }>('/products', {
      params: { search: submittedQuery || undefined, page, per_page: 12 },
    })
      .then(({ data }) => { if (active) setCatalog(data.data) })
      .catch(() => { if (active) setError('Unable to load the parts catalogue. Please try again shortly.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [submittedQuery, page])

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
        {error && <p className="form-error catalog-message" role="alert">{error}</p>}
        {!loading && !error && catalog?.data.length === 0 && <div className="empty-state catalog-empty"><Wrench /><h2>No parts found</h2><p>Try a different search or contact the service center for help.</p></div>}
        {!loading && !error && catalog && catalog.data.length > 0 && <>
          <div className="product-grid">
            {catalog.data.map(product => (
              <article className="product-card" key={product.id}>
                <div className="product-art" aria-hidden="true"><Wrench size={30} strokeWidth={1.4} /></div>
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
  const [cart, setCart] = useState<any>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const sessionId = localStorage.getItem('evee_cart_session')
  const loadCart = async () => {
    if (!sessionId) { setCart({ items: [], subtotal: '0.00' }); setLoading(false); return }
    try {
      const { data } = await api.get('/cart', { params: { session_id: sessionId } })
      setCart(data.data)
    } catch (e: any) {
      setError(e.response?.data?.message || 'Unable to load cart.')
    } finally { setLoading(false) }
  }
  useEffect(() => { void loadCart() }, [])
  const updateQuantity = async (id: number, quantity: number) => {
    if (!sessionId) return
    await api.put(`/cart/items/${id}`, { session_id: sessionId, quantity })
    await loadCart()
  }
  const removeItem = async (id: number) => {
    if (!sessionId) return
    await api.delete(`/cart/items/${id}`, { data: { session_id: sessionId } })
    await loadCart()
  }
  return <>
    <PageHeading eyebrow="SHOPPING CART" title="Your EVEE cart" copy="Review availability and quantities before secure checkout." />
    <section className="section">
      {loading && <p className="catalog-message">Loading cart…</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {!loading && cart?.items?.length === 0 && <div className="empty-state catalog-empty"><Package /><h2>Your cart is empty</h2><Link className="button" to="/parts">Continue shopping</Link></div>}
      {!loading && cart?.items?.length > 0 && <div className="cart-layout">
        <div className="cart-items">
          {cart.items.map((item: any) => <article className="cart-item" key={item.id}>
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
      const { data } = await api.post('/checkout', {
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
      setSubmitted(data.data)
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
  const [profile, setProfile] = useState<any>(null)
  const [orders, setOrders] = useState<any[]>([])
  const [notifications, setNotifications] = useState<any[]>([])
  const [error, setError] = useState('')
  const [securityMessage, setSecurityMessage] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  useEffect(() => {
    const token = localStorage.getItem('evee_token')
    if (!token) { setError('Please sign in to open your account.'); return }
    const config = { headers: { Authorization: `Bearer ${token}` } }
    Promise.all([
      api.get('/customer/profile', config).then(({ data }) => setProfile(data.data)).catch(() => undefined),
      api.get('/customer/orders', config).then(({ data }) => setOrders(data.data.data ?? [])).catch(() => undefined),
      api.get('/notifications', config).then(({ data }) => setNotifications(data.data.data ?? [])).catch(() => undefined),
    ])
  }, [])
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
      {error && <p className="form-error" role="alert">{error}</p>}
      {profile && <div className="customer-summary"><strong>{profile.user.name}</strong><span>{profile.user.email}</span><span>{profile.user.phone || 'No phone added'}</span></div>}
      {profile && <form className="form-section track-form" onSubmit={updateProfile}><h2>Profile</h2><div className="form-grid"><label>Full name<input name="name" defaultValue={profile.user.name} required /></label><label>Phone<input name="phone" type="tel" defaultValue={profile.user.phone || ''} /></label></div>{profileMessage && <p className="form-success" role="status">{profileMessage}</p>}<button className="button" type="submit">Save profile</button></form>}
      <div className="customer-order-grid">{orders.length ? orders.map(order => <article className="service-card" key={order.id}><span className="eyebrow">{order.reference}</span><h3>PKR {Number(order.total).toLocaleString('en-PK')}</h3><p>Status: {order.status} · Payment: {order.payment_status}</p><Link to={`/track-order/${order.reference}`}>Track order <ChevronRight size={15} /></Link></article>) : <div className="empty-state"><Box /><h2>No orders yet</h2><Link className="text-link" to="/parts">Explore EVEE parts</Link></div>}</div>
      {notifications.length > 0 && <div className="notification-list"><h2>Notifications</h2>{notifications.map((item: any) => <article key={item.id}><strong>{item.type}</strong><p>{item.message}</p></article>)}</div>}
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
  const [jobs, setJobs] = useState<any[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    const token = localStorage.getItem('evee_token')
    if (!token) { setError('Please sign in as a technician.'); return }
    api.get('/technician/jobs', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => setJobs(data.data.data ?? []))
      .catch(() => setError('Assigned jobs are unavailable for this account.'))
  }, [])
  return <><PageHeading eyebrow="TECHNICIAN PORTAL" title="Assigned service jobs" copy="Only appointments assigned to your technician account are displayed." /><section className="section">{error && <p className="form-error" role="alert">{error}</p>}<div className="customer-order-grid">{jobs.map(job => <article className="service-card" key={job.id}><span className="eyebrow">{job.reference}</span><h3>{job.scooter_model}</h3><p>{job.preferred_date} · {job.preferred_time}</p><p>Status: {job.status}</p></article>)}{jobs.length === 0 && !error && <div className="empty-state"><Wrench /><h2>No assigned jobs</h2></div>}</div></section></>
}

function OrderTrackingPage() {
  const { reference = '' } = useParams<{ reference: string }>()
  const [form, setForm] = useState({ phone: '' })
  const [order, setOrder] = useState<any>(null)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      const { data } = await api.post('/orders/track', { reference, phone: form.phone })
      setOrder(data.data)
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
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const navigate = useNavigate()
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    try {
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
      const { data } = await api.post(endpoint, payload)
      localStorage.setItem('evee_token', data.data.token)
      const me = await api.get('/auth/me', { headers: { Authorization: `Bearer ${data.data.token}` } })
      navigate(me.data.data.role_name === 'admin' ? '/dashboard' : me.data.data.role_name === 'technician' ? '/technician' : '/account')
    } catch (e: any) {
      setError(e.response?.data?.message || (mode === 'login' ? 'Login failed.' : 'Registration failed.'))
    }
  }
  return (
    <>
      <PageHeading eyebrow={mode === 'login' ? 'SECURE LOGIN' : 'CREATE ACCOUNT'} title={mode === 'login' ? 'EVEE account access' : 'Register for EVEE'} copy={mode === 'login' ? 'Sign in to view the dashboard and the bookings linked to your account.' : 'Create a customer account to track orders and service bookings.'} />
      <form className="form-section track-form" onSubmit={submit}>
        <div className="form-grid">
          {mode === 'register' && <><label>Full name<input name="name" autoComplete="name" required /></label><label>Phone<input name="phone" type="tel" autoComplete="tel" required /></label></>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
          {mode === 'register' && <label>Confirm password<input name="password_confirmation" type="password" autoComplete="new-password" required /></label>}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button" type="submit">{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button type="button" className="button button-outline" onClick={() => { setError(''); setMode(current => current === 'login' ? 'register' : 'login') }}>{mode === 'login' ? 'Create an account' : 'Back to sign in'}</button>
      </form>
    </>
  )
}

/* ============================================================
   DASHBOARD PAGE
   ============================================================ */
function DashboardPage() {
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
  const [salesReport, setSalesReport] = useState<any>(null)
  const [loading, setLoading] = useState(hasToken)
  const [activeView, setActiveView] = useState('Overview')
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
    const statsRequest = api.get<{ data: DashboardStats }>('/admin/dashboard', config)
      .then(({ data }) => { if (active) setStats(data.data) })
      .catch(() => { if (active) setStatsError('Admin summary metrics are unavailable for this account.') })
    const bookingsRequest = api.get<{ data: BookingPageData }>('/bookings', config)
      .then(({ data }) => { if (active) setRoleData(data.data) })
      .catch(() => { if (active) setError('Unable to load dashboard bookings.') })
    const customersRequest = api.get<{ data: PaginatedRecords<CustomerRecord> }>('/admin/customers', config)
      .then(({ data }) => { if (active) setCustomers(data.data.data) })
      .catch(() => undefined)
    const inventoryRequest = api.get<{ data: PaginatedRecords<InventoryRecord> }>('/admin/inventory', config)
      .then(({ data }) => { if (active) setInventory(data.data.data) })
      .catch(() => undefined)
    const techniciansRequest = api.get<{ data: PaginatedRecords<TechnicianRecord> }>('/admin/technicians', config)
      .then(({ data }) => { if (active) setTechnicians(data.data.data) })
      .catch(() => undefined)
    const salesRequest = api.get<{ data: PaginatedRecords<SaleRecord> }>('/admin/sales', config)
      .then(({ data }) => { if (active) setSales(data.data.data) })
      .catch(() => undefined)
    const purchasesRequest = api.get<{ data: PaginatedRecords<PurchaseRecord> }>('/admin/purchases', config)
      .then(({ data }) => { if (active) setPurchases(data.data.data) })
      .catch(() => undefined)
    const expensesRequest = api.get<{ data: PaginatedRecords<ExpenseRecord> }>('/admin/expenses', config)
      .then(({ data }) => { if (active) setExpenses(data.data.data) })
      .catch(() => undefined)
    const invoicesRequest = api.get<{ data: PaginatedRecords<InvoiceRecord> }>('/admin/invoices', config)
      .then(({ data }) => { if (active) setInvoices(data.data.data) })
      .catch(() => undefined)
    const salesReportRequest = api.get<{ data: any }>('/admin/reports/sales', config)
      .then(({ data }) => { if (active) setSalesReport(data.data) })
      .catch(() => undefined)
    Promise.all([statsRequest, bookingsRequest, customersRequest, inventoryRequest, techniciansRequest, salesRequest, purchasesRequest, expensesRequest, invoicesRequest, salesReportRequest]).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])
  const navItems = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Bookings', icon: CalendarDays },
    { label: 'Sales', icon: CircleDollarSign },
    { label: 'Purchases', icon: Package },
    { label: 'Expenses', icon: Download },
    { label: 'Invoices', icon: ClipboardCheck },
    { label: 'Payments', icon: CircleGauge },
    { label: 'Reports', icon: LayoutDashboard },
    { label: 'Customers', icon: Users },
    { label: 'Inventory', icon: Package },
    { label: 'Technicians', icon: ClipboardCheck },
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
  const exportERP = async (type: 'sales' | 'purchases' | 'expenses' | 'invoices', format: 'csv' | 'pdf' | 'xlsx') => {
    const token = localStorage.getItem('evee_token')
    try {
      const response = await api.get('/admin/reports/export', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        params: { type, format },
        responseType: 'blob',
      })
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `evee-${type}-${new Date().toISOString().slice(0, 10)}.${format}`
      anchor.click()
      URL.revokeObjectURL(url)
    } catch {
      setError('Unable to export the requested report.')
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
            <button key={label} aria-label={label} className={activeView === label ? 'active' : ''} onClick={() => setActiveView(label)}>
              <Icon size={18} /><span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <section className="glass-workspace">
        <header className="glass-topbar">
          <div>
            <span className="glass-kicker">EVEE WORKSPACE</span>
            <h1>{activeView}</h1>
          </div>
          <label className="glass-search"><Search size={16} /><input aria-label="Search bookings" placeholder="Search bookings…" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} /></label>
          <div className="glass-actions">
            <Link to="/" className="glass-avatar" aria-label="Open public website">EV</Link>
          </div>
        </header>

        {(error || statsError || !hasToken) && <div className="glass-alert" role="alert">{error || statsError || 'Please sign in to open the dashboard.'}</div>}

        <div className="glass-toolbar">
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
              if (activeView === 'Sales') void exportERP('sales', exportFormat)
              else if (activeView === 'Purchases') void exportERP('purchases', exportFormat)
              else if (activeView === 'Expenses') void exportERP('expenses', exportFormat)
              else if (activeView === 'Invoices') void exportERP('invoices', exportFormat)
              else exportBookings()
            }}
            disabled={activeView === 'Overview' || activeView === 'Bookings' ? filteredBookings.length === 0 : false}
          >
            <Download size={15} /> Export report
          </button>
        </div>

        <div className="glass-metrics">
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
        </div>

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
            activeView === 'Sales' ? (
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

function AppShell() {
  const location = useLocation()
  const isDashboard = location.pathname === '/dashboard'
  return (
    <div className={isDashboard ? 'site-shell dashboard-shell' : location.pathname === '/' ? 'site-shell home-shell' : 'site-shell'}>
      {!isDashboard && <Header />}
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
        <Route path="/dashboard" element={<DashboardPage />} />
      </Routes>
      {!isDashboard && <footer><div className="brand footer-brand"><span className="brand-mark">E</span><span><strong>EVEE</strong><small>SERVICE CENTER</small></span></div><p>Ride Smart | Ride Evee · Scooters & Bikes</p><p>© {copyrightYear} Evee Service Center</p></footer>}
    </div>
  )
}

export default App
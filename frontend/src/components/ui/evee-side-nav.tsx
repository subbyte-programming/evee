import { Bike, CircleDollarSign, House, Wrench } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

const items = [
  { label: 'Home', to: '/', icon: House },
  { label: 'Products', to: '/vehicles', icon: Bike },
  { label: 'Services', to: '/services', icon: Wrench },
  { label: 'Savings', to: '/#savings', icon: CircleDollarSign },
]

export default function EveeSideNav() {
  const location = useLocation()

  const isActive = (to: string) => {
    if (to === '/#savings') return location.pathname === '/' && location.hash === '#savings'
    if (to === '/') return location.pathname === '/' && location.hash !== '#savings'
    return location.pathname === to || location.pathname.startsWith(`${to}/`)
  }

  return (
    <nav className="evee-quick-nav" aria-label="Quick navigation">
      {items.map(({ label, to, icon: Icon }) => {
        const active = isActive(to)
        return (
          <Link
            key={to}
            className={`evee-quick-nav-link${active ? ' active' : ''}`}
            to={to}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            title={label}
          >
            <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
            <span className="evee-quick-nav-label">{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

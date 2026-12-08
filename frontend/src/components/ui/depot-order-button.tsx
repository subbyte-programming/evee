import { useEffect, useState } from 'react'

export type DepotPhase = 'idle' | 'running' | 'done'

export interface DepotOrderButtonProps {
  label?: string
  doneLabel?: string
  doneMessage?: string
  onAction?: () => void
  className?: string
  disabled?: boolean
}

const STYLES = `
.evee-depot{--brand:#19c900;--brand-deep:#003d20;--cream:#fffef8;--ink:#1f3d24;position:relative;width:100%;max-width:356px;font-family:inherit}
.evee-depot button{position:relative;display:grid;place-items:center;width:100%;height:62px;border:0;border-radius:999px;overflow:hidden;isolation:isolate;color:var(--cream);background:linear-gradient(180deg,#2c3a2f,#17251b);cursor:pointer;font:inherit;font-weight:800;transition:transform .22s cubic-bezier(.22,1,.36,1),box-shadow .22s ease}
.evee-depot button:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 14px 30px rgba(25,201,0,.18)}
.evee-depot button:active:not(:disabled){transform:translateY(0) scale(.988)}
.evee-depot button:disabled{cursor:not-allowed;opacity:.58}
.evee-depot[data-phase=done] button{background:linear-gradient(180deg,#25c987,#14805b)}
.evee-depot-labels{position:relative;z-index:4;display:grid;grid-template-areas:"label";place-items:center}
.evee-depot-label{grid-area:label;display:flex;align-items:center;gap:8px;font-size:14px;white-space:nowrap;transition:.28s ease}
.evee-depot-done{opacity:0;visibility:hidden;transform:translateY(8px)}
.evee-depot[data-phase=done] .evee-depot-go{opacity:0;visibility:hidden;transform:translateY(-8px)}
.evee-depot[data-phase=done] .evee-depot-done{opacity:1;visibility:visible;transform:none}
.evee-depot[data-phase=running] .evee-depot-go{opacity:0;visibility:hidden}
.evee-depot-tick{width:19px;height:19px;stroke:#fff;stroke-width:2.6;fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:28;stroke-dashoffset:28}
.evee-depot[data-phase=done] .evee-depot-tick{animation:evee-tick .42s ease forwards}
.evee-depot-scene{position:absolute;inset:0;z-index:2;opacity:0;pointer-events:none;transition:opacity .18s ease}
.evee-depot[data-phase=running] .evee-depot-scene{opacity:1}
.evee-depot-scene svg{width:100%;height:100%;display:block}
.evee-road{stroke:rgba(255,255,255,.16);stroke-width:1}
.evee-road-dash{stroke:rgba(255,255,255,.12);stroke-width:2;stroke-linecap:round}
.evee-parcel{fill:#c98a4b;stroke:#f2a93b;stroke-width:.8}
.evee-van{transform-origin:50px 45px}
.evee-depot[data-phase=running] .evee-van{animation:evee-drive 3.25s cubic-bezier(.22,.68,.28,1) both}
.evee-depot[data-phase=running] .evee-wheel-left,.evee-depot[data-phase=running] .evee-wheel-right{transform-box:fill-box;transform-origin:center;animation:evee-wheel .75s linear 4}
.evee-depot[data-phase=running] .evee-parcel-group{animation:evee-parcel 2.15s cubic-bezier(.42,0,.72,1) both}
.evee-depot[data-phase=running] .evee-shutter{transform-origin:68px 8px;animation:evee-shutter 3s ease both}
.evee-depot-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes evee-drive{0%{transform:translateX(-145px)}28%{transform:translateX(18px)}58%{transform:translateX(48px)}76%{transform:translateX(48px)}100%{transform:translateX(390px)}}
@keyframes evee-wheel{to{transform:rotate(360deg)}}
@keyframes evee-parcel{0%{transform:translate(0,-42px)}45%{transform:translate(45px,5px)}70%{transform:translate(68px,5px)}100%{transform:translate(68px,5px);opacity:0}}
@keyframes evee-shutter{0%,35%{transform:scaleY(1)}48%,78%{transform:scaleY(.12)}100%{transform:scaleY(1)}}
@keyframes evee-tick{to{stroke-dashoffset:0}}
@media(max-width:420px){.evee-depot button{height:58px}.evee-depot-label{font-size:13px}}
@media(prefers-reduced-motion:reduce){.evee-depot-scene{display:none}.evee-depot button,.evee-depot-label{transition:opacity .15s ease}}
`

export default function DepotOrderButton({
  label = 'Place order',
  doneLabel = 'Order placed',
  doneMessage = 'Your EVEE order has been submitted.',
  onAction,
  className = '',
  disabled = false,
}: DepotOrderButtonProps) {
  const [phase, setPhase] = useState<DepotPhase>('idle')

  useEffect(() => {
    if (phase !== 'running') return
    const timer = window.setTimeout(() => setPhase('done'), 3300)
    return () => window.clearTimeout(timer)
  }, [phase])

  const press = () => {
    if (disabled) return
    if (phase === 'done') {
      setPhase('idle')
      return
    }
    if (phase === 'running') return
    onAction?.()
    setPhase(
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'done'
        : 'running',
    )
  }

  const accessibleName = phase === 'running'
    ? 'Processing your EVEE action'
    : phase === 'done'
      ? `${doneLabel} - press to reset`
      : label

  return (
    <div className={`evee-depot ${className}`} data-phase={phase}>
      <style>{STYLES}</style>
      <button type="button" aria-label={accessibleName} aria-busy={phase === 'running'} aria-disabled={disabled || phase === 'running'} onClick={press} disabled={disabled}>
        <span className="evee-depot-scene" aria-hidden="true">
          <svg viewBox="0 0 332 62" preserveAspectRatio="xMidYMid slice" focusable="false">
            <line className="evee-road" x1="-20" y1="47" x2="352" y2="47" />
            <g className="evee-road-dash">
              {[6,46,86,126,166,206,246,286].map(x => <line key={x} x1={x} y1="53" x2={x + 18} y2="53" />)}
            </g>
            <g className="evee-van" transform="translate(0 4)">
              <path d="M4 34V10Q4 5 9 5H82V12H96L108 22H112Q117 22 117 28V34Z" fill="#f4eee2" />
              <rect x="30" y="8" width="34" height="25" rx="2" fill="#17140f" />
              <rect className="evee-shutter" x="30" y="8" width="34" height="24" rx="1" fill="#cfc6b4" />
              <rect x="82" y="14" width="10" height="9" rx="2" fill="#2a2622" />
              <rect x="94" y="14" width="12" height="7" rx="2" fill="#2a2622" />
              <rect x="0" y="27" width="118" height="4" fill="#f2a93b" />
              <g className="evee-wheel-left" transform="translate(22 36.5)">
                <circle r="7.5" fill="#17140f" /><circle r="4" fill="#f4eee2" /><circle r="1.5" fill="#17140f" />
              </g>
              <g className="evee-wheel-right" transform="translate(99 36.5)">
                <circle r="7.5" fill="#17140f" /><circle r="4" fill="#f4eee2" /><circle r="1.5" fill="#17140f" />
              </g>
              <g className="evee-parcel-group" transform="translate(45 -8)">
                <rect className="evee-parcel" x="-7.5" y="-7.5" width="15" height="15" rx="1.4" />
                <path d="M0-7V7M-7-1H7" stroke="#f2a93b" strokeWidth="1" />
              </g>
            </g>
          </svg>
        </span>
        <span className="evee-depot-labels">
          <span className="evee-depot-label evee-depot-go">{label}</span>
          <span className="evee-depot-label evee-depot-done">
            <svg className="evee-depot-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.6 12.7L9.6 17.6L19.4 7.2" /></svg>
            {doneLabel}
          </span>
        </span>
      </button>
      <p className="evee-depot-sr" role="status" aria-live="polite">{phase === 'done' ? doneMessage : phase === 'running' ? 'Processing your EVEE action' : ''}</p>
    </div>
  )
}

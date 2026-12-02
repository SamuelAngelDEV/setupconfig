// Generic car outline (top view + side view) with dimension callouts.
// Hand-drawn simple shapes: no brand, no real car design.

import type { CarSpec } from '../types'

const v = (n: number | null) => (n === null ? '—' : `${n} in`)

function Dim({ x1, y1, x2, y2, label, vertical = false }: { x1: number; y1: number; x2: number; y2: number; label: string; vertical?: boolean }) {
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  return (
    <g className="text-muted" stroke="currentColor" fill="currentColor">
      <line x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="1.2" markerStart="url(#arr)" markerEnd="url(#arr)" />
      <text
        x={vertical ? mx - 6 : mx} y={vertical ? my : my - 6}
        textAnchor={vertical ? 'end' : 'middle'} dominantBaseline={vertical ? 'middle' : 'auto'}
        stroke="none" fontSize="12" className="num" fill="var(--color-ink)"
      >
        {label}
      </text>
    </g>
  )
}

export function CarDiagram({ car }: { car: CarSpec }) {
  return (
    <figure aria-label="Car dimensions diagram" className="m-0">
      <svg viewBox="0 0 340 330" className="w-full" role="img">
        <title>{`Top and side outline. Length ${v(car.lengthIn)}, width ${v(car.widthIn)}, height ${v(car.heightIn)}, wheelbase ${v(car.wheelbaseIn)}, front track ${v(car.frontTrackIn)}, rear track ${v(car.rearTrackIn)}.`}</title>
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="currentColor" />
          </marker>
        </defs>

        {/* ---- Top view: front of the car points left ---- */}
        <text x="10" y="16" fontSize="11" fill="var(--color-muted)">TOP VIEW · front ←</text>
        <g stroke="var(--color-ink)" strokeWidth="2" fill="var(--color-surface-2)">
          <rect x="60" y="45" width="220" height="96" rx="30" />
          <rect x="120" y="60" width="90" height="66" rx="14" fill="var(--color-surface)" />
        </g>
        {/* wheels */}
        <g fill="var(--color-line)" stroke="var(--color-muted)" strokeWidth="1">
          <rect x="88" y="36" width="34" height="14" rx="4" /><rect x="88" y="136" width="34" height="14" rx="4" />
          <rect x="218" y="36" width="34" height="14" rx="4" /><rect x="218" y="136" width="34" height="14" rx="4" />
        </g>
        <Dim x1={60} y1={166} x2={280} y2={166} label={`Length ${v(car.lengthIn)}`} />
        <Dim x1={300} y1={45} x2={300} y2={141} label="" vertical />
        <text x="306" y="96" fontSize="12" fill="var(--color-ink)" className="num">W</text>
        <text x="306" y="110" fontSize="10" fill="var(--color-muted)" className="num">{car.widthIn ?? '—'}</text>
        <Dim x1={40} y1={43} x2={40} y2={143} label="" vertical />
        <text x="8" y="86" fontSize="10" fill="var(--color-muted)">F trk</text>
        <text x="8" y="100" fontSize="10" fill="var(--color-ink)" className="num">{car.frontTrackIn ?? '—'}</text>
        <text x="236" y="30" fontSize="10" fill="var(--color-muted)" className="num">R trk {car.rearTrackIn ?? '—'}</text>

        {/* ---- Side view ---- */}
        <text x="10" y="200" fontSize="11" fill="var(--color-muted)">SIDE VIEW</text>
        <g stroke="var(--color-ink)" strokeWidth="2" fill="var(--color-surface-2)">
          <path d="M60 280 L60 258 Q62 246 80 242 L130 236 L160 214 Q172 208 190 208 L232 210 Q250 212 262 232 L276 240 Q282 246 280 258 L280 280 Z" />
        </g>
        <g fill="var(--color-bg)" stroke="var(--color-muted)" strokeWidth="2">
          <circle cx="105" cy="282" r="17" /><circle cx="235" cy="282" r="17" />
        </g>
        <Dim x1={105} y1={314} x2={235} y2={314} label={`Wheelbase ${v(car.wheelbaseIn)}`} />
        <Dim x1={300} y1={208} x2={300} y2={299} label="" vertical />
        <text x="306" y="250" fontSize="12" fill="var(--color-ink)">H</text>
        <text x="306" y="264" fontSize="10" fill="var(--color-muted)" className="num">{car.heightIn ?? '—'}</text>
      </svg>
      <figcaption className="sr-only">Generic outline, not to scale.</figcaption>
    </figure>
  )
}

export function WeightBar({ frontPct }: { frontPct: number | null }) {
  if (frontPct === null) {
    return <div className="rounded-lg border border-dashed border-line p-3 text-center text-sm text-muted">Weight distribution —</div>
  }
  const rear = Math.round((100 - frontPct) * 10) / 10
  return (
    <div>
      <div className="flex h-9 overflow-hidden rounded-lg text-sm font-bold" role="img" aria-label={`Weight distribution ${frontPct}% front, ${rear}% rear`}>
        <div className="flex items-center bg-accent pl-2 text-accent-ink" style={{ width: `${frontPct}%` }}>F {frontPct}%</div>
        <div className="flex flex-1 items-center justify-end bg-surface-2 pr-2">R {rear}%</div>
      </div>
    </div>
  )
}

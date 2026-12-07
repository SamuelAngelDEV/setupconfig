// Lazy wrapper around the heavy three.js scene so the 3D code is only
// downloaded when a car view is actually shown. Falls back to the flat SVG
// diagram if WebGL is unavailable or the user prefers reduced motion.

import { Component, lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import type { CarSpec } from '../../types'
import { CarDiagram } from '../CarDiagram'
import type { Car3DProps } from './scene'

const Scene = lazy(() => import('./scene'))

// A real, detailed glTF sports-car model (Ferrari 458 Italia by vicent091036,
// via the three.js examples), auto-fitted to each car's real length and
// repainted in the car's accent. Served from /models and cached for offline use.
const MODEL_URL = `${import.meta.env.BASE_URL}models/ferrari.glb`

const deg = (n: number | null | undefined) => {
  if (n === null || n === undefined) return '—'
  const s = (Math.round(n * 10) / 10).toFixed(1)
  return `${s.startsWith('-') ? '−' + s.slice(1) : s}°`
}

function webglOk(): boolean {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

export function Car3D({
  car,
  height = 300,
  modelUrl = MODEL_URL,
  ...rest
}: Omit<Car3DProps, 'dims'> & { car: CarSpec; height?: number }) {
  const supported = useMemo(() => webglOk() && !prefersReducedMotion(), [])
  const [failed, setFailed] = useState(false)
  const t = rest.telemetry

  const dims = {
    lengthIn: car.lengthIn,
    widthIn: car.widthIn,
    heightIn: car.heightIn,
    wheelbaseIn: car.wheelbaseIn,
    frontTrackIn: car.frontTrackIn,
    rearTrackIn: car.rearTrackIn,
  }

  if (!supported || failed) {
    return (
      <div>
        <CarDiagram car={car} />
        {failed && <p className="mt-1 text-center text-xs text-muted">3D view unavailable; showing the flat diagram.</p>}
      </div>
    )
  }

  return (
    <div
      className="sheen relative overflow-hidden rounded-2xl border border-line bg-bg"
      style={{ height }}
      role="img"
      aria-label="Interactive 3D view of the car. Drag to rotate."
    >
      <ErrorBoundary onError={() => setFailed(true)}>
        <Suspense fallback={<Loading />}>
          <Scene dims={dims} modelUrl={modelUrl} {...rest} />
        </Suspense>
      </ErrorBoundary>

      {t && (
        <div className="pointer-events-none absolute right-2 top-2 flex flex-col gap-1 text-right">
          <span className="self-end rounded-md bg-accent/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-ink">Telemetry</span>
          <Readout label="Front camber" value={deg(t.frontCamber)} />
          <Readout label="Rear camber" value={deg(t.rearCamber)} />
          {t.hasWing && <Readout label="Wing" value={deg(t.wingAngle)} />}
          <Readout label="Setup" value={t.softened ? 'Wet · soft' : 'Dry'} wet={t.softened} />
        </div>
      )}

      {rest.showDimensions && (
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
          {([['Length', car.lengthIn], ['Width', car.widthIn], ['Height', car.heightIn], ['Wheelbase', car.wheelbaseIn]] as const).map(([label, val]) => (
            <span key={label} className="num rounded-md border border-line/60 bg-surface/80 px-2 py-0.5 text-[11px] text-ink backdrop-blur">
              <span className="text-muted">{label} </span>
              {val === null ? '—' : `${val}″`}
            </span>
          ))}
        </div>
      )}

      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-surface/80 px-3 py-1 text-[11px] text-muted">
        Drag to rotate · pinch to zoom
      </span>
    </div>
  )
}

function Readout({ label, value, wet }: { label: string; value: string; wet?: boolean }) {
  return (
    <span className={`num self-end rounded-md border px-2 py-0.5 text-[11px] backdrop-blur ${wet ? 'border-wet/50 bg-wet/15 text-wet' : 'border-line/60 bg-surface/80 text-ink'}`}>
      <span className="text-muted">{label} </span>
      {value}
    </span>
  )
}

function Loading() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="flex items-center gap-2 text-sm text-muted">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
        Loading 3D view…
      </div>
    </div>
  )
}

class ErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  componentDidCatch() {
    this.props.onError()
  }
  render() {
    return this.state.hasError ? null : this.props.children
  }
}

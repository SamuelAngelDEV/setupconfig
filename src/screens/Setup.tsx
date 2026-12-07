// Screen 3: Setup results. Runs the rules engine and shows one card per area.

import { useMemo, useState } from 'react'
import { computeSetup, heavyCamberRange } from '../engine/rules'
import { Car3D } from '../components/car3d/Car3D'
import { carDisplayName } from '../data/cars'
import { SETUP_SOURCES } from '../data/sources'
import { emptyBaseline, type AppState } from '../lib/state'
import { parseLapTime, toNumber } from '../lib/parse'
import { validateBaseline, validateSession } from '../lib/validate'
import { hourLabel } from '../engine/classify'
import { Button, Empty, Panel, Screen, StatusPill } from '../components/ui'
import type { Condition, SetupCard, SetupResult } from '../types'

type Tab = 'garage' | 'today' | 'setup' | 'about'

const CONDITION_LABEL: Record<Condition, string> = { dry: 'Dry', damp: 'Damp', heavy: 'Heavy rain' }

export function Setup({ state, condition, go }: { state: AppState; condition: Condition | null; go: (t: Tab) => void }) {
  const car = state.garage.find((c) => c.id === state.activeCarId) ?? null
  const baseline = car ? state.baselines[car.id] ?? emptyBaseline(car) : null
  const s = state.session

  // ---- Empty states: tell the driver exactly what's missing ----
  const missing: { text: string; tab: Tab }[] = []
  if (!car) missing.push({ text: 'Add a car in the Garage.', tab: 'garage' })
  else {
    if (!car.drivetrain) missing.push({ text: `Set the drivetrain for ${carDisplayName(car)} in the Garage.`, tab: 'garage' })
    if (baseline && Object.keys(validateBaseline(baseline)).length) missing.push({ text: 'Finish your dry baseline (tire pressures and any adjustable settings).', tab: 'garage' })
  }
  if (Object.keys(validateSession(s)).length) missing.push({ text: 'Fix the session details on Today.', tab: 'today' })
  if (!condition) missing.push({ text: 'Pick a track condition on Today.', tab: 'today' })

  if (missing.length || !car || !baseline || !condition || !car.drivetrain) {
    return (
      <Screen title="Setup">
        <Empty title="A few things first" action={<Button onClick={() => go(missing[0]?.tab ?? 'garage')}>Go to {missing[0]?.tab === 'today' ? 'Today' : 'Garage'}</Button>}>
          <ul className="mt-2 space-y-1 text-left">{missing.map((m) => <li key={m.text}>• {m.text}</li>)}</ul>
        </Empty>
      </Screen>
    )
  }

  const result = computeSetup({ drivetrain: car.drivetrain }, baseline, {
    condition,
    sessionMinutes: toNumber(s.minutes)!,
    lapSeconds: parseLapTime(s.lapText),
    fuelPerLap: toNumber(s.fuelPerLapText),
    fuelUnit: s.fuelUnit,
  })
  const wet = condition !== 'dry'
  const when = `${s.start.slice(5, 10).replace('-', '/')} ${hourLabel(s.start)}${s.start.slice(14, 16) !== '00' ? `:${s.start.slice(14, 16)}` : ''} · ${s.minutes} min`

  // The 3D car shows the RECOMMENDED setup for the condition, so the advice is
  // visible: less negative camber in heavy rain, wing up when wet, a touch of
  // rake from the softened suspension. Midpoint of the camber range is used.
  const recCamber = (base: number | null): number | null => {
    if (base === null) return null
    if (condition === 'heavy') {
      const r = heavyCamberRange(base)
      return r ? (r.lo + r.hi) / 2 : base
    }
    return base
  }
  const telemetry = {
    frontCamber: baseline.adjustableSuspension ? recCamber(baseline.frontCamber) : null,
    rearCamber: baseline.adjustableSuspension ? recCamber(baseline.rearCamber) : null,
    hasWing: baseline.hasAdjustableWing,
    wingAngle: baseline.hasAdjustableWing
      ? wet
        ? Math.min((baseline.wingAngle ?? 4) + (condition === 'heavy' ? 8 : 5), 22)
        : baseline.wingAngle ?? 4
      : null,
    softened: wet && baseline.adjustableSuspension,
  }

  return (
    <Screen title="Setup" subtitle={<span>{carDisplayName(car)}</span>}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${wet ? 'bg-wet text-black' : 'bg-accent text-accent-ink'}`}>
          {wet ? '💧 ' : '☀ '}{CONDITION_LABEL[condition]}
        </span>
        <span className="text-sm text-muted">{s.trackName ?? 'No track picked'}</span>
        <span className="num text-sm text-muted">· {when}</span>
      </div>

      <div className="mb-4">
        <Car3D car={car} condition={condition} telemetry={telemetry} wet={wet} height={300} />
        <p className="mt-1 text-center text-xs text-muted">
          {wet
            ? 'Showing the recommended wet setup: less camber, wing up, softer suspension.'
            : 'Showing your dry baseline. Drag to rotate.'}
        </p>
      </div>

      {result.warnings.map((w) => (
        <div key={w.id} role="alert" className="mb-3 rounded-2xl border-2 border-danger bg-danger/10 p-4">
          <p className="font-semibold">⚠ {w.text}</p>
          <p className="mt-1 text-xs text-muted">App safety note, not from a setup guide.</p>
        </div>
      ))}

      <div className="reveal space-y-3">
        {result.cards.map((c, i) => <ResultCard key={c.id} card={c} wet={wet} go={go} index={i} />)}
      </div>

      <Checklist result={result} />

      <p className="mt-6 text-center text-xs text-muted">Suggestions only, based on published setup guides. Always follow your car and tire manufacturer's guidance.</p>
    </Screen>
  )
}

function ResultCard({ card, wet, go, index = 0 }: { card: SetupCard; wet: boolean; go: (t: Tab) => void; index?: number }) {
  return (
    <article style={{ '--i': index } as React.CSSProperties} className={`lift rounded-2xl border bg-surface p-4 ${card.status === 'CHANGE' ? (wet ? 'border-wet/60' : 'border-accent/60') : 'border-line'}`} aria-labelledby={`card-${card.id}`}>
      <header className="mb-2 flex items-center justify-between gap-2">
        <h2 id={`card-${card.id}`} className="text-lg font-bold">{card.title}</h2>
        <StatusPill status={card.status} />
      </header>
      <p className="mb-3 text-base font-semibold">{card.headline}</p>

      {card.rows.length > 0 && (
        <dl className="mb-3 space-y-2">
          {card.rows.map((r) => (
            <div key={r.label} className="rounded-xl bg-surface-2 px-3 py-2">
              <dt className="text-xs uppercase tracking-wider text-muted">{r.label}</dt>
              <dd className="num flex flex-wrap items-baseline gap-x-2 text-2xl font-bold">
                {r.after ? (
                  <>
                    <span className="text-muted line-through decoration-1">{r.before}</span>
                    <span aria-label="changes to" className="text-accent">→</span>
                    <span className={r.after.length > 14 ? 'text-lg' : ''}>{r.after}</span>
                  </>
                ) : (
                  <span>{r.before}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {card.notes.map((n) => <p key={n} className="mb-2 rounded-lg border border-check/50 bg-check/10 p-2 text-sm">Note: {n}</p>)}

      <details className="group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm">
          <span className="font-semibold">Why:</span> <span className="text-muted">{card.why}</span>
          <span className="ml-auto text-accent group-open:rotate-90" aria-hidden>›</span>
        </summary>
        <p className="mb-2 text-sm leading-relaxed">{card.detail}</p>
      </details>

      <div className="mt-1 flex flex-wrap gap-2">
        {card.sources.map((id) => (
          <button key={id} type="button" onClick={() => go('about')} className="min-h-9 rounded-full border border-line px-3 text-xs text-muted hover:border-accent hover:text-ink">
            {SETUP_SOURCES[id].short}
          </button>
        ))}
      </div>
    </article>
  )
}

/** Plain-text checklist lines for the pit crew. */
export function checklistLines(result: SetupResult): string[] {
  const lines: string[] = []
  for (const w of result.warnings) lines.push(`⚠ ${w.text}`)
  for (const c of result.cards) {
    lines.push(`${c.title} [${c.status}]: ${c.headline}`)
    for (const r of c.rows) if (r.after) lines.push(`  ${r.label}: ${r.before} → ${r.after}`)
  }
  return lines
}

function Checklist({ result }: { result: SetupResult }) {
  const lines = useMemo(() => checklistLines(result), [result])
  const [done, setDone] = useState<Record<number, boolean>>({})
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle')

  const copy = async () => {
    const text = ['SetupConfig checklist', ...lines.map((l) => (l.startsWith('⚠') ? l : `[ ] ${l.trim()}`))].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied('ok')
    } catch {
      setCopied('fail')
    }
    setTimeout(() => setCopied('idle'), 2500)
  }

  return (
    <Panel className="mt-5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold tracking-wider text-muted">PIT CHECKLIST</h2>
        <Button onClick={copy}>{copied === 'ok' ? 'Copied ✓' : copied === 'fail' ? 'Copy failed' : 'Copy as checklist'}</Button>
      </div>
      <ul className="space-y-1">
        {lines.map((l, i) => (
          <li key={i}>
            <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 ${l.startsWith('  ') ? 'pl-8' : ''} ${done[i] ? 'text-muted line-through' : ''}`}>
              <input type="checkbox" className="h-6 w-6 shrink-0 accent-[var(--color-accent)]" checked={!!done[i]} onChange={(e) => setDone((d) => ({ ...d, [i]: e.target.checked }))} />
              <span className="num text-sm">{l.trim()}</span>
            </label>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

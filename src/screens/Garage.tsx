// Screen 1: Garage. Pick a car, see its spec sheet, and enter your dry baseline.

import { useEffect, useMemo, useState } from 'react'
import { CARS, carDisplayName, carSearchText } from '../data/cars'
import { emptyBaseline, stockBaseline, type AppState } from '../lib/state'
import { getMakes, getModels } from '../lib/vpic'
import { toNumber } from '../lib/parse'
import { validateBaseline } from '../lib/validate'
import { WeightBar } from '../components/CarDiagram'
import { Car3D } from '../components/car3d/Car3D'
import { Button, Empty, Field, Panel, Screen, Segmented, Select, Toggle } from '../components/ui'
import { TIRE_TYPE_LABELS, type Baseline, type CarSpec, type Drivetrain, type SpecField, type TireType } from '../types'

type Update = (fn: (s: AppState) => AppState) => void
type View = { kind: 'list' } | { kind: 'add' } | { kind: 'manual' } | { kind: 'detail'; id: string } | { kind: 'baseline'; id: string }

export function Garage({ state, update, initialView }: { state: AppState; update: Update; initialView?: 'add' }) {
  const [view, setView] = useState<View>(initialView === 'add' ? { kind: 'add' } : { kind: 'list' })

  const addCar = (spec: CarSpec) => {
    const id = `${spec.id}-${Date.now().toString(36)}`
    const car = { ...spec, id }
    update((s) => ({
      ...s,
      garage: [...s.garage, car],
      activeCarId: id,
      baselines: { ...s.baselines, [id]: emptyBaseline(car) },
    }))
    setView({ kind: 'baseline', id })
  }

  if (view.kind === 'add') return <AddCar onPick={addCar} onManual={() => setView({ kind: 'manual' })} onBack={() => setView({ kind: 'list' })} />
  if (view.kind === 'manual') return <ManualCar onSave={addCar} onBack={() => setView({ kind: 'add' })} />
  const car = 'id' in view ? state.garage.find((c) => c.id === view.id) : undefined
  if (view.kind === 'detail' && car) return <CarDetail car={car} state={state} update={update} onBack={() => setView({ kind: 'list' })} onEditBaseline={() => setView({ kind: 'baseline', id: car.id })} />
  if (view.kind === 'baseline' && car) return <BaselineEditor car={car} state={state} update={update} onDone={() => setView({ kind: 'detail', id: car.id })} />

  return (
    <Screen title="Garage" subtitle="Your cars. The active one is used on Setup." action={<Button onClick={() => setView({ kind: 'add' })}>+ Add car</Button>}>
      {state.garage.length === 0 ? (
        <Empty title="No cars yet" action={<Button onClick={() => setView({ kind: 'add' })}>Add your car</Button>}>
          Add your car to get setup changes for today's conditions.
        </Empty>
      ) : (
        <ul className="space-y-3">
          {state.garage.map((c) => {
            const active = c.id === state.activeCarId
            const hasBaseline = Object.keys(validateBaseline(state.baselines[c.id] ?? emptyBaseline(c))).length === 0
            return (
              <li key={c.id}>
                <Panel className={active ? 'border-accent' : ''}>
                  <button type="button" className="block min-h-12 w-full text-left" onClick={() => setView({ kind: 'detail', id: c.id })}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-lg font-semibold">{carDisplayName(c)}</p>
                        <p className="text-sm text-muted">{c.years}{c.drivetrain ? ` · ${c.drivetrain}` : ''}</p>
                      </div>
                      {active && <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-ink">ACTIVE</span>}
                    </div>
                    {!hasBaseline && <p className="mt-2 text-sm text-check">Baseline not finished. Tap to complete.</p>}
                  </button>
                  {!active && (
                    <Button kind="secondary" className="mt-2 w-full" onClick={() => update((s) => ({ ...s, activeCarId: c.id }))}>Make active</Button>
                  )}
                </Panel>
              </li>
            )
          })}
        </ul>
      )}
    </Screen>
  )
}

// ---------------------------------------------------------------------------
// Add car: fuzzy search of the built-in database
// ---------------------------------------------------------------------------

/** Simple fuzzy match: every word must appear, or the letters appear in order. */
function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase().trim()
  if (!q) return 1
  const words = q.split(/\s+/)
  if (words.every((w) => text.includes(w))) return 2
  let i = 0
  for (const ch of text) if (ch === q[i]) i++
  return i === q.length ? 1 : 0
}

function AddCar({ onPick, onManual, onBack }: { onPick: (c: CarSpec) => void; onManual: () => void; onBack: () => void }) {
  const [q, setQ] = useState('')
  const results = useMemo(
    () => CARS.map((c) => ({ c, s: fuzzyScore(q, carSearchText(c)) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).map((r) => r.c),
    [q],
  )
  return (
    <Screen title="Add a car" action={<Button kind="ghost" onClick={onBack}>Cancel</Button>}>
      <Field label="Search make, model or generation" value={q} onChange={setQ} inputMode="search" placeholder="e.g. miata nd, gt4, civic" />
      <ul className="mb-4 space-y-2" aria-label="Matching cars">
        {results.map((c) => {
          const known = countKnown(c)
          return (
            <li key={c.id}>
              <button type="button" onClick={() => onPick(c)} className="flex min-h-14 w-full items-center justify-between rounded-xl border border-line bg-surface px-4 py-2 text-left hover:border-accent">
                <span>
                  <span className="block font-semibold">{carDisplayName(c)}</span>
                  <span className="block text-sm text-muted">{c.years}</span>
                </span>
                <span className="num text-xs text-muted">{known}/13 specs</span>
              </button>
            </li>
          )
        })}
        {results.length === 0 && <li className="text-sm text-muted">No match in the built-in list.</li>}
      </ul>
      <Button kind="secondary" className="w-full" onClick={onManual}>My car isn't listed</Button>
    </Screen>
  )
}

function countKnown(c: CarSpec): number {
  const vals = [c.curbWeightLb, c.frontWeightPct, c.drivetrain, c.lengthIn, c.widthIn, c.heightIn, c.wheelbaseIn, c.frontTrackIn, c.rearTrackIn, c.powerHp, c.torqueLbFt, c.factoryTireSize.front, c.factoryColdPsi.front]
  return vals.filter((x) => x !== null).length
}

// ---------------------------------------------------------------------------
// Manual car: vPIC year → make → model, then specs typed by the driver
// ---------------------------------------------------------------------------

const THIS_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: THIS_YEAR + 1 - 1980 + 1 }, (_, i) => THIS_YEAR + 1 - i)

function ManualCar({ onSave, onBack }: { onSave: (c: CarSpec) => void; onBack: () => void }) {
  const [year, setYear] = useState(String(THIS_YEAR))
  const [makes, setMakes] = useState<string[] | null>(null)
  const [models, setModels] = useState<string[] | null>(null)
  const [offline, setOffline] = useState(false)
  const [make, setMake] = useState('')
  const [model, setModel] = useState('')
  const [drivetrain, setDrivetrain] = useState<Drivetrain | null>(null)
  const [f, setF] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (k: string) => (v: string) => setF((p) => ({ ...p, [k]: v }))

  useEffect(() => {
    getMakes().then(setMakes).catch(() => setOffline(true))
  }, [])
  useEffect(() => {
    setModels(null)
    if (!make || offline) return
    getModels(make, Number(year)).then(setModels).catch(() => setModels([]))
  }, [make, year, offline])

  const numOrNull = (k: string) => toNumber(f[k] ?? '')

  const save = () => {
    const e: Record<string, string> = {}
    if (!make.trim()) e.make = 'Enter the make.'
    if (!model.trim()) e.model = 'Enter the model.'
    if (!drivetrain) e.drivetrain = 'Pick which wheels drive the car. The wet sway bar rule needs it.'
    for (const k of ['curbWeightLb', 'frontWeightPct', 'lengthIn', 'widthIn', 'heightIn', 'wheelbaseIn', 'frontTrackIn', 'rearTrackIn', 'powerHp', 'torqueLbFt', 'psiF', 'psiR']) {
      if ((f[k] ?? '').trim() !== '' && (numOrNull(k) === null || numOrNull(k)! <= 0)) e[k] = 'Enter a positive number or leave it empty.'
    }
    if (numOrNull('frontWeightPct') !== null && numOrNull('frontWeightPct')! >= 100) e.frontWeightPct = 'Front % must be below 100.'
    setErrors(e)
    if (Object.keys(e).length) return
    const userFields: SpecField[] = []
    const n = (k: string, field: SpecField) => {
      const v = numOrNull(k)
      if (v !== null && !userFields.includes(field)) userFields.push(field)
      return v
    }
    const spec: CarSpec = {
      id: 'user', make: make.trim(), model: model.trim(), generation: f.generation?.trim() || year, years: year,
      curbWeightLb: n('curbWeightLb', 'curbWeightLb'), frontWeightPct: n('frontWeightPct', 'frontWeightPct'), drivetrain,
      lengthIn: n('lengthIn', 'lengthIn'), widthIn: n('widthIn', 'widthIn'), heightIn: n('heightIn', 'heightIn'),
      wheelbaseIn: n('wheelbaseIn', 'wheelbaseIn'), frontTrackIn: n('frontTrackIn', 'frontTrackIn'), rearTrackIn: n('rearTrackIn', 'rearTrackIn'),
      powerHp: n('powerHp', 'powerHp'), torqueLbFt: n('torqueLbFt', 'torqueLbFt'),
      factoryTireSize: { front: f.tireF?.trim() || null, rear: f.tireR?.trim() || null },
      factoryColdPsi: { front: n('psiF', 'factoryColdPsi'), rear: n('psiR', 'factoryColdPsi') },
      hasFactoryWing: null, sources: {}, origin: 'user', userFields: [...userFields, 'drivetrain', ...(f.tireF || f.tireR ? ['factoryTireSize' as const] : [])],
    }
    onSave(spec)
  }

  return (
    <Screen title="Add any car" subtitle="Specs you type here are labelled “Entered by you”." action={<Button kind="ghost" onClick={onBack}>Back</Button>}>
      <Panel className="mb-4">
        <Select label="Model year" value={year} onChange={setYear} options={YEARS.map((y) => ({ value: String(y), label: String(y) }))} />
        {offline || makes === null ? (
          <>
            {offline && <p className="mb-2 text-sm text-check">Offline: type the make and model.</p>}
            {makes === null && !offline && <p className="mb-2 text-sm text-muted">Loading makes from NHTSA…</p>}
            <Field label="Make" value={make} onChange={setMake} inputMode="text" error={errors.make} />
            <Field label="Model" value={model} onChange={setModel} inputMode="text" error={errors.model} />
          </>
        ) : (
          <>
            <Select label="Make" value={make} onChange={(v) => { setMake(v); setModel('') }} options={[{ value: '', label: 'Choose a make' }, ...makes.map((m) => ({ value: m, label: m }))]} />
            {errors.make && <p role="alert" className="-mt-2 mb-2 text-sm text-danger">{errors.make}</p>}
            {make && models === null && <p className="mb-2 text-sm text-muted">Loading models…</p>}
            {make && models && models.length > 0 && (
              <Select label="Model" value={model} onChange={setModel} options={[{ value: '', label: 'Choose a model' }, ...models.map((m) => ({ value: m, label: m }))]} />
            )}
            {make && models && models.length === 0 && <Field label="Model" value={model} onChange={setModel} inputMode="text" hint="No models listed for that year; type it." error={errors.model} />}
            {errors.model && models && models.length > 0 && <p role="alert" className="-mt-2 mb-2 text-sm text-danger">{errors.model}</p>}
          </>
        )}
        <p className="text-xs text-muted">Make and model list from NHTSA vPIC.</p>
      </Panel>

      <Panel className="mb-4">
        <Field label="Generation / trim (optional)" value={f.generation ?? ''} onChange={set('generation')} inputMode="text" placeholder="e.g. ND2 Club" />
        <Segmented label="Driven wheels" value={drivetrain} onChange={setDrivetrain} options={[{ value: 'FWD', label: 'Front' }, { value: 'RWD', label: 'Rear' }, { value: 'AWD', label: 'All' }]} />
        {errors.drivetrain && <p role="alert" className="-mt-2 mb-2 text-sm text-danger">{errors.drivetrain}</p>}
        <p className="mb-3 text-xs text-muted">The rest is optional and only shown on the spec sheet. Your owner's manual "Specifications" page has these numbers.</p>
        <div className="grid grid-cols-2 gap-x-3">
          <Field label="Curb weight" suffix="lb" value={f.curbWeightLb ?? ''} onChange={set('curbWeightLb')} error={errors.curbWeightLb} />
          <Field label="Front weight" suffix="%" value={f.frontWeightPct ?? ''} onChange={set('frontWeightPct')} error={errors.frontWeightPct} />
          <Field label="Length" suffix="in" value={f.lengthIn ?? ''} onChange={set('lengthIn')} error={errors.lengthIn} />
          <Field label="Width" suffix="in" value={f.widthIn ?? ''} onChange={set('widthIn')} error={errors.widthIn} />
          <Field label="Height" suffix="in" value={f.heightIn ?? ''} onChange={set('heightIn')} error={errors.heightIn} />
          <Field label="Wheelbase" suffix="in" value={f.wheelbaseIn ?? ''} onChange={set('wheelbaseIn')} error={errors.wheelbaseIn} />
          <Field label="Front track" suffix="in" value={f.frontTrackIn ?? ''} onChange={set('frontTrackIn')} error={errors.frontTrackIn} />
          <Field label="Rear track" suffix="in" value={f.rearTrackIn ?? ''} onChange={set('rearTrackIn')} error={errors.rearTrackIn} />
          <Field label="Power" suffix="hp" value={f.powerHp ?? ''} onChange={set('powerHp')} error={errors.powerHp} />
          <Field label="Torque" suffix="lb-ft" value={f.torqueLbFt ?? ''} onChange={set('torqueLbFt')} error={errors.torqueLbFt} />
          <Field label="Tire size front" inputMode="text" value={f.tireF ?? ''} onChange={set('tireF')} placeholder="205/45R17" />
          <Field label="Tire size rear" inputMode="text" value={f.tireR ?? ''} onChange={set('tireR')} placeholder="205/45R17" />
          <Field label="Placard psi front" suffix="psi" value={f.psiF ?? ''} onChange={set('psiF')} error={errors.psiF} hint="Driver's door jamb" />
          <Field label="Placard psi rear" suffix="psi" value={f.psiR ?? ''} onChange={set('psiR')} error={errors.psiR} />
        </div>
      </Panel>
      <Button className="w-full" onClick={save}>Save car</Button>
    </Screen>
  )
}

// ---------------------------------------------------------------------------
// Car detail: spec sheet
// ---------------------------------------------------------------------------

function SourceTag({ car, field }: { car: CarSpec; field: SpecField }) {
  if (car.userFields?.includes(field) || (car.origin === 'user' && !car.sources[field])) {
    return <span className="rounded bg-wet/15 px-1.5 py-0.5 text-[11px] text-wet">Entered by you</span>
  }
  const url = car.sources[field]
  if (!url) return null
  return (
    <a href={url} target="_blank" rel="noreferrer" className="rounded px-1 py-0.5 text-[11px] text-muted underline decoration-dotted underline-offset-2 hover:text-ink">
      source
    </a>
  )
}

function SpecRow({ label, value, car, field }: { label: string; value: string | null; car: CarSpec; field: SpecField }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-2 border-b border-line/60 py-1.5 last:border-0">
      <span className="text-sm text-muted">{label}</span>
      <span className="flex items-center gap-2">
        <span className="num text-base font-semibold">{value ?? '—'}</span>
        {value !== null && <SourceTag car={car} field={field} />}
      </span>
    </div>
  )
}

const withUnit = (n: number | null, u: string) => (n === null ? null : `${n.toLocaleString('en-US')} ${u}`)

function CarDetail({ car, state, update, onBack, onEditBaseline }: { car: CarSpec; state: AppState; update: Update; onBack: () => void; onEditBaseline: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const b = state.baselines[car.id] ?? emptyBaseline(car)
  const tires = car.factoryTireSize.front || car.factoryTireSize.rear
    ? car.factoryTireSize.front === car.factoryTireSize.rear ? car.factoryTireSize.front : `${car.factoryTireSize.front ?? '—'} / ${car.factoryTireSize.rear ?? '—'}`
    : null
  const psi = car.factoryColdPsi.front !== null || car.factoryColdPsi.rear !== null
    ? `${car.factoryColdPsi.front ?? '—'} / ${car.factoryColdPsi.rear ?? '—'} psi` : null

  const setDrivetrain = (d: Drivetrain) => update((s) => ({
    ...s,
    garage: s.garage.map((c) => (c.id === car.id ? { ...c, drivetrain: d, userFields: [...new Set([...(c.userFields ?? []), 'drivetrain' as const])] } : c)),
  }))

  const del = () => update((s) => {
    const garage = s.garage.filter((c) => c.id !== car.id)
    const { [car.id]: _gone, ...baselines } = s.baselines
    return { ...s, garage, baselines, activeCarId: s.activeCarId === car.id ? (garage[0]?.id ?? null) : s.activeCarId }
  })

  return (
    <Screen title={`${car.make} ${car.model}`} subtitle={`${car.generation} · ${car.years}${car.variant ? ` · ${car.variant}` : ''}`} action={<Button kind="ghost" onClick={onBack}>Garage</Button>}>
      <div className="mb-4 flex flex-wrap gap-2">
        <span className="rounded-full border border-line px-3 py-1 text-sm font-bold">{car.drivetrain ?? 'Drivetrain —'}</span>
        {car.hasFactoryWing === true && <span className="rounded-full border border-line px-3 py-1 text-sm">Factory wing</span>}
        <span className="rounded-full border border-line px-3 py-1 text-sm text-muted">{car.origin === 'user' ? 'Entered by you' : 'Built-in data'}</span>
      </div>

      {!car.drivetrain && (
        <Panel className="mb-4 border-check">
          <p className="mb-2 text-sm">No verified drivetrain for this car. Pick it so the wet suspension rule knows which end is driven.</p>
          <Segmented label="Driven wheels" value={null} onChange={setDrivetrain} options={[{ value: 'FWD', label: 'Front' }, { value: 'RWD', label: 'Rear' }, { value: 'AWD', label: 'All' }]} />
        </Panel>
      )}

      <Panel className="mb-4">
        <h2 className="mb-2 text-sm font-bold tracking-wider text-muted">SPEC SHEET</h2>
        <Car3D car={car} showDimensions height={320} />
        <div className="mt-2">
          {([['Length', 'lengthIn'], ['Width', 'widthIn'], ['Height', 'heightIn'], ['Wheelbase', 'wheelbaseIn'], ['Front track', 'frontTrackIn'], ['Rear track', 'rearTrackIn']] as const).map(([label, k]) => (
            <SpecRow key={k} label={label} value={withUnit(car[k], 'in')} car={car} field={k} />
          ))}
        </div>
        <div className="mt-4">
          <p className="mb-1 text-sm text-muted">Weight distribution {car.frontWeightPct !== null && <SourceTag car={car} field="frontWeightPct" />}</p>
          <WeightBar frontPct={car.frontWeightPct} />
        </div>
        <div className="mt-3">
          <SpecRow label="Curb weight" value={withUnit(car.curbWeightLb, 'lb')} car={car} field="curbWeightLb" />
          <SpecRow label="Power" value={withUnit(car.powerHp, 'hp')} car={car} field="powerHp" />
          <SpecRow label="Torque" value={withUnit(car.torqueLbFt, 'lb-ft')} car={car} field="torqueLbFt" />
          <SpecRow label="Factory tires" value={tires} car={car} field="factoryTireSize" />
          <SpecRow label="Factory cold pressure (F/R)" value={psi} car={car} field="factoryColdPsi" />
        </div>
        {car.notes && car.notes.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted">{car.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        )}
        <p className="mt-3 text-xs text-muted">Specs are for reference only. They don't change the setup advice.</p>
      </Panel>

      <Panel className="mb-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-wider text-muted">MY BASELINE (DRY)</h2>
          <Button kind="secondary" onClick={onEditBaseline}>Edit</Button>
        </div>
        <BaselineSummary b={b} />
      </Panel>

      {state.activeCarId !== car.id && <Button className="mb-3 w-full" onClick={() => update((s) => ({ ...s, activeCarId: car.id }))}>Make active</Button>}
      {!confirm ? (
        <Button kind="danger" className="w-full" onClick={() => setConfirm(true)}>Delete car</Button>
      ) : (
        <Panel className="border-danger">
          <p className="mb-3">Delete {carDisplayName(car)} and its baseline? This can't be undone.</p>
          <div className="flex gap-2">
            <Button kind="secondary" className="flex-1" onClick={() => setConfirm(false)}>Keep it</Button>
            <Button kind="danger" className="flex-1" onClick={() => { del(); onBack() }}>Delete</Button>
          </div>
        </Panel>
      )}
    </Screen>
  )
}

function BaselineSummary({ b }: { b: Baseline }) {
  const v = (n: number | null, u = '') => (n === null ? '—' : `${n}${u}`)
  const rows: [string, string][] = [
    ['Tire type', TIRE_TYPE_LABELS[b.tireType]],
    ['Cold / hot target', `${v(b.coldPsi)} / ${v(b.hotPsi)} psi`],
    ['Manufacturer minimum', `${v(b.minPsi)} psi`],
  ]
  if (b.adjustableSuspension) {
    rows.push(['Camber F / R', `${v(b.frontCamber, '°')} / ${v(b.rearCamber, '°')}`], ['Bars F / R', `${v(b.frontBar)} / ${v(b.rearBar)}`], ['Shocks', `${v(b.shockClicks)} clicks`])
  }
  if (b.hasAdjustableWing) rows.push(['Wing', v(b.wingAngle, '°')])
  return (
    <dl>
      {rows.map(([k, val]) => (
        <div key={k} className="flex justify-between border-b border-line/60 py-1.5 last:border-0">
          <dt className="text-sm text-muted">{k}</dt><dd className="num font-semibold">{val}</dd>
        </div>
      ))}
    </dl>
  )
}

// ---------------------------------------------------------------------------
// Baseline editor
// ---------------------------------------------------------------------------

function BaselineEditor({ car, state, update, onDone }: { car: CarSpec; state: AppState; update: Update; onDone: () => void }) {
  const start = state.baselines[car.id] ?? emptyBaseline(car)
  const [b, setB] = useState<Baseline>(start)
  const [text, setText] = useState<Record<string, string>>(() => {
    const t: Record<string, string> = {}
    for (const k of ['coldPsi', 'hotPsi', 'minPsi', 'frontCamber', 'rearCamber', 'frontBar', 'rearBar', 'shockClicks', 'wingAngle'] as const) t[k] = start[k] === null ? '' : String(start[k])
    return t
  })
  const [showErrors, setShowErrors] = useState(false)
  const errors = validateBaseline(b)
  const err = (k: string) => (showErrors ? errors[k] : null)

  const num = (k: keyof Baseline) => (v: string) => {
    setText((p) => ({ ...p, [k]: v }))
    setB((p) => ({ ...p, [k]: toNumber(v) }))
  }
  const placard = car.factoryColdPsi.front ?? car.factoryColdPsi.rear
  const stockColdKnown = stockBaseline(car).coldKnown
  const [stockApplied, setStockApplied] = useState(false)

  const applyStock = () => {
    const { baseline } = stockBaseline(car)
    setB(baseline)
    setText({
      coldPsi: baseline.coldPsi === null ? '' : String(baseline.coldPsi),
      hotPsi: baseline.hotPsi === null ? '' : String(baseline.hotPsi),
      minPsi: baseline.minPsi === null ? '' : String(baseline.minPsi),
      frontCamber: '', rearCamber: '', frontBar: '', rearBar: '', shockClicks: '', wingAngle: '',
    })
    setShowErrors(false)
    setStockApplied(true)
  }

  const save = () => {
    setShowErrors(true)
    if (Object.keys(errors).length) return
    update((s) => ({ ...s, baselines: { ...s.baselines, [car.id]: b } }))
    onDone()
  }

  return (
    <Screen title="My baseline" subtitle={`${carDisplayName(car)} · your normal dry setup`} action={<Button kind="ghost" onClick={onDone}>Cancel</Button>}>
      {/* One-tap preset for a completely stock car. */}
      <Panel className="mb-4 border-accent/40 bg-accent/5">
        <div className="flex items-start gap-3">
          <span className="text-2xl" aria-hidden>🏭</span>
          <div className="flex-1">
            <h2 className="font-bold">Car is fully stock?</h2>
            <p className="mt-0.5 text-sm text-muted">
              Fills street tires, factory tire pressure{stockColdKnown ? '' : ' (you add the one number from your door placard)'}, and no suspension or aero changes. You can still tweak anything below.
            </p>
            {stockApplied ? (
              <p className="mt-2 text-sm font-semibold text-accent">
                ✓ Stock settings applied{stockColdKnown ? ' — just tap Save baseline.' : '. Add your cold pressure below, then Save.'}
              </p>
            ) : (
              <Button kind="secondary" className="mt-2" onClick={applyStock}>Use factory stock setup</Button>
            )}
          </div>
        </div>
      </Panel>

      <Panel className="mb-4">
        <Select label="Tire type" value={b.tireType} onChange={(v) => setB((p) => ({ ...p, tireType: v as TireType }))} options={Object.entries(TIRE_TYPE_LABELS).map(([value, label]) => ({ value, label }))} />
        <Field label="Cold tire pressure" suffix="psi" value={text.coldPsi} onChange={num('coldPsi')} error={err('coldPsi')} hint="What you set in the pits before going out." />
        <Field label="Hot pressure target" suffix="psi" value={text.hotPsi} onChange={num('hotPsi')} error={err('hotPsi')} hint="What you want right after a hard lap." />
        <Field
          label="Manufacturer minimum pressure" suffix="psi" value={text.minPsi} onChange={num('minPsi')} error={err('minPsi')}
          hint={placard !== null ? `Prefilled from the door placard (${placard} psi). Change it if your tire maker says otherwise.` : 'From your door placard or tire maker. The app never goes below this.'}
        />
      </Panel>

      <Panel className="mb-4">
        <Toggle label="Adjustable suspension" hint="Camber, sway bars and shocks" checked={b.adjustableSuspension} onChange={(v) => setB((p) => ({ ...p, adjustableSuspension: v }))} />
        {b.adjustableSuspension && (
          <div className="grid grid-cols-2 gap-x-3">
            <Field label="Front camber" suffix="°" inputMode="text" value={text.frontCamber} onChange={num('frontCamber')} error={err('frontCamber')} placeholder="-2.5" />
            <Field label="Rear camber" suffix="°" inputMode="text" value={text.rearCamber} onChange={num('rearCamber')} error={err('rearCamber')} placeholder="-2.0" />
            <Field label="Front sway bar" inputMode="numeric" value={text.frontBar} onChange={num('frontBar')} error={err('frontBar')} hint="1 = softest" />
            <Field label="Rear sway bar" inputMode="numeric" value={text.rearBar} onChange={num('rearBar')} error={err('rearBar')} hint="1 = softest" />
            <Field label="Shock damping" suffix="clicks" inputMode="numeric" value={text.shockClicks} onChange={num('shockClicks')} error={err('shockClicks')} hint="From full soft" />
          </div>
        )}
      </Panel>

      <Panel className="mb-4">
        <Toggle label="Has adjustable wing" checked={b.hasAdjustableWing} onChange={(v) => setB((p) => ({ ...p, hasAdjustableWing: v }))} />
        {b.hasAdjustableWing && <Field label="Wing angle" suffix="°" value={text.wingAngle} onChange={num('wingAngle')} error={err('wingAngle')} />}
      </Panel>

      {showErrors && Object.keys(errors).length > 0 && <p role="alert" className="mb-3 text-sm text-danger">Fix the highlighted fields to save.</p>}
      <Button className="w-full" onClick={save}>Save baseline</Button>
    </Screen>
  )
}

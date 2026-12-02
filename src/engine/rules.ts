// =============================================================================
// SetupConfig rules engine
// =============================================================================
// computeSetup(car, baseline, today) → { warnings, cards }
//
// This file is PURE: no UI, no network, no storage. Same inputs → same output.
// Every rule below comes from the setup-rules table in the project spec
// (Section 4), which was researched from five published guides:
//   GRM = Grassroots Motorsports        SS  = Suspension Secrets
//   HPA = HP Academy                    PPT = Performance Plus Tire
//   CDA = Coach Dave Academy
// Anything that is an app design choice (not from a guide) is labelled APP.
//
// Car weight, weight distribution, dimensions and power are NOT used here on
// purpose: they are display-only and must not appear to change the advice.
// =============================================================================

import type {
  Baseline, CardRow, Condition, Drivetrain, SetupCard, SetupResult,
  SetupWarning, TodayInput,
} from '../types'

// ---- Tunable constants ------------------------------------------------------

/** PPT: tires usually gain 4–12 psi from cold to hot. */
export const TYPICAL_RISE_PSI = [4, 12] as const

/** HPA: about 1–1.5° less negative camber on a VERY wet track. */
export const WET_CAMBER_LESS_DEG = [1.0, 1.5] as const

/** CDA: laps × fuel per lap, plus about two extra laps. */
export const FUEL_RESERVE_LAPS = 2

/**
 * APP STARTING-POINT STEP SIZES — NOT FROM THE SOURCES.
 * The guides (GRM, SS) only give the DIRECTION (softer, and the driven end
 * softer than the other end). These step sizes are the app's own starting
 * point. See DECISIONS.md.
 */
export const STEPS = { drivenBar: 2, otherBar: 1, shocks: 2 } as const

/** Softest sway-bar position and softest shock setting. */
const SOFTEST_BAR = 1
const SOFTEST_SHOCK = 0

// ---- Small helpers ----------------------------------------------------------

/** Rounds away floating-point noise (e.g. 0.30000000000000004 → 0.3). */
const clean = (n: number) => Math.round(n * 1e6) / 1e6

/** Formats a number without trailing zeros, using a real minus sign. */
export function fmt(n: number): string {
  const s = String(clean(n))
  return s.startsWith('-') ? `−${s.slice(1)}` : s
}

/** Angles always show one decimal: −2.5°, −1.0°. */
const deg = (n: number) => {
  const s = clean(n).toFixed(1)
  return `${s.startsWith('-') ? `−${s.slice(1)}` : s}°`
}
const psi = (n: number) => `${fmt(n)} psi`

/** Rounds UP to the next 0.1 (10.35 → 10.4, 10.4 → 10.4). */
export function ceilTenth(n: number): number {
  return Math.ceil(clean(n * 10)) / 10
}

function need(v: number | null, name: string): number {
  if (v === null || Number.isNaN(v)) throw new Error(`computeSetup: missing ${name}`)
  return v
}

const isWet = (c: Condition) => c === 'damp' || c === 'heavy'

// ---- Card builders ----------------------------------------------------------

/** Rule 1: tire pressure (always shown). Sources: PPT, GRM, SS. */
function tireCard(b: Baseline, condition: Condition, warnings: SetupWarning[]): SetupCard {
  const cold = need(b.coldPsi, 'cold pressure')
  const hot = need(b.hotPsi, 'hot pressure target')
  const min = need(b.minPsi, 'manufacturer minimum pressure')

  // Safety: never recommend a pressure below the manufacturer minimum.
  const raised = cold < min
  const startCold = raised ? min : cold
  const notes: string[] = []
  if (raised) {
    notes.push(`Your baseline cold pressure (${psi(cold)}) is below the manufacturer minimum (${psi(min)}), so the app uses ${psi(min)}.`)
  }
  if (hot < min) {
    const text = `Your hot target (${psi(hot)}) is below the manufacturer minimum (${psi(min)}). Check your tire and car manufacturer's guidance.`
    notes.push(text)
    warnings.push({ id: 'hot-below-min', text, sources: ['APP'] })
  }

  const rows: CardRow[] = [
    raised
      ? { label: 'Cold pressure', before: psi(cold), after: psi(startCold) }
      : { label: 'Cold pressure', before: psi(startCold) },
    { label: 'Hot target', before: psi(hot) },
  ]

  if (!isWet(condition)) {
    return {
      id: 'tire', title: 'Tire pressure',
      // Dry → KEEP. (If the cold pressure had to be raised to the minimum,
      // that IS a change, so the card says CHANGE — see DECISIONS.md.)
      status: raised ? 'CHANGE' : 'KEEP',
      headline: `Cold ${psi(startCold)}, hot target ${psi(hot)}`,
      rows, notes,
      why: 'Set pressure by the hot target; tires usually gain 4–12 psi cold to hot, so check after 2–3 laps.',
      detail: `Set pressure by the hot target. Tires usually gain ${TYPICAL_RISE_PSI[0]}–${TYPICAL_RISE_PSI[1]} psi from cold to hot, so set the cold pressure, run 2–3 laps, then measure hot and adjust toward your hot target.`,
      sources: ['PPT'],
    }
  }

  // Damp or heavy → CHECK, with the guides' disagreement stated (exact wording).
  return {
    id: 'tire', title: 'Tire pressure', status: 'CHECK',
    headline: `Start at ${psi(startCold)} cold, check hot after 2–3 laps, target ${psi(hot)}`,
    rows, notes,
    why: 'The guides disagree on wet pressure, so start from normal pressure and measure hot after the first few laps.',
    detail: 'The guides disagree. One says tires heat less in the wet, so plan for a smaller pressure rise; another says raise the cold pressure. Start from normal pressure, measure hot after the first few laps, and adjust toward the hot target.',
    sources: ['GRM', 'SS', 'PPT'],
  }
}

/** Heavy-rain camber for one axle (HPA). Never goes positive. */
export function heavyCamberRange(base: number): { lo: number; hi: number } | null {
  if (base >= 0) return null // keep it
  return {
    lo: clean(Math.min(0, base + WET_CAMBER_LESS_DEG[0])),
    hi: clean(Math.min(0, base + WET_CAMBER_LESS_DEG[1])),
  }
}

/** Rule 2: alignment (only if adjustable suspension). Source: HPA. */
function alignmentCard(b: Baseline, condition: Condition): SetupCard {
  const front = need(b.frontCamber, 'front camber')
  const rear = need(b.rearCamber, 'rear camber')

  if (condition !== 'heavy') {
    const damp = condition === 'damp'
    return {
      id: 'alignment', title: 'Alignment', status: 'KEEP',
      headline: `Front ${deg(front)}, rear ${deg(rear)} camber`,
      rows: [{ label: 'Front camber', before: deg(front) }, { label: 'Rear camber', before: deg(rear) }],
      notes: [],
      why: damp
        ? 'The 1–1.5° camber change is for a very wet track, not a damp one.'
        : 'Keep your normal dry camber.',
      detail: damp
        ? 'HP Academy\'s guidance of about 1–1.5° less negative camber applies to a very wet track. On a damp track, keep your baseline camber.'
        : 'In the dry, run your baseline camber settings.',
      sources: ['HPA'],
    }
  }

  const rows: CardRow[] = []
  const notes: string[] = []
  let changed = false
  for (const [label, base] of [['Front camber', front], ['Rear camber', rear]] as const) {
    const range = heavyCamberRange(base)
    if (range) {
      changed = true
      rows.push({ label, before: deg(base), after: `${deg(range.lo)} to ${deg(range.hi)}` })
    } else {
      rows.push({ label, before: deg(base) })
      notes.push(`${label} is already ${deg(base)}; it is kept (the app never recommends positive camber).`)
    }
  }
  return {
    id: 'alignment', title: 'Alignment', status: changed ? 'CHANGE' : 'KEEP',
    headline: changed ? 'Run about 1–1.5° less negative camber' : 'Keep camber',
    rows, notes,
    why: 'On a very wet track run about 1–1.5° less negative camber.',
    detail: 'On a very wet track run about 1–1.5° less negative camber. With less grip the car leans less, so the tire needs less camber to sit flat.',
    sources: ['HPA'],
  }
}

/** How much to soften each bar for a drivetrain (APP step sizes, GRM/SS direction). */
export function barSteps(drivetrain: Drivetrain): { front: number; rear: number } {
  switch (drivetrain) {
    case 'FWD': return { front: STEPS.drivenBar, rear: STEPS.otherBar }
    case 'RWD': return { front: STEPS.otherBar, rear: STEPS.drivenBar }
    case 'AWD': return { front: STEPS.otherBar, rear: STEPS.otherBar }
  }
}

/** Rule 3: suspension (only if adjustable suspension). Sources: GRM, SS. */
function suspensionCard(b: Baseline, condition: Condition, drivetrain: Drivetrain): SetupCard {
  const fBar = need(b.frontBar, 'front sway bar position')
  const rBar = need(b.rearBar, 'rear sway bar position')
  const shocks = need(b.shockClicks, 'shock clicks')

  if (!isWet(condition)) {
    return {
      id: 'suspension', title: 'Suspension', status: 'KEEP',
      headline: 'Keep your dry settings',
      rows: [
        { label: 'Front bar', before: fmt(fBar) },
        { label: 'Rear bar', before: fmt(rBar) },
        { label: 'Shocks (clicks from soft)', before: fmt(shocks) },
        { label: 'Springs', before: 'Normal' },
      ],
      notes: [],
      why: 'Keep your normal dry suspension settings.',
      detail: 'In the dry, run your baseline sway bar, shock and spring settings.',
      sources: ['GRM', 'SS'],
    }
  }

  const steps = barSteps(drivetrain)
  const notes: string[] = []
  const soften = (pos: number, by: number, name: string) => {
    if (pos <= SOFTEST_BAR) notes.push(`${name} is already at its softest setting (${SOFTEST_BAR}).`)
    return Math.max(SOFTEST_BAR, pos - by)
  }
  const newF = soften(fBar, steps.front, 'Front bar')
  const newR = soften(rBar, steps.rear, 'Rear bar')
  if (shocks <= SOFTEST_SHOCK) notes.push('Shocks are already at full soft (0 clicks).')
  const newShocks = Math.max(SOFTEST_SHOCK, shocks - STEPS.shocks)
  const springs = condition === 'heavy' ? 'Softer, only if heavy rain is certain all session' : 'Keep normal'

  const row = (label: string, before: number, after: number): CardRow =>
    after === before ? { label, before: fmt(before) } : { label, before: fmt(before), after: fmt(after) }

  return {
    id: 'suspension', title: 'Suspension', status: 'CHANGE',
    headline: `Soften bars and shocks${drivetrain === 'AWD' ? '' : ` (${drivetrain === 'FWD' ? 'front' : 'rear'} bar more)`}`,
    rows: [
      row('Front bar', fBar, newF),
      row('Rear bar', rBar, newR),
      row('Shocks (clicks from soft)', shocks, newShocks),
      condition === 'heavy'
        ? { label: 'Springs', before: 'Normal', after: springs }
        : { label: 'Springs', before: springs },
    ],
    notes,
    why: 'Softer bars and shocks let the tires follow the road when grip is low.',
    detail: 'Softer bars and shocks let the tires follow the road when grip is low. The driven wheels need the most grip to put power down, so their bar is softened more. Springs take longest to change, so only soften them when heavy rain is certain. (Step sizes are app starting points; the guides give the direction.)',
    sources: ['GRM', 'SS'],
  }
}

/** Rule 4: wing (only if the car has an adjustable wing). Sources: GRM, SS. */
function wingCard(b: Baseline, condition: Condition): SetupCard {
  const angle = need(b.wingAngle, 'wing angle')
  if (!isWet(condition)) {
    return {
      id: 'wing', title: 'Wing', status: 'KEEP',
      headline: `Keep ${deg(angle)}`,
      rows: [{ label: 'Wing angle', before: deg(angle) }],
      notes: [],
      why: 'Keep your normal dry wing angle.',
      detail: 'In the dry, run your baseline wing angle.',
      sources: ['GRM', 'SS'],
    }
  }
  const after = condition === 'heavy' ? 'More, toward your max-downforce setting' : 'More'
  return {
    id: 'wing', title: 'Wing', status: 'CHANGE',
    headline: condition === 'heavy'
      ? `Increase from ${deg(angle)} toward your max-downforce setting`
      : `Increase from ${deg(angle)}`,
    rows: [{ label: 'Wing angle', before: deg(angle), after }],
    notes: [],
    why: 'Speeds are lower in the wet, so extra drag costs less and the added downforce gives more grip.',
    detail: 'Speeds are lower in the wet, so extra drag costs less and the added downforce gives more grip.',
    sources: ['GRM', 'SS'],
  }
}

/** Rule 5 math, exported for tests: laps and fuel. Source: CDA. */
export function fuelPlan(sessionMinutes: number, lapSeconds: number, fuelPerLap: number) {
  const laps = Math.ceil(clean((sessionMinutes * 60) / lapSeconds))
  const fuel = ceilTenth((laps + FUEL_RESERVE_LAPS) * fuelPerLap)
  return { laps, fuel }
}

/** Rule 5: fuel (always shown). Source: CDA. */
function fuelCard(t: TodayInput): SetupCard {
  const base = {
    id: 'fuel' as const, title: 'Fuel', status: 'INFO' as const,
    why: 'Fuel for the laps you can run in the session, plus about two extra laps.',
    detail: `Laps = session length ÷ lap time, rounded up. Fuel = (laps + ${FUEL_RESERVE_LAPS} extra) × fuel per lap, rounded up to the next 0.1.`,
    sources: ['CDA' as const],
  }
  if (!t.lapSeconds || !t.fuelPerLap) {
    return { ...base, headline: 'Add your lap time and fuel per lap on the Today tab', rows: [], notes: [] }
  }
  const { laps, fuel } = fuelPlan(t.sessionMinutes, t.lapSeconds, t.fuelPerLap)
  const u = t.fuelUnit
  return {
    ...base,
    headline: `${laps} laps + ${FUEL_RESERVE_LAPS} extra × ${fmt(t.fuelPerLap)} ${u} = ${fuel.toFixed(1)} ${u}`,
    rows: [
      { label: 'Laps in session', before: String(laps) },
      { label: 'Fuel to add', before: `${fuel.toFixed(1)} ${u}` },
    ],
    notes: [],
  }
}

// ---- Public entry point -----------------------------------------------------

export function computeSetup(
  car: { drivetrain: Drivetrain },
  baseline: Baseline,
  today: TodayInput,
): SetupResult {
  const warnings: SetupWarning[] = []
  const c = today.condition

  // Rule 6: safety banner (APP safety note, not from a setup source).
  if (baseline.tireType === 'slick' && isWet(c)) {
    warnings.push({
      id: 'slicks-wet',
      text: 'Slicks have no tread to clear water. Check your series rules and use rain tires if you can.',
      sources: ['APP'],
    })
  }

  const cards: SetupCard[] = [tireCard(baseline, c, warnings)]
  if (baseline.adjustableSuspension) {
    cards.push(alignmentCard(baseline, c))
    cards.push(suspensionCard(baseline, c, car.drivetrain))
  }
  if (baseline.hasAdjustableWing) cards.push(wingCard(baseline, c))
  cards.push(fuelCard(today))

  // Safety banners first, slick warning before pressure warnings.
  warnings.sort((a, b) => (a.id === 'slicks-wet' ? -1 : b.id === 'slicks-wet' ? 1 : 0))
  return { warnings, cards }
}

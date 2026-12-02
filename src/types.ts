// Shared types for SetupConfig. Kept in one place so the rules engine,
// the screens and the tests all agree on the shape of the data.

export type Drivetrain = 'FWD' | 'RWD' | 'AWD'

/** The three track conditions the app reasons about. */
export type Condition = 'dry' | 'damp' | 'heavy'

export type TireType = 'street' | '200tw' | 'r-compound' | 'slick' | 'rain'

export const TIRE_TYPE_LABELS: Record<TireType, string> = {
  street: 'Street',
  '200tw': '200-treadwear',
  'r-compound': 'R-compound',
  slick: 'Slick',
  rain: 'Rain tire',
}

/** Every numeric spec field. Used for per-field source links. */
export type SpecField =
  | 'curbWeightLb'
  | 'frontWeightPct'
  | 'drivetrain'
  | 'lengthIn'
  | 'widthIn'
  | 'heightIn'
  | 'wheelbaseIn'
  | 'frontTrackIn'
  | 'rearTrackIn'
  | 'powerHp'
  | 'torqueLbFt'
  | 'factoryTireSize'
  | 'factoryColdPsi'
  | 'hasFactoryWing'

/**
 * A car's published specs. Any number we could not verify is `null`
 * and is shown as "—" in the app. Specs are DISPLAY ONLY: no setup rule uses them.
 */
export interface CarSpec {
  id: string
  make: string
  model: string
  generation: string
  years: string
  /** Which trim/transmission the numbers describe, e.g. "Club, 6-speed manual". */
  variant?: string
  curbWeightLb: number | null
  frontWeightPct: number | null
  drivetrain: Drivetrain | null
  lengthIn: number | null
  widthIn: number | null
  heightIn: number | null
  wheelbaseIn: number | null
  frontTrackIn: number | null
  rearTrackIn: number | null
  powerHp: number | null
  torqueLbFt: number | null
  factoryTireSize: { front: string | null; rear: string | null }
  factoryColdPsi: { front: number | null; rear: number | null }
  hasFactoryWing: boolean | null
  /** Source URL per field. Missing entry + null value = "—". */
  sources: Partial<Record<SpecField, string>>
  /** Short notes for the audit (conversions, which trim, caveats). */
  notes?: string[]
  /** 'database' = from src/data/cars.ts; 'user' = typed in by the driver. */
  origin: 'database' | 'user'
  /** Fields the driver filled in themselves (shown with an "Entered by you" tag). */
  userFields?: SpecField[]
}

/** The driver's own normal dry setup. */
export interface Baseline {
  tireType: TireType
  coldPsi: number | null
  hotPsi: number | null
  /** Manufacturer minimum pressure. Prefilled from the door placard value. */
  minPsi: number | null
  adjustableSuspension: boolean
  frontCamber: number | null
  rearCamber: number | null
  /** Sway bar positions, 1 = softest. */
  frontBar: number | null
  rearBar: number | null
  /** Shock damping in clicks from full soft (0 = full soft). */
  shockClicks: number | null
  hasAdjustableWing: boolean
  wingAngle: number | null
}

export type FuelUnit = 'gal' | 'L'

/** What the engine needs to know about today's session. */
export interface TodayInput {
  condition: Condition
  sessionMinutes: number
  /** Lap time in seconds, or null if not entered. */
  lapSeconds: number | null
  fuelPerLap: number | null
  fuelUnit: FuelUnit
}

export type CardStatus = 'CHANGE' | 'KEEP' | 'CHECK' | 'INFO'

export type SourceId = 'GRM' | 'SS' | 'HPA' | 'PPT' | 'CDA' | 'APP'

export interface CardRow {
  label: string
  before: string
  /** If absent, the value is unchanged. */
  after?: string
}

export interface SetupCard {
  id: 'tire' | 'alignment' | 'suspension' | 'wing' | 'fuel'
  title: string
  status: CardStatus
  /** One-line headline, e.g. "Cold 30 psi, hot target 36 psi". */
  headline: string
  rows: CardRow[]
  notes: string[]
  /** One-sentence "why". */
  why: string
  /** Full explanation shown when the why is expanded. */
  detail: string
  sources: SourceId[]
}

export interface SetupWarning {
  id: string
  text: string
  sources: SourceId[]
}

export interface SetupResult {
  warnings: SetupWarning[]
  cards: SetupCard[]
}

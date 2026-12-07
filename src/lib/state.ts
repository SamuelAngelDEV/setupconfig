// App state: one object, saved to localStorage whenever it changes.

import { useCallback, useEffect, useState } from 'react'
import { load, save } from './storage'
import type { Baseline, CarSpec, Condition, FuelUnit } from '../types'

export interface SessionInfo {
  trackName: string | null
  trackPlace: string | null
  lat: number | null
  lon: number | null
  /** Session start in track-local time, "YYYY-MM-DDTHH:MM". */
  start: string
  minutes: string
  lapText: string
  fuelPerLapText: string
  fuelUnit: FuelUnit
  /** Driver's own pick; null means "use the forecast suggestion". */
  conditionOverride: Condition | null
}

export interface Settings {
  tempUnit: 'F' | 'C'
  precipUnit: 'in' | 'mm'
}

export interface AppState {
  onboarded: boolean
  garage: CarSpec[]
  activeCarId: string | null
  baselines: Record<string, Baseline>
  session: SessionInfo
  settings: Settings
}

/** Next full hour on this device's clock, e.g. "2026-12-02T14:00". */
export function nextFullHour(now = new Date()): string {
  const d = new Date(now)
  d.setMinutes(0, 0, 0)
  d.setHours(d.getHours() + 1)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`
}

const DEFAULT: AppState = {
  onboarded: false,
  garage: [],
  activeCarId: null,
  baselines: {},
  session: {
    trackName: null, trackPlace: null, lat: null, lon: null,
    start: nextFullHour(), minutes: '20', lapText: '', fuelPerLapText: '', fuelUnit: 'gal',
    conditionOverride: null,
  },
  settings: { tempUnit: 'F', precipUnit: 'in' },
}

export function emptyBaseline(car: CarSpec | null): Baseline {
  // Prefill the manufacturer minimum from the door-placard pressure when known.
  const placard = car ? Math.min(...[car.factoryColdPsi.front, car.factoryColdPsi.rear].filter((x): x is number => x !== null)) : NaN
  const p = Number.isFinite(placard) ? placard : null
  return {
    tireType: 'street', coldPsi: p, hotPsi: null, minPsi: p,
    adjustableSuspension: false, frontCamber: null, rearCamber: null,
    frontBar: null, rearBar: null, shockClicks: null,
    hasAdjustableWing: false, wingAngle: null,
  }
}

/**
 * A ready-to-use baseline for a completely stock car, so the driver doesn't
 * have to type anything. Facts about a stock car: street tires, nothing
 * adjustable, no aftermarket wing. Tire pressure comes from the car's factory
 * door-placard value when we have it; the hot target is a conservative +4 psi
 * estimate (clearly editable), since there is no factory "hot" number.
 * Returns the baseline plus whether the factory cold pressure was known.
 */
export function stockBaseline(car: CarSpec | null): { baseline: Baseline; coldKnown: boolean } {
  const front = car?.factoryColdPsi.front ?? null
  const rear = car?.factoryColdPsi.rear ?? null
  const cold = front ?? rear
  const coldKnown = cold !== null
  return {
    coldKnown,
    baseline: {
      tireType: 'street',
      coldPsi: cold,
      hotPsi: cold !== null ? cold + 4 : null,
      minPsi: cold,
      adjustableSuspension: false, frontCamber: null, rearCamber: null,
      frontBar: null, rearBar: null, shockClicks: null,
      hasAdjustableWing: false, wingAngle: null,
    },
  }
}

export function useAppState() {
  const [state, setState] = useState<AppState>(() => {
    const saved = load<Partial<AppState>>('state', {})
    // Merge so new fields added in later versions get defaults.
    const session = { ...DEFAULT.session, ...(saved.session ?? {}) }
    // A start time in the past is stale: move it to the next full hour.
    if (session.start < nextFullHour(new Date(Date.now() - 3600_000))) session.start = nextFullHour()
    return { ...DEFAULT, ...saved, session, settings: { ...DEFAULT.settings, ...(saved.settings ?? {}) } }
  })

  useEffect(() => {
    save('state', state)
  }, [state])

  const update = useCallback((fn: (s: AppState) => AppState) => setState(fn), [])
  return [state, update] as const
}

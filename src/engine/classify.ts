// Weather → condition classifier (pure function, no network).
// Thresholds live in src/config/conditions.ts and are APP DESIGN CHOICES.

import { CONDITION_THRESHOLDS as T } from '../config/conditions'
import type { Condition } from '../types'

export interface HourWeather {
  /** Local time at the track, "YYYY-MM-DDTHH:MM" (Open-Meteo timezone=auto). */
  time: string
  /** Precipitation in mm for that hour. */
  precipMm: number
  /** Precipitation probability, 0–100. */
  probabilityPct: number
}

/**
 * Suggests a condition for the hours of the session.
 * - Heavy: any hour with ≥ 2.5 mm AND ≥ 70 % probability.
 * - Dry:   wettest hour < 0.1 mm AND highest probability < 40 %.
 * - Damp:  everything else.
 * Returns null when there are no forecast hours for the session.
 */
export function classifyCondition(hours: HourWeather[]): Condition | null {
  if (hours.length === 0) return null
  const heavy = hours.some(
    (h) => h.precipMm >= T.heavyMinPrecipMm && h.probabilityPct >= T.heavyMinProbabilityPct,
  )
  if (heavy) return 'heavy'
  const maxPrecip = Math.max(...hours.map((h) => h.precipMm))
  const maxProb = Math.max(...hours.map((h) => h.probabilityPct))
  if (maxPrecip < T.dryMaxPrecipMm && maxProb < T.dryMaxProbabilityPct) return 'dry'
  return 'damp'
}

/** Picks the forecast hours that overlap [start, start + minutes). */
export function sessionHours(all: HourWeather[], startLocal: string, minutes: number): HourWeather[] {
  const start = toMinutes(startLocal)
  const end = start + minutes
  return all.filter((h) => {
    const t = toMinutes(h.time)
    return t + 60 > start && t < end
  })
}

/** "YYYY-MM-DDTHH:MM" → minutes since epoch, treating the string as UTC.
 *  Both sides of every comparison use the same track-local clock, so this is safe. */
function toMinutes(s: string): number {
  return Date.parse(`${s.slice(0, 16)}:00Z`) / 60000
}

/** Plain-language summary for the weather card, e.g. "Rain likely after 2 PM". */
export function rainSummary(hours: HourWeather[]): string {
  if (hours.length === 0) return 'No forecast for this session'
  const first = hours.find(
    (h) => h.precipMm >= T.dryMaxPrecipMm || h.probabilityPct >= T.dryMaxProbabilityPct,
  )
  if (!first) return 'Dry for the whole session'
  const likely = first.probabilityPct >= T.heavyMinProbabilityPct
  const when = hours.indexOf(first) === 0 ? 'from the start' : `after ${hourLabel(first.time)}`
  return `Rain ${likely ? 'likely' : 'possible'} ${when}`
}

export function hourLabel(time: string): string {
  const h = Number(time.slice(11, 13))
  const suffix = h < 12 ? 'AM' : 'PM'
  return `${h % 12 === 0 ? 12 : h % 12} ${suffix}`
}

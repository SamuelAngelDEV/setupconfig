// Input validation with friendly messages. Returns { field: message } for
// every problem; an empty object means the input is valid.

import type { Baseline } from '../types'
import { parseLapTime, toNumber } from './parse'

export type Errors = Record<string, string>

function range(errors: Errors, key: string, v: number | null, label: string, lo: number, hi: number, required = true) {
  if (v === null) {
    if (required) errors[key] = `Enter ${label}.`
    return
  }
  if (v < lo || v > hi) errors[key] = `${label[0].toUpperCase()}${label.slice(1)} should be between ${lo} and ${hi}.`
}

export function validateBaseline(b: Baseline): Errors {
  const e: Errors = {}
  range(e, 'coldPsi', b.coldPsi, 'a cold pressure', 5, 80)
  range(e, 'hotPsi', b.hotPsi, 'a hot pressure target', 5, 90)
  range(e, 'minPsi', b.minPsi, 'the manufacturer minimum pressure', 5, 80)
  if (b.adjustableSuspension) {
    range(e, 'frontCamber', b.frontCamber, 'front camber', -6, 3)
    range(e, 'rearCamber', b.rearCamber, 'rear camber', -6, 3)
    range(e, 'frontBar', b.frontBar, 'a front bar position', 1, 20)
    range(e, 'rearBar', b.rearBar, 'a rear bar position', 1, 20)
    range(e, 'shockClicks', b.shockClicks, 'shock clicks', 0, 60)
    for (const k of ['frontBar', 'rearBar', 'shockClicks'] as const) {
      const v = b[k]
      if (v !== null && !e[k] && !Number.isInteger(v)) e[k] = 'Use a whole number.'
    }
  }
  if (b.hasAdjustableWing) range(e, 'wingAngle', b.wingAngle, 'a wing angle', -5, 45)
  return e
}

export interface SessionErrors extends Errors {}

export function validateSession(s: { minutes: string; lapText: string; fuelPerLapText: string }): Errors {
  const e: Errors = {}
  const m = toNumber(s.minutes)
  if (m === null) e.minutes = 'Enter the session length in minutes.'
  else if (m < 1 || m > 1440) e.minutes = 'Session length should be between 1 and 1440 minutes.'
  if (s.lapText.trim() !== '' && parseLapTime(s.lapText) === null) e.lapText = 'Use 1:45.3 or 105.3 (seconds).'
  else if (s.lapText.trim() !== '' && (parseLapTime(s.lapText)! < 10 || parseLapTime(s.lapText)! > 3600)) e.lapText = 'Lap time should be between 10 seconds and 60 minutes.'
  if (s.fuelPerLapText.trim() !== '') {
    const f = toNumber(s.fuelPerLapText)
    if (f === null || f <= 0) e.fuelPerLapText = 'Enter fuel per lap as a positive number.'
    else if (f > 20) e.fuelPerLapText = 'That is a lot of fuel per lap. Check the value.'
  }
  return e
}

// Test plan, Test 3: fuel (5 cases). Hand math is in each comment.
// laps = ceil(session s ÷ lap s); fuel = (laps + 2) × per lap, rounded UP to 0.1.

import { describe, expect, it } from 'vitest'
import { computeSetup } from './rules'
import { MIATA, makeRecorder } from './testRecorder'
import { parseLapTime } from '../lib/parse'
import type { FuelUnit } from '../types'

const rec = makeRecorder()
const fuelRow = (minutes: number, lap: string, perLap: number, unit: FuelUnit) => {
  const cards = computeSetup({ drivetrain: 'RWD' }, MIATA, { condition: 'dry', sessionMinutes: minutes, lapSeconds: parseLapTime(lap), fuelPerLap: perLap, fuelUnit: unit }).cards
  return cards.find((c) => c.id === 'fuel')!.rows.find((r) => r.label === 'Fuel to add')?.before
}

const CASES: [string, number, string, number, FuelUnit, string][] = [
  // 1200 ÷ 105 = 11.43 → 12 laps; 14 × 0.30 = 4.2
  ['1. 20 min, 1:45.0, 0.30 gal → 4.2 gal', 20, '1:45.0', 0.30, 'gal', '4.2 gal'],
  // 1800 ÷ 120 = 15 exactly → 15 laps; 17 × 0.50 = 8.5
  ['2. 30 min, 2:00.0, 0.50 gal → 8.5 gal (whole laps)', 30, '2:00.0', 0.50, 'gal', '8.5 gal'],
  // 1500 ÷ 92.5 = 16.22 → 17 laps; 19 × 0.42 = 7.98 → round up → 8.0
  ['3. 25 min, 1:32.5, 0.42 gal → 8.0 gal (round up)', 25, '1:32.5', 0.42, 'gal', '8.0 gal'],
  // 900 ÷ 70 = 12.86 → 13 laps; 15 × 1.6 = 24.0
  ['4. 15 min, 1:10.0, 1.6 L → 24.0 L', 15, '1:10.0', 1.6, 'L', '24.0 L'],
  // 2700 ÷ 135.4 = 19.94 → 20 laps; 22 × 2.2 = 48.4 (JS gives 48.400000000000006; must not become 48.5)
  ['5. 45 min, 2:15.4, 2.2 L → 48.4 L (floating-point trap)', 45, '2:15.4', 2.2, 'L', '48.4 L'],
]

describe('Test 3: Fuel [Coach Dave Academy]', () => {
  for (const [name, min, lap, per, unit, expected] of CASES) {
    it(name, () => {
      const actual = fuelRow(min, lap, per, unit)
      rec(`${min} min, lap ${lap}, ${per} ${unit}/lap`, actual, expected)
      expect(actual).toBe(expected)
    })
  }
})

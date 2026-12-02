// Test helper: each test calls rec(inputs, actual, expected) so the report
// script can show what went in and what came out. One JSON file per test file.

import { afterAll, expect } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

type Rec = { inputs: string; output: string; expected: string }

export function makeRecorder() {
  const records: Record<string, Rec> = {}
  afterAll(() => {
    const dir = process.env.TEST_RECORDS_DIR
    if (!dir) return
    mkdirSync(dir, { recursive: true })
    const file = basename(expect.getState().testPath ?? 'unknown')
    writeFileSync(join(dir, `${file}.json`), JSON.stringify(records, null, 2))
  })
  return function rec(inputs: string, output: unknown, expected: unknown) {
    const name = expect.getState().currentTestName ?? 'unknown'
    const show = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v))
    records[name] = { inputs, output: show(output), expected: show(expected) }
  }
}

/** The "Miata example" from the test plan. */
export const MIATA = {
  tireType: '200tw' as const, coldPsi: 30, hotPsi: 36, minPsi: 26,
  adjustableSuspension: true, frontCamber: -2.5, rearCamber: -2.0,
  frontBar: 4, rearBar: 3, shockClicks: 8,
  hasAdjustableWing: false, wingAngle: null as number | null,
}
export const MIATA_SESSION = { sessionMinutes: 20, lapSeconds: 105.0, fuelPerLap: 0.3, fuelUnit: 'gal' as const }

// Tests for the SetupConfig rules engine, matching the FYEL test plan.
// Each test calls rec(...) with its inputs, the app's output and the expected
// value, so `npm run test:report` can write TEST_RESULTS.md.

import { afterAll, describe, expect, it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { computeSetup, fuelPlan } from './rules'
import { classifyCondition, sessionHours, type HourWeather } from './classify'
import { parseLapTime } from '../lib/parse'
import type { Baseline, Condition, Drivetrain, SetupCard, TodayInput } from '../types'

// ---- Recording for the report ----------------------------------------------
type Rec = { inputs: string; output: string; expected: string }
const records: Record<string, Rec> = {}
function rec(inputs: string, output: unknown, expected: unknown) {
  const name = expect.getState().currentTestName ?? 'unknown'
  const show = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v))
  records[name] = { inputs, output: show(output), expected: show(expected) }
}
afterAll(() => {
  if (process.env.TEST_REPORT_OUT) writeFileSync(process.env.TEST_REPORT_OUT, JSON.stringify(records, null, 2))
})

// ---- Fixtures ---------------------------------------------------------------
const baseline = (over: Partial<Baseline> = {}): Baseline => ({
  tireType: '200tw', coldPsi: 30, hotPsi: 36, minPsi: 29,
  adjustableSuspension: true, frontCamber: -2.5, rearCamber: -2.0,
  frontBar: 5, rearBar: 5, shockClicks: 8,
  hasAdjustableWing: true, wingAngle: 8,
  ...over,
})
const today = (condition: Condition, over: Partial<TodayInput> = {}): TodayInput => ({
  condition, sessionMinutes: 30, lapSeconds: 90, fuelPerLap: 0.5, fuelUnit: 'gal', ...over,
})
const run = (dt: Drivetrain, b: Baseline, c: Condition, t: Partial<TodayInput> = {}) =>
  computeSetup({ drivetrain: dt }, b, today(c, t))
const card = (cards: SetupCard[], id: SetupCard['id']) => {
  const c = cards.find((x) => x.id === id)
  if (!c) throw new Error(`no ${id} card`)
  return c
}
const row = (c: SetupCard, label: string) => {
  const r = c.rows.find((x) => x.label === label)
  if (!r) throw new Error(`no row ${label}`)
  return r
}
const num = (s: string) => Number(s.replace('−', '-').replace(/[^\d.-]/g, ''))

// ============================================================================
describe('1. All five cards', () => {
  it('wing + adjustable suspension in heavy rain shows Tire, Alignment, Suspension, Wing, Fuel', () => {
    const ids = run('RWD', baseline(), 'heavy').cards.map((c) => c.id)
    rec('RWD, wing + adjustable suspension, Heavy rain', ids, ['tire', 'alignment', 'suspension', 'wing', 'fuel'])
    expect(ids).toEqual(['tire', 'alignment', 'suspension', 'wing', 'fuel'])
  })
})

describe('2. Card hiding', () => {
  it('no wing → no Wing card', () => {
    const ids = run('RWD', baseline({ hasAdjustableWing: false }), 'heavy').cards.map((c) => c.id)
    rec('No adjustable wing, Heavy rain', ids, 'no "wing" card')
    expect(ids).not.toContain('wing')
  })
  it('no adjustable suspension → no Alignment or Suspension cards', () => {
    const ids = run('RWD', baseline({ adjustableSuspension: false }), 'heavy').cards.map((c) => c.id)
    rec('Adjustable suspension off, Heavy rain', ids, ['tire', 'wing', 'fuel'])
    expect(ids).toEqual(['tire', 'wing', 'fuel'])
  })
})

describe('3. Rule accuracy (10 cases)', () => {
  it('[GRM/SS] FWD in the wet softens the front (driven) bar more: front 5→3, rear 5→4', () => {
    const s = card(run('FWD', baseline(), 'damp').cards, 'suspension')
    const out = `front ${row(s, 'Front bar').after}, rear ${row(s, 'Rear bar').after}`
    rec('FWD, bars 5/5, Damp', out, 'front 3, rear 4')
    expect(out).toBe('front 3, rear 4')
  })
  it('[GRM/SS] RWD in the wet softens the rear (driven) bar more: front 5→4, rear 5→3', () => {
    const s = card(run('RWD', baseline(), 'heavy').cards, 'suspension')
    const out = `front ${row(s, 'Front bar').after}, rear ${row(s, 'Rear bar').after}`
    rec('RWD, bars 5/5, Heavy', out, 'front 4, rear 3')
    expect(out).toBe('front 4, rear 3')
  })
  it('[GRM/SS] AWD softens both bars by 1; a bar already at 1 stays at 1 with a note', () => {
    const s = card(run('AWD', baseline({ frontBar: 4, rearBar: 1 }), 'damp').cards, 'suspension')
    const out = { front: row(s, 'Front bar').after, rear: row(s, 'Rear bar').after ?? row(s, 'Rear bar').before, note: s.notes[0] }
    const exp = { front: '3', rear: '1', note: 'Rear bar is already at its softest setting (1).' }
    rec('AWD, bars 4/1, Damp', out, exp)
    expect(out).toEqual(exp)
  })
  it('[HPA] heavy rain camber −2.5° → −1.5° to −1.0°', () => {
    const a = card(run('RWD', baseline(), 'heavy').cards, 'alignment')
    const out = `${row(a, 'Front camber').before} → ${row(a, 'Front camber').after}`
    rec('Front camber −2.5°, Heavy', out, '−2.5° → −1.5° to −1.0°')
    expect(out).toBe('−2.5° → −1.5° to −1.0°')
    expect(a.status).toBe('CHANGE')
  })
  it('[HPA] damp track keeps camber unchanged (change is for a very wet track)', () => {
    const a = card(run('RWD', baseline(), 'damp').cards, 'alignment')
    const out = { status: a.status, front: row(a, 'Front camber'), why: a.why }
    rec('Camber −2.5°/−2.0°, Damp', out, 'KEEP, no "after" value, why mentions very wet track')
    expect(a.status).toBe('KEEP')
    expect(row(a, 'Front camber').after).toBeUndefined()
    expect(a.why).toBe('The 1–1.5° camber change is for a very wet track, not a damp one.')
  })
  it('[HPA] heavy rain never makes camber positive: −1.2° → −0.2° to 0.0°, +0.5° kept', () => {
    const a = card(run('RWD', baseline({ frontCamber: -1.2, rearCamber: 0.5 }), 'heavy').cards, 'alignment')
    const out = { front: row(a, 'Front camber').after, rear: row(a, 'Rear camber') }
    rec('Front −1.2°, rear +0.5°, Heavy', out, { front: '−0.2° to 0.0°', rear: { label: 'Rear camber', before: '0.5°' } })
    expect(out.front).toBe('−0.2° to 0.0°')
    expect(out.rear).toEqual({ label: 'Rear camber', before: '0.5°' })
  })
  it('[GRM/SS] springs soften only in heavy rain; damp says "Keep normal"', () => {
    const heavy = row(card(run('RWD', baseline(), 'heavy').cards, 'suspension'), 'Springs').after
    const damp = row(card(run('RWD', baseline(), 'damp').cards, 'suspension'), 'Springs')
    const out = { heavy, damp: damp.after ?? damp.before }
    const exp = { heavy: 'Softer, only if heavy rain is certain all session', damp: 'Keep normal' }
    rec('Springs, Heavy vs Damp', out, exp)
    expect(out).toEqual(exp)
  })
  it('[GRM/SS/PPT] wet tire card is CHECK and states the guides disagree', () => {
    const t = card(run('RWD', baseline(), 'damp').cards, 'tire')
    const exp = 'The guides disagree. One says tires heat less in the wet, so plan for a smaller pressure rise; another says raise the cold pressure. Start from normal pressure, measure hot after the first few laps, and adjust toward the hot target.'
    rec('Cold 30 / hot 36 psi, Damp', { status: t.status, headline: t.headline, detail: t.detail }, { status: 'CHECK', detail: exp })
    expect(t.status).toBe('CHECK')
    expect(t.headline).toBe('Start at 30 psi cold, check hot after 2–3 laps, target 36 psi')
    expect(t.detail).toBe(exp)
    expect(t.sources).toEqual(['GRM', 'SS', 'PPT'])
  })
  it('[PPT] dry tire card is KEEP: "Cold 30 psi, hot target 36 psi"', () => {
    const t = card(run('RWD', baseline(), 'dry').cards, 'tire')
    rec('Cold 30 / hot 36 psi, Dry', `${t.status}: ${t.headline}`, 'KEEP: Cold 30 psi, hot target 36 psi')
    expect(`${t.status}: ${t.headline}`).toBe('KEEP: Cold 30 psi, hot target 36 psi')
    expect(t.why).toContain('4–12 psi')
  })
  it('[GRM/SS] wing: damp "Increase from 8.0°", heavy adds "toward your max-downforce setting"', () => {
    const damp = card(run('RWD', baseline(), 'damp').cards, 'wing').headline
    const heavy = card(run('RWD', baseline(), 'heavy').cards, 'wing').headline
    const exp = { damp: 'Increase from 8.0°', heavy: 'Increase from 8.0° toward your max-downforce setting' }
    rec('Wing 8°, Damp vs Heavy', { damp, heavy }, exp)
    expect({ damp, heavy }).toEqual(exp)
  })
})

describe('4. Direction: dry → heavy for three cars', () => {
  for (const dt of ['FWD', 'RWD', 'AWD'] as const) {
    it(`${dt}: every changed setting moves the right way (softer bars/shocks, less negative camber, more wing)`, () => {
      const b = baseline({ frontBar: 4, rearBar: 4, shockClicks: 6, frontCamber: -3.0, rearCamber: -2.0 })
      const dry = run(dt, b, 'dry').cards
      const wet = run(dt, b, 'heavy').cards
      const s = card(wet, 'suspension')
      const a = card(wet, 'alignment')
      const after = (c: SetupCard, l: string) => num(row(c, l).after ?? row(c, l).before)
      const checks = {
        dryAllKeep: dry.filter((c) => c.id !== 'fuel').every((c) => c.status === 'KEEP'),
        frontBarSofter: after(s, 'Front bar') < 4,
        rearBarSofter: after(s, 'Rear bar') < 4,
        shocksSofter: after(s, 'Shocks (clicks from soft)') < 6,
        frontCamberLessNegative: num(row(a, 'Front camber').after!.split(' to ')[0]) > -3.0,
        rearCamberLessNegative: num(row(a, 'Rear camber').after!.split(' to ')[0]) > -2.0,
        wingMore: card(wet, 'wing').headline.startsWith('Increase'),
      }
      rec(`${dt}, bars 4/4, shocks 6, camber −3.0/−2.0, wing 8°, Dry → Heavy`, checks, 'all true')
      expect(Object.values(checks).every(Boolean)).toBe(true)
    })
  }
})

describe('5. Fuel (hand-computed)', () => {
  it('[CDA] 30 min, 90 s laps, 0.5 gal/lap → 20 laps, 11.0 gal', () => {
    // 30×60 / 90 = 20 laps exactly. (20 + 2) × 0.5 = 11.0 gal.
    const out = fuelPlan(30, 90, 0.5)
    rec('30 min, lap 90 s, 0.5 gal/lap', out, { laps: 20, fuel: 11 })
    expect(out).toEqual({ laps: 20, fuel: 11 })
  })
  it('[CDA] spec example: 35 min, 100 s laps, 0.45 gal/lap → "21 laps + 2 extra × 0.45 gal = 10.4 gal"', () => {
    // 35×60 / 100 = 21 laps. (21 + 2) × 0.45 = 10.35 → rounded UP to 10.4 gal.
    const f = card(run('RWD', baseline(), 'dry', { sessionMinutes: 35, lapSeconds: 100, fuelPerLap: 0.45 }).cards, 'fuel')
    rec('35 min, lap 100 s, 0.45 gal/lap', f.headline, '21 laps + 2 extra × 0.45 gal = 10.4 gal')
    expect(f.headline).toBe('21 laps + 2 extra × 0.45 gal = 10.4 gal')
  })
  it('[CDA] non-whole laps: 20 min, lap "1:45.3", 0.45 gal/lap → 12 laps, 6.3 gal', () => {
    // 1:45.3 = 105.3 s. 1200 / 105.3 = 11.40 → 12 laps. (12 + 2) × 0.45 = 6.3 gal.
    const out = fuelPlan(20, parseLapTime('1:45.3')!, 0.45)
    rec('20 min, lap 1:45.3, 0.45 gal/lap', out, { laps: 12, fuel: 6.3 })
    expect(out).toEqual({ laps: 12, fuel: 6.3 })
  })
  it('[CDA] liters: 25 min, lap 2:03.5, 1.7 L/lap → 13 laps, 25.5 L', () => {
    // 2:03.5 = 123.5 s. 1500 / 123.5 = 12.15 → 13 laps. (13 + 2) × 1.7 = 25.5 L.
    const f = card(run('RWD', baseline(), 'dry', { sessionMinutes: 25, lapSeconds: 123.5, fuelPerLap: 1.7, fuelUnit: 'L' }).cards, 'fuel')
    rec('25 min, lap 2:03.5, 1.7 L/lap', f.headline, '13 laps + 2 extra × 1.7 L = 25.5 L')
    expect(f.headline).toBe('13 laps + 2 extra × 1.7 L = 25.5 L')
  })
  it('[CDA] round-up: 15 min, 95 s laps, 0.33 gal/lap → 10 laps, 4.0 gal', () => {
    // 900 / 95 = 9.47 → 10 laps. (10 + 2) × 0.33 = 3.96 → rounded UP to 4.0 gal.
    const out = fuelPlan(15, 95, 0.33)
    rec('15 min, lap 95 s, 0.33 gal/lap', out, { laps: 10, fuel: 4 })
    expect(out).toEqual({ laps: 10, fuel: 4 })
  })
})

describe('6. Safety', () => {
  it('baseline cold pressure below the manufacturer minimum → recommended cold = minimum', () => {
    const t = card(run('RWD', baseline({ coldPsi: 26, minPsi: 29 }), 'dry').cards, 'tire')
    const r = row(t, 'Cold pressure')
    rec('Cold 26 psi, minimum 29 psi, Dry', { before: r.before, after: r.after, headline: t.headline }, { after: '29 psi' })
    expect(r.after).toBe('29 psi')
    expect(t.headline).toBe('Cold 29 psi, hot target 36 psi')
    expect(t.notes[0]).toContain('below the manufacturer minimum')
  })
  it('[APP] slicks in damp or heavy rain show the slick safety banner; dry does not', () => {
    const wet = run('RWD', baseline({ tireType: 'slick' }), 'damp').warnings.map((w) => w.text)
    const dry = run('RWD', baseline({ tireType: 'slick' }), 'dry').warnings
    rec('Slick tires, Damp vs Dry', { damp: wet, dry: dry.length }, { damp: ['Slicks have no tread…'], dry: 0 })
    expect(wet).toEqual(['Slicks have no tread to clear water. Check your series rules and use rain tires if you can.'])
    expect(dry).toHaveLength(0)
  })
})

describe('7. Weather → condition classifier (app thresholds)', () => {
  const h = (precipMm: number, probabilityPct: number, hour = 14): HourWeather =>
    ({ time: `2026-12-02T${String(hour).padStart(2, '0')}:00`, precipMm, probabilityPct })
  const cases: [string, HourWeather[], Condition | null][] = [
    ['all hours 0 mm and 10 % → dry', [h(0, 10), h(0, 20)], 'dry'],
    ['0.09 mm and 39 % → dry (both just under)', [h(0.09, 39)], 'dry'],
    ['0.1 mm (at the dry limit) → damp', [h(0.1, 10)], 'damp'],
    ['0 mm but 40 % chance → damp', [h(0, 40)], 'damp'],
    ['2.5 mm and 70 % in one hour → heavy', [h(0, 10), h(2.5, 70)], 'heavy'],
    ['3 mm but only 60 % → damp (not heavy)', [h(3, 60)], 'damp'],
    ['no forecast hours → null (driver picks)', [], null],
  ]
  for (const [name, hours, exp] of cases) {
    it(name, () => {
      const out = classifyCondition(hours)
      rec(hours.map((x) => `${x.precipMm} mm/${x.probabilityPct}%`).join(', ') || '(none)', out, exp)
      expect(out).toBe(exp)
    })
  }
  it('session window picks the hours that overlap the session', () => {
    const all = [h(0, 0, 13), h(0, 0, 14), h(0, 0, 15), h(0, 0, 16)]
    const out = sessionHours(all, '2026-12-02T14:30', 60).map((x) => x.time.slice(11))
    rec('Start 14:30, 60 min', out, ['14:00', '15:00'])
    expect(out).toEqual(['14:00', '15:00'])
  })
})

describe('8. Lap-time input', () => {
  it('accepts "1:45.3" and "105.3", rejects bad input', () => {
    const out = ['1:45.3', '105.3', '1:75', 'abc', '0'].map((s) => parseLapTime(s))
    rec('"1:45.3", "105.3", "1:75", "abc", "0"', out, [105.3, 105.3, null, null, null])
    expect(out).toEqual([105.3, 105.3, null, null, null])
  })
})

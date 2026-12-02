// Test plan, Test 1: rule accuracy (10 cases). Each name carries its number and source.
// Expected values come from the setup rules and hand math in the test plan.

import { describe, expect, it } from 'vitest'
import { computeSetup } from './rules'
import { MIATA, MIATA_SESSION, makeRecorder } from './testRecorder'
import type { Baseline, Condition, Drivetrain, SetupCard } from '../types'

const rec = makeRecorder()

const run = (c: Condition, over: Partial<Baseline> = {}, dt: Drivetrain = 'RWD') =>
  computeSetup({ drivetrain: dt }, { ...MIATA, ...over }, { condition: c, ...MIATA_SESSION })
const card = (cards: SetupCard[], id: SetupCard['id']) => cards.find((x) => x.id === id)
const row = (c: SetupCard | undefined, label: string) => c?.rows.find((r) => r.label === label)
/** "−1.5° to −1.0°" → [-1.5, -1.0]; "4" → [4] */
const nums = (s: string | undefined) => (s ?? '').replace(/−/g, '-').match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
const text = (c: SetupCard | undefined) => c ? [c.headline, c.why, c.detail, ...c.notes].join(' ') : ''

describe('Test 1: Rule accuracy', () => {
  it('1. [HP Academy] Miata, Heavy rain: camber front −2.5 → −1.5 to −1.0, rear −2.0 → −1.0 to −0.5', () => {
    const a = card(run('heavy').cards, 'alignment')
    const actual = { front: nums(row(a, 'Front camber')?.after), rear: nums(row(a, 'Rear camber')?.after) }
    const expected = { front: [-1.5, -1.0], rear: [-1.0, -0.5] }
    rec('RWD Miata, camber −2.5/−2.0, Heavy', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('2. [GRM / Suspension Secrets] FWD, Damp: front bar 4 → 2, rear bar 3 → 2', () => {
    const s = card(run('damp', {}, 'FWD').cards, 'suspension')
    const actual = { front: nums(row(s, 'Front bar')?.after)[0], rear: nums(row(s, 'Rear bar')?.after)[0] }
    const expected = { front: 2, rear: 2 }
    rec('FWD, bars 4/3, Damp', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('3. [GRM / Suspension Secrets] RWD, Damp: rear bar 3 → 1, front bar 4 → 3', () => {
    const s = card(run('damp').cards, 'suspension')
    const actual = { front: nums(row(s, 'Front bar')?.after)[0], rear: nums(row(s, 'Rear bar')?.after)[0] }
    const expected = { front: 3, rear: 1 }
    rec('RWD, bars 4/3, Damp', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('4. [GRM / Suspension Secrets] AWD, Damp: front 4 → 3, rear 3 → 2', () => {
    const s = card(run('damp', {}, 'AWD').cards, 'suspension')
    const actual = { front: nums(row(s, 'Front bar')?.after)[0], rear: nums(row(s, 'Rear bar')?.after)[0] }
    const expected = { front: 3, rear: 2 }
    rec('AWD, bars 4/3, Damp', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('5. [HP Academy] Miata, Damp: camber unchanged −2.5 / −2.0, status KEEP', () => {
    const a = card(run('damp').cards, 'alignment')
    const actual = {
      status: a?.status,
      front: nums(row(a, 'Front camber')?.before)[0], rear: nums(row(a, 'Rear camber')?.before)[0],
      changed: !!(row(a, 'Front camber')?.after || row(a, 'Rear camber')?.after),
    }
    const expected = { status: 'KEEP', front: -2.5, rear: -2.0, changed: false }
    rec('RWD Miata, camber −2.5/−2.0, Damp', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('6. [GRM / Suspension Secrets] springs: Damp "keep normal", Heavy "softer, only if heavy rain is certain"', () => {
    const springs = (c: Condition) => {
      const r = row(card(run(c).cards, 'suspension'), 'Springs')
      return (r?.after ?? r?.before ?? '').toLowerCase()
    }
    const actual = { damp: springs('damp'), heavy: springs('heavy') }
    rec('RWD Miata, Damp vs Heavy', actual, { damp: 'keep normal', heavy: 'softer, only if heavy rain is certain…' })
    expect(actual.damp).toBe('keep normal')
    expect(actual.heavy.startsWith('softer, only if heavy rain is certain')).toBe(true)
  })

  it('7. [GRM / SS / Performance Plus Tire] Heavy: tire CHECK, cold 30 psi, guides disagree, check after 2–3 laps', () => {
    const t = card(run('heavy').cards, 'tire')
    const tx = text(t)
    const actual = {
      status: t?.status, cold: nums(row(t, 'Cold pressure')?.after ?? row(t, 'Cold pressure')?.before)[0],
      saysDisagree: /guides disagree/i.test(tx), saysCheck2to3Laps: /check.*2–3 laps/i.test(tx),
    }
    const expected = { status: 'CHECK', cold: 30, saysDisagree: true, saysCheck2to3Laps: true }
    rec('RWD Miata, cold 30 / hot 36 / min 26, Heavy', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('8. [Performance Plus Tire] Dry: tire KEEP, cold 30, hot target 36, mentions 4–12 psi rise', () => {
    const t = card(run('dry').cards, 'tire')
    const actual = {
      status: t?.status, cold: nums(row(t, 'Cold pressure')?.before)[0], hot: nums(row(t, 'Hot target')?.before)[0],
      mentions4to12: /4–12 psi/.test(text(t)),
    }
    const expected = { status: 'KEEP', cold: 30, hot: 36, mentions4to12: true }
    rec('RWD Miata, cold 30 / hot 36, Dry', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('9. [GRM / Suspension Secrets] wing 8°: Dry KEEP 8°, Heavy CHANGE "increase from 8°"', () => {
    const w = (c: Condition) => card(run(c, { hasAdjustableWing: true, wingAngle: 8 }).cards, 'wing')
    const dry = w('dry'); const heavy = w('heavy')
    const actual = {
      dry: { status: dry?.status, angle: nums(row(dry, 'Wing angle')?.before)[0] },
      heavy: { status: heavy?.status, increaseFrom8: /increase from 8(\.0)?°/i.test(heavy?.headline ?? '') },
    }
    const expected = { dry: { status: 'KEEP', angle: 8 }, heavy: { status: 'CHANGE', increaseFrom8: true } }
    rec('Miata + wing 8°, Dry vs Heavy', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('10. [Safety rule] cold 24 psi below the 26 minimum, Dry: recommended cold = 26 psi, note shown', () => {
    const t = card(run('dry', { coldPsi: 24 }).cards, 'tire')
    const r = row(t, 'Cold pressure')
    const recommended = nums(r?.after ?? r?.before)[0]
    const actual = { recommended, noteShown: (t?.notes.length ?? 0) > 0, neverBelowMin: recommended >= 26 }
    const expected = { recommended: 26, noteShown: true, neverBelowMin: true }
    rec('Cold 24, minimum 26, Dry', actual, expected)
    expect(actual).toEqual(expected)
  })
})

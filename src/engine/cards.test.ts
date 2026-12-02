// Test plan, Test 4: which cards are shown.

import { describe, expect, it } from 'vitest'
import { computeSetup } from './rules'
import { MIATA, MIATA_SESSION, makeRecorder } from './testRecorder'
import type { Baseline, Condition } from '../types'

const rec = makeRecorder()
const run = (c: Condition, over: Partial<Baseline> = {}) =>
  computeSetup({ drivetrain: 'RWD' }, { ...MIATA, ...over }, { condition: c, ...MIATA_SESSION })

describe('Test 4: Card display', () => {
  it('1. Miata with a wing, Heavy → exactly 5 cards: Tire, Alignment, Suspension, Wing, Fuel', () => {
    const titles = run('heavy', { hasAdjustableWing: true, wingAngle: 8 }).cards.map((c) => c.title)
    const expected = ['Tire pressure', 'Alignment', 'Suspension', 'Wing', 'Fuel']
    rec('Miata + wing 8°, Heavy', titles, expected)
    expect(titles).toEqual(expected)
  })

  it('2. Miata (no wing), Heavy → 4 cards, no Wing card', () => {
    const titles = run('heavy').cards.map((c) => c.title)
    const expected = ['Tire pressure', 'Alignment', 'Suspension', 'Fuel']
    rec('Miata, no wing, Heavy', titles, expected)
    expect(titles).toEqual(expected)
  })

  it('3. Adjustable suspension = no → only Tire and Fuel (plus Wing if it has one)', () => {
    const noWing = run('heavy', { adjustableSuspension: false }).cards.map((c) => c.title)
    const withWing = run('heavy', { adjustableSuspension: false, hasAdjustableWing: true, wingAngle: 8 }).cards.map((c) => c.title)
    const actual = { noWing, withWing }
    const expected = { noWing: ['Tire pressure', 'Fuel'], withWing: ['Tire pressure', 'Wing', 'Fuel'] }
    rec('Miata, adjustable suspension off, Heavy; with and without wing', actual, expected)
    expect(actual).toEqual(expected)
  })

  it('4. [App safety note] Slick tires + Heavy → slick-tire warning shown', () => {
    const warnings = run('heavy', { tireType: 'slick' }).warnings
    const shown = warnings.some((w) => /slick/i.test(w.text))
    rec('Miata on slicks, Heavy', warnings.map((w) => w.text), 'a warning about slicks')
    expect(shown).toBe(true)
  })
})

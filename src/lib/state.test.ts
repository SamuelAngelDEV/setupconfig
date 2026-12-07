// Tests for the stock-car baseline preset.

import { describe, expect, it } from 'vitest'
import { stockBaseline } from './state'
import { validateBaseline } from './validate'
import type { CarSpec } from '../types'

const baseCar: CarSpec = {
  id: 'x', make: 'Test', model: 'Car', generation: 'G', years: '2020',
  curbWeightLb: null, frontWeightPct: null, drivetrain: 'RWD',
  lengthIn: null, widthIn: null, heightIn: null, wheelbaseIn: null, frontTrackIn: null, rearTrackIn: null,
  powerHp: null, torqueLbFt: null,
  factoryTireSize: { front: null, rear: null }, factoryColdPsi: { front: null, rear: null },
  hasFactoryWing: null, sources: {}, origin: 'database',
}

describe('stockBaseline', () => {
  it('is street tires, nothing adjustable, no wing', () => {
    const { baseline } = stockBaseline({ ...baseCar, factoryColdPsi: { front: 32, rear: 30 } })
    expect(baseline.tireType).toBe('street')
    expect(baseline.adjustableSuspension).toBe(false)
    expect(baseline.hasAdjustableWing).toBe(false)
  })

  it('uses the factory cold pressure and a +4 psi hot estimate when known', () => {
    const { baseline, coldKnown } = stockBaseline({ ...baseCar, factoryColdPsi: { front: 32, rear: 30 } })
    expect(coldKnown).toBe(true)
    expect(baseline.coldPsi).toBe(32)
    expect(baseline.minPsi).toBe(32)
    expect(baseline.hotPsi).toBe(36)
    // A complete stock baseline must be valid with no further input.
    expect(validateBaseline(baseline)).toEqual({})
  })

  it('leaves pressures null and flags coldKnown=false when the factory value is unknown', () => {
    const { baseline, coldKnown } = stockBaseline(baseCar)
    expect(coldKnown).toBe(false)
    expect(baseline.coldPsi).toBeNull()
    expect(baseline.hotPsi).toBeNull()
    // Without a pressure the driver must still supply one, so it should not validate.
    expect(Object.keys(validateBaseline(baseline)).length).toBeGreaterThan(0)
  })
})

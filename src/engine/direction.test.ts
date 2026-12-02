// Test plan, Test 2: wet changes go the right way. 3 cars × 5 settings = 15 checks.
// Each car: adjustable suspension + wing 8°, camber −2.5/−2.0, bars 4/3, shocks 8. Dry vs Heavy rain.

import { describe, expect, it } from 'vitest'
import { computeSetup } from './rules'
import { MIATA, MIATA_SESSION, makeRecorder } from './testRecorder'
import type { Baseline, Condition, Drivetrain, SetupCard } from '../types'

const rec = makeRecorder()
const B: Baseline = { ...MIATA, hasAdjustableWing: true, wingAngle: 8 }
const run = (dt: Drivetrain, c: Condition) => computeSetup({ drivetrain: dt }, B, { condition: c, ...MIATA_SESSION })
const row = (cards: SetupCard[], id: string, label: string) => cards.find((x) => x.id === id)?.rows.find((r) => r.label === label)
const nums = (s: string | undefined) => (s ?? '').replace(/−/g, '-').match(/-?\d+(\.\d+)?/g)?.map(Number) ?? []
/** The value the driver should run: the "after" if there is one, else "before". */
const val = (cards: SetupCard[], id: string, label: string) => { const r = row(cards, id, label); return nums(r?.after ?? r?.before) }

for (const dt of ['FWD', 'RWD', 'AWD'] as const) {
  describe(`Test 2: Direction, ${dt}, Dry vs Heavy`, () => {
    const dry = run(dt, 'dry').cards
    const wet = run(dt, 'heavy').cards

    it(`${dt}: sway bars softer or equal, driven end softened at least as much`, () => {
      const d = { f: val(dry, 'suspension', 'Front bar')[0], r: val(dry, 'suspension', 'Rear bar')[0] }
      const w = { f: val(wet, 'suspension', 'Front bar')[0], r: val(wet, 'suspension', 'Rear bar')[0] }
      const df = d.f - w.f; const dr = d.r - w.r
      const drivenOk = dt === 'FWD' ? df >= dr : dt === 'RWD' ? dr >= df : true
      const actual = { dry: d, heavy: w, neverStiffer: w.f <= d.f && w.r <= d.r, drivenEndAtLeastAsMuch: drivenOk }
      rec(`${dt}, bars 4/3`, actual, 'neverStiffer and drivenEndAtLeastAsMuch both true')
      expect(actual.neverStiffer && actual.drivenEndAtLeastAsMuch).toBe(true)
    })

    it(`${dt}: shocks softer`, () => {
      const d = val(dry, 'suspension', 'Shocks (clicks from soft)')[0]
      const w = val(wet, 'suspension', 'Shocks (clicks from soft)')[0]
      rec(`${dt}, shocks 8`, { dry: d, heavy: w }, 'heavy < dry')
      expect(w).toBeLessThan(d)
    })

    it(`${dt}: camber less negative but never positive`, () => {
      const d = [val(dry, 'alignment', 'Front camber'), val(dry, 'alignment', 'Rear camber')]
      const w = [val(wet, 'alignment', 'Front camber'), val(wet, 'alignment', 'Rear camber')]
      // Heavy gives a range: every value in it must be closer to 0 than dry and ≤ 0.
      const ok = w.every((range, i) => range.length > 0 && range.every((x) => x > d[i][0] && x <= 0))
      rec(`${dt}, camber −2.5/−2.0`, { dry: d.map((x) => x[0]), heavy: w }, 'every heavy value > dry value and ≤ 0')
      expect(ok).toBe(true)
    })

    it(`${dt}: wing angle goes up`, () => {
      const dWing = row(dry, 'wing', 'Wing angle'); const wWing = row(wet, 'wing', 'Wing angle')
      const wingCard = wet.find((c) => c.id === 'wing')
      const ok = !dWing?.after && wingCard?.status === 'CHANGE' && /^More/.test(wWing?.after ?? '') && /increase from 8/i.test(wingCard?.headline ?? '')
      rec(`${dt}, wing 8°`, { dry: dWing, heavy: wWing, headline: wingCard?.headline }, 'dry kept at 8°; heavy CHANGE "Increase from 8.0°…", after "More…"')
      expect(ok).toBe(true)
    })

    it(`${dt}: tire pressure never below the minimum (26 psi)`, () => {
      const d = val(dry, 'tire', 'Cold pressure')[0]; const w = val(wet, 'tire', 'Cold pressure')[0]
      rec(`${dt}, cold 30, min 26`, { dry: d, heavy: w }, 'both ≥ 26')
      expect(d >= 26 && w >= 26).toBe(true)
    })
  })
}

// Screen 4: About. What the app does, where every rule comes from, credits.

import { SETUP_SOURCES } from '../data/sources'
import { CONDITION_THRESHOLDS as T } from '../config/conditions'
import { FUEL_RESERVE_LAPS, STEPS, TYPICAL_RISE_PSI, WET_CAMBER_LESS_DEG } from '../engine/rules'
import { Panel, Screen } from '../components/ui'

export function About() {
  return (
    <Screen title="About" subtitle="SetupConfig: what to change today, and why.">
      <Panel className="mb-4">
        <h2 className="mb-2 font-bold">What it does</h2>
        <p className="text-sm leading-relaxed">
          You save your car and your normal dry setup once. On race day you pick the track and session time. The app reads the
          forecast, suggests Dry, Damp or Heavy rain, and turns a short list of published setup rules into a checklist: tire pressure,
          alignment, suspension, wing and fuel. Every suggestion comes from the guides below. Car specs are shown for reference only;
          no rule uses them.
        </p>
      </Panel>

      <Panel className="mb-4">
        <h2 className="mb-2 font-bold">Setup guides the rules come from</h2>
        <ul className="space-y-3">
          {Object.values(SETUP_SOURCES).map((s) => (
            <li key={s.id} id={`src-${s.id}`}>
              <p className="font-semibold">
                {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-accent underline-offset-4">{s.name}</a> : s.name}
                <span className="ml-2 text-xs text-muted">[{s.short}]</span>
              </p>
              <p className="text-sm text-muted">{s.covers}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Links go to each publisher's home page.</p>
      </Panel>

      <Panel className="mb-4">
        <h2 className="mb-2 font-bold">Numbers used by the rules</h2>
        <dl className="num grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted">Typical cold → hot rise (PPT)</dt><dd>{TYPICAL_RISE_PSI[0]}–{TYPICAL_RISE_PSI[1]} psi</dd>
          <dt className="text-muted">Less negative camber, heavy rain (HPA)</dt><dd>{WET_CAMBER_LESS_DEG[0].toFixed(1)}–{WET_CAMBER_LESS_DEG[1].toFixed(1)}°</dd>
          <dt className="text-muted">Fuel reserve (CDA)</dt><dd>{FUEL_RESERVE_LAPS} laps</dd>
          <dt className="text-muted">Bar steps, driven / other end*</dt><dd>{STEPS.drivenBar} / {STEPS.otherBar}</dd>
          <dt className="text-muted">Shock steps softer*</dt><dd>{STEPS.shocks} clicks</dd>
        </dl>
        <p className="mt-2 text-xs text-muted">* The guides say "softer" without a number. These step sizes are app choices.</p>
      </Panel>

      <Panel className="mb-4">
        <h2 className="mb-2 font-bold">How the forecast becomes a condition</h2>
        <p className="mb-2 text-xs text-muted">These cut-offs are app design choices, not from the guides. You can always override.</p>
        <ul className="num space-y-1 text-sm">
          <li><b>Heavy rain</b>: any session hour with ≥ {T.heavyMinPrecipMm} mm of rain AND ≥ {T.heavyMinProbabilityPct}% chance.</li>
          <li><b>Dry</b>: every session hour under {T.dryMaxPrecipMm} mm and under {T.dryMaxProbabilityPct}% chance.</li>
          <li><b>Damp</b>: anything in between.</li>
        </ul>
      </Panel>

      <Panel className="mb-4">
        <h2 className="mb-2 font-bold">Data credits</h2>
        <ul className="space-y-2 text-sm">
          <li>
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">Weather data by Open-Meteo.com</a>
            {' '}(<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>). Forecast and place search.
          </li>
          <li>
            Make and model lists from the <a href="https://vpic.nhtsa.dot.gov/api/" target="_blank" rel="noreferrer" className="underline">NHTSA vPIC API</a> (U.S. Department of Transportation).
          </li>
          <li>Car specs from each manufacturer's published spec sheets. Every number links to its source; "—" means not verified.</li>
          <li>
            3D car model: "Ferrari 458 Italia" by{' '}
            <a href="https://sketchfab.com/vicent091036" target="_blank" rel="noreferrer" className="underline">vicent091036</a>
            {' '}(via the <a href="https://github.com/mrdoob/three.js" target="_blank" rel="noreferrer" className="underline">three.js</a> examples), shown for illustration and auto-scaled to each car's real dimensions.
          </li>
        </ul>
      </Panel>

      <Panel className="mb-4">
        <h2 className="mb-2 font-bold">Please read</h2>
        <p className="text-sm leading-relaxed">
          Suggestions only, based on published setup guides. Always follow your car and tire manufacturer's guidance. The app never
          suggests a tire pressure below the minimum you enter.
        </p>
      </Panel>

      <p className="text-center text-sm text-muted">Built by Samuel Angel for FYEL Section 09 with help from AI coding tools.</p>
    </Screen>
  )
}

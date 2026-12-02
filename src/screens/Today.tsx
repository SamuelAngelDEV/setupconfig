// Screen 2: Today. Track, session time, live weather, condition and fuel inputs.

import { useEffect, useRef, useState } from 'react'
import { TRACKS } from '../data/tracks'
import { CONDITION_THRESHOLDS } from '../config/conditions'
import { hourLabel, rainSummary, sessionHours } from '../engine/classify'
import { fmtPrecip, fmtTemp, fmtWind, searchPlaces, weatherLabel, type Forecast, type Place } from '../lib/weather'
import { validateSession } from '../lib/validate'
import type { AppState } from '../lib/state'
import { Button, Field, Panel, Screen, Segmented } from '../components/ui'
import type { Condition } from '../types'

type Update = (fn: (s: AppState) => AppState) => void

export interface WeatherStatus {
  forecast: Forecast | null
  /** True if the forecast shown came from the cache, not a fresh download. */
  fromCache: boolean
  loading: boolean
  error: string | null
  refresh: () => void
}

export const CONDITION_OPTIONS: { value: Condition; label: string }[] = [
  { value: 'dry', label: 'Dry' },
  { value: 'damp', label: 'Damp' },
  { value: 'heavy', label: 'Heavy rain' },
]
export const conditionTone = (c: Condition) => (c === 'dry' ? 'accent' as const : 'wet' as const)

export function Today({ state, update, weather, suggested }: { state: AppState; update: Update; weather: WeatherStatus; suggested: Condition | null }) {
  const s = state.session
  const setSession = (patch: Partial<AppState['session']>) => update((st) => ({ ...st, session: { ...st.session, ...patch } }))
  const errors = validateSession(s)
  const condition = s.conditionOverride ?? suggested

  return (
    <Screen title="Today" subtitle="Where, when, and what the sky is doing.">
      <TrackPicker state={state} onPick={(name, place, lat, lon) => setSession({ trackName: name, trackPlace: place, lat, lon, conditionOverride: null })} />

      <Panel className="mb-4">
        <h2 className="mb-2 text-sm font-bold tracking-wider text-muted">SESSION</h2>
        <div className="grid grid-cols-2 gap-x-3">
          <Field label="Start time" type="datetime-local" inputMode="text" value={s.start} onChange={(v) => v && setSession({ start: v.slice(0, 16) })} hint="Track's local time" />
          <Field label="Length" suffix="min" inputMode="numeric" value={s.minutes} onChange={(v) => setSession({ minutes: v })} error={errors.minutes} />
        </div>
      </Panel>

      {s.lat !== null && s.lon !== null && <WeatherCard state={state} update={update} weather={weather} />}

      <Panel className="mb-4">
        <h2 className="mb-2 text-sm font-bold tracking-wider text-muted">TRACK CONDITION</h2>
        <Segmented label="Condition" value={condition} onChange={(v) => setSession({ conditionOverride: v })} options={CONDITION_OPTIONS} tone={conditionTone} />
        <div className="flex min-h-12 items-center justify-between gap-2">
          <p className="text-sm">
            {s.conditionOverride
              ? <span className="font-semibold text-ink">Set by you</span>
              : suggested
                ? <span className="font-semibold text-wet">Suggested from forecast</span>
                : <span className="text-muted">No forecast: pick the condition yourself.</span>}
          </p>
          {s.conditionOverride && suggested && (
            <Button kind="ghost" onClick={() => setSession({ conditionOverride: null })}>Use forecast</Button>
          )}
        </div>
      </Panel>

      <Panel className="mb-4">
        <h2 className="mb-2 text-sm font-bold tracking-wider text-muted">FUEL</h2>
        <Field label="Lap time" inputMode="text" value={s.lapText} onChange={(v) => setSession({ lapText: v })} error={errors.lapText} placeholder="1:45.3 or 105.3" />
        <div className="grid grid-cols-2 gap-x-3">
          <Field label="Fuel per lap" suffix={s.fuelUnit} value={s.fuelPerLapText} onChange={(v) => setSession({ fuelPerLapText: v })} error={errors.fuelPerLapText} />
          <Segmented label="Units" value={s.fuelUnit} onChange={(v) => setSession({ fuelUnit: v })} options={[{ value: 'gal', label: 'gal' }, { value: 'L', label: 'L' }]} />
        </div>
      </Panel>
    </Screen>
  )
}

function TrackPicker({ state, onPick }: { state: AppState; onPick: (name: string, place: string | null, lat: number, lon: number) => void }) {
  const s = state.session
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Place[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ctrl = useRef<AbortController | null>(null)

  const search = async () => {
    if (q.trim().length < 2) { setError('Type at least 2 letters.'); return }
    ctrl.current?.abort()
    ctrl.current = new AbortController()
    setBusy(true); setError(null)
    try {
      const r = await searchPlaces(q.trim(), ctrl.current.signal)
      setResults(r)
      if (r.length === 0) setError('No places found. Try the nearest town.')
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(navigator.onLine ? 'Search failed. Try again.' : 'Offline: pick a track from the list below.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel className="mb-4">
      <h2 className="mb-2 text-sm font-bold tracking-wider text-muted">TRACK</h2>
      {s.trackName && (
        <p className="mb-3 text-lg font-semibold">{s.trackName}{s.trackPlace && <span className="block text-sm font-normal text-muted">{s.trackPlace}</span>}</p>
      )}
      <form className="flex items-start gap-2" onSubmit={(e) => { e.preventDefault(); search() }}>
        <div className="flex-1"><Field label="Search any track or town" inputMode="search" value={q} onChange={setQ} error={error} /></div>
        <Button type="submit" className="mt-6" disabled={busy}>{busy ? '…' : 'Search'}</Button>
      </form>
      {results && results.length > 0 && (
        <ul className="mb-3 space-y-1" aria-label="Search results">
          {results.map((p) => (
            <li key={p.id}>
              <button type="button" className="min-h-12 w-full rounded-lg border border-line px-3 text-left hover:border-accent"
                onClick={() => { onPick(p.name, [p.admin1, p.country].filter(Boolean).join(', '), p.lat, p.lon); setResults(null); setQ('') }}>
                {p.name}<span className="text-sm text-muted">{[p.admin1, p.country].filter(Boolean).map((x) => `, ${x}`).join('')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-accent">Quick pick: well-known U.S. tracks</summary>
        <ul className="mt-1 grid grid-cols-1 gap-1">
          {TRACKS.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => onPick(t.name, t.place, t.lat, t.lon)}
                className={`min-h-12 w-full rounded-lg border px-3 text-left ${s.trackName === t.name ? 'border-accent' : 'border-line hover:border-muted'}`}>
                {t.name} <span className="text-sm text-muted">· {t.place}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>
    </Panel>
  )
}

function WeatherCard({ state, update, weather }: { state: AppState; update: Update; weather: WeatherStatus }) {
  const { forecast, fromCache, loading, error } = weather
  const u = state.settings
  const setUnits = (patch: Partial<AppState['settings']>) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } }))

  if (!forecast) {
    if (loading) return <Panel className="mb-4"><p className="text-muted">Loading forecast…</p></Panel>
    // No internet and no cache: hide the weather card entirely.
    return error ? <p className="mb-4 text-sm text-muted">No forecast available ({error}). Pick the condition yourself below.</p> : null
  }

  const minutes = Number(state.session.minutes) || 0
  const hours = sessionHours(forecast.hourly, state.session.start, minutes)
  const maxPrecip = Math.max(0.01, ...hours.map((h) => h.precipMm))
  const fetched = new Date(forecast.fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

  return (
    <Panel className="mb-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold tracking-wider text-muted">WEATHER</h2>
          <p className="num text-4xl font-bold">{fmtTemp(forecast.current.tempC, u.tempUnit)}</p>
          <p className="text-sm text-muted">{weatherLabel(forecast.current.weatherCode)} · wind {fmtWind(forecast.current.windKmh, u.tempUnit)} · {forecast.current.humidityPct}% humidity</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="flex gap-1" role="group" aria-label="Units">
            <button type="button" className="min-h-10 rounded-lg border border-line px-2 text-sm" onClick={() => setUnits({ tempUnit: u.tempUnit === 'F' ? 'C' : 'F' })} aria-label={`Switch to °${u.tempUnit === 'F' ? 'C' : 'F'}`}>°{u.tempUnit}</button>
            <button type="button" className="min-h-10 rounded-lg border border-line px-2 text-sm" onClick={() => setUnits({ precipUnit: u.precipUnit === 'in' ? 'mm' : 'in' })} aria-label={`Switch to ${u.precipUnit === 'in' ? 'mm' : 'inches'}`}>{u.precipUnit}</button>
          </div>
          <button type="button" className="min-h-10 text-sm text-accent" onClick={weather.refresh} disabled={loading}>{loading ? 'Updating…' : 'Refresh'}</button>
        </div>
      </div>

      <p className={`mb-3 text-lg font-semibold ${hours.some((h) => h.precipMm >= CONDITION_THRESHOLDS.dryMaxPrecipMm || h.probabilityPct >= CONDITION_THRESHOLDS.dryMaxProbabilityPct) ? 'text-wet' : ''}`}>{rainSummary(hours)}</p>

      {hours.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-0 text-center text-xs">
            <caption className="sr-only">Rain chance and amount for each hour of the session</caption>
            <tbody>
              <tr className="h-24 align-bottom">
                {hours.map((h) => (
                  <td key={h.time} className="px-0.5">
                    <div className="mx-auto flex h-20 w-7 items-end rounded bg-surface-2" aria-hidden>
                      <div className="w-full rounded bg-wet" style={{ height: `${Math.max(3, h.probabilityPct)}%` }} />
                    </div>
                  </td>
                ))}
              </tr>
              <tr>{hours.map((h) => <td key={h.time} className="num pt-1 font-semibold">{h.probabilityPct}%</td>)}</tr>
              <tr>{hours.map((h) => <td key={h.time} className="num text-wet" style={{ opacity: 0.4 + 0.6 * (h.precipMm / maxPrecip) }}>{fmtPrecip(h.precipMm, u.precipUnit)}</td>)}</tr>
              <tr>{hours.map((h) => <td key={h.time} className="pt-1 text-muted">{hourLabel(h.time)}</td>)}</tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted">The forecast doesn't cover this session time.</p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>
          {!fromCache
            ? `Updated ${fetched}`
            : error
              ? <span className="font-semibold text-check">{error === 'offline' ? 'Offline · ' : ''}Forecast from {fetched}</span>
              : `Forecast from ${fetched}${loading ? ' · updating…' : ''}`}
        </span>
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">Weather data by Open-Meteo.com</a>
      </div>
    </Panel>
  )
}

/** Re-renders every minute so "Forecast from …" and defaults stay fresh. */
export function useMinuteTick() {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), 60_000)
    return () => clearInterval(t)
  }, [])
}

// App shell: phone-width column, bottom tab bar, and the forecast download
// (kept here so Today and Setup share one forecast and one suggested condition).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAppState } from './lib/state'
import { cachedForecast, fetchForecast, type Forecast } from './lib/weather'
import { classifyCondition, sessionHours } from './engine/classify'
import { Garage } from './screens/Garage'
import { Today, useMinuteTick, type WeatherStatus } from './screens/Today'
import { Setup } from './screens/Setup'
import { About } from './screens/About'
import { Onboarding } from './screens/Onboarding'
import { ParticleField } from './components/ParticleField'
import { ScrollProgress } from './components/interactions'

type Tab = 'garage' | 'today' | 'setup' | 'about'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'garage', label: 'Garage', icon: 'M3 10 12 4l9 6v10H3zM7 20v-6h10v6' },
  { id: 'today', label: 'Today', icon: 'M7 16a4 4 0 1 1 1-7.9A5.5 5.5 0 0 1 18.5 10 3 3 0 0 1 18 16zM9 19l-1 2m5-2-1 2m5-2-1 2' },
  { id: 'setup', label: 'Setup', icon: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4' },
  { id: 'about', label: 'About', icon: 'M12 8h.01M11 12h1v5h1M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18z' },
]

/** Is this forecast for (roughly) the selected track? ~1 km tolerance. */
const sameSpot = (f: Forecast | null, lat: number | null, lon: number | null) =>
  !!f && lat !== null && lon !== null && Math.abs(f.lat - lat) < 0.01 && Math.abs(f.lon - lon) < 0.01

export default function App() {
  const [state, update] = useAppState()
  const [tab, setTab] = useState<Tab>(() => (state.garage.length ? 'today' : 'garage'))
  const [garageKey, setGarageKey] = useState(0)
  const [garageStart, setGarageStart] = useState<'add' | undefined>(undefined)
  useMinuteTick()

  // ---------- Forecast ----------
  const { lat, lon } = state.session
  const [forecast, setForecast] = useState<Forecast | null>(() => {
    const c = cachedForecast()
    return sameSpot(c, lat, lon) ? c : null
  })
  const [fromCache, setFromCache] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ctrl = useRef<AbortController | null>(null)

  const refresh = useCallback(() => {
    if (lat === null || lon === null) return
    ctrl.current?.abort()
    const c = new AbortController()
    ctrl.current = c
    setLoading(true)
    setError(null)
    fetchForecast(lat, lon, c.signal)
      .then((f) => { setForecast(f); setFromCache(false) })
      .catch((e: Error) => {
        if (e.name === 'AbortError') return
        // Offline or API down: fall back to the last saved forecast for this spot.
        const cached = cachedForecast()
        if (sameSpot(cached, lat, lon)) { setForecast(cached); setFromCache(true) } else setForecast(null)
        setError(navigator.onLine ? 'forecast service unreachable' : 'offline')
      })
      .finally(() => { if (ctrl.current === c) setLoading(false) })
  }, [lat, lon])

  // New track → show any cached forecast for it right away, then try to download a fresh one.
  useEffect(() => {
    const cached = cachedForecast()
    setForecast(sameSpot(cached, lat, lon) ? cached : null)
    setFromCache(true)
    refresh()
    return () => ctrl.current?.abort()
  }, [lat, lon, refresh])

  // Back online → try again.
  useEffect(() => {
    window.addEventListener('online', refresh)
    return () => window.removeEventListener('online', refresh)
  }, [refresh])

  const minutes = Number(state.session.minutes) || 0
  const suggested = useMemo(
    () => (forecast && sameSpot(forecast, lat, lon) ? classifyCondition(sessionHours(forecast.hourly, state.session.start, minutes)) : null),
    [forecast, lat, lon, state.session.start, minutes],
  )
  const condition = state.session.conditionOverride ?? suggested
  const weather: WeatherStatus = { forecast: sameSpot(forecast, lat, lon) ? forecast : null, fromCache, loading, error, refresh }

  // ---------- Render ----------
  if (!state.onboarded) {
    return (
      <Shell>
        <Onboarding onDone={() => { update((s) => ({ ...s, onboarded: true })); setGarageStart('add'); setGarageKey((k) => k + 1); setTab('garage') }} />
      </Shell>
    )
  }

  const go = (t: Tab) => { setTab(t); window.scrollTo({ top: 0 }) }

  return (
    <Shell>
      <main id="main" key={tab}>
        {tab === 'garage' && <Garage key={garageKey} state={state} update={update} initialView={garageStart} />}
        {tab === 'today' && <Today state={state} update={update} weather={weather} suggested={suggested} />}
        {tab === 'setup' && <Setup state={state} condition={condition} go={go} />}
        {tab === 'about' && <About />}
      </main>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="relative mx-auto max-w-md">
          {/* A single indicator that glides to the active tab. */}
          <div className="pointer-events-none absolute left-0 top-0 h-0.5 w-1/4 px-6 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]" style={{ transform: `translateX(${TABS.findIndex((t) => t.id === tab) * 100}%)` }} aria-hidden>
            <span className="block h-full w-full rounded-full bg-accent shadow-[0_0_12px_var(--color-accent)]" />
          </div>
          <ul className="grid grid-cols-4">
            {TABS.map((t) => {
              const on = tab === t.id
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => { if (t.id === 'garage') setGarageStart(undefined); go(t.id) }}
                    aria-current={on ? 'page' : undefined}
                    className={`press flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${on ? 'text-accent' : 'text-muted hover:text-ink'}`}
                  >
                    <svg viewBox="0 0 24 24" className={`h-6 w-6 transition-transform duration-300 ${on ? '-translate-y-0.5 scale-110' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d={t.icon} />
                    </svg>
                    {t.label}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </nav>
    </Shell>
  )
}

/** Centered phone-width column, over a faint interactive field backdrop. */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto min-h-dvh max-w-md bg-bg sm:border-x sm:border-line">
      <ScrollProgress />
      <div className="relative z-10">{children}</div>
      {/* Ambient field — subtle under the app, behind all content. */}
      <div className="pointer-events-none fixed inset-0 z-0 mx-auto max-w-md opacity-[0.35]" aria-hidden>
        <ParticleField density={32} />
      </div>
    </div>
  )
}

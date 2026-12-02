// Open-Meteo client (free, no key). Docs: https://open-meteo.com/en/docs
// Parameter names below were checked against a live API response
// (hourly=temperature_2m,precipitation,precipitation_probability,rain,
//  weather_code,wind_speed_10m,relative_humidity_2m&current=...&timezone=auto).
//
// We ALWAYS request metric (°C, mm, km/h) so the condition thresholds work
// the same for everyone; °F / inches / mph are converted only for display.

import { load, save } from './storage'
import type { HourWeather } from '../engine/classify'

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search'

export interface ForecastHour extends HourWeather {
  tempC: number
  rainMm: number
  windKmh: number
  humidityPct: number
  weatherCode: number
}

export interface Forecast {
  lat: number
  lon: number
  /** When we downloaded it (device clock, ms since epoch). */
  fetchedAt: number
  timezone: string
  current: { time: string; tempC: number; windKmh: number; precipMm: number; humidityPct: number; weatherCode: number }
  hourly: ForecastHour[]
}

const HOURLY = 'temperature_2m,precipitation,precipitation_probability,rain,weather_code,wind_speed_10m,relative_humidity_2m'
const CURRENT = 'temperature_2m,precipitation,weather_code,wind_speed_10m,relative_humidity_2m'

export async function fetchForecast(lat: number, lon: number, signal?: AbortSignal): Promise<Forecast> {
  const url = `${FORECAST_URL}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&hourly=${HOURLY}&current=${CURRENT}&timezone=auto&forecast_days=3`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Open-Meteo error ${res.status}`)
  const j = await res.json()
  const h = j.hourly
  const hourly: ForecastHour[] = (h.time as string[]).map((time, i) => ({
    time,
    precipMm: h.precipitation[i] ?? 0,
    probabilityPct: h.precipitation_probability[i] ?? 0,
    tempC: h.temperature_2m[i],
    rainMm: h.rain[i] ?? 0,
    windKmh: h.wind_speed_10m[i],
    humidityPct: h.relative_humidity_2m[i],
    weatherCode: h.weather_code[i],
  }))
  const c = j.current
  const forecast: Forecast = {
    lat, lon, fetchedAt: Date.now(), timezone: j.timezone,
    current: {
      time: c.time, tempC: c.temperature_2m, windKmh: c.wind_speed_10m,
      precipMm: c.precipitation, humidityPct: c.relative_humidity_2m, weatherCode: c.weather_code,
    },
    hourly,
  }
  save('forecast', forecast)
  return forecast
}

/** Last downloaded forecast (any location), or null. */
export function cachedForecast(): Forecast | null {
  return load<Forecast | null>('forecast', null)
}

export interface Place {
  id: number
  name: string
  admin1?: string
  country?: string
  lat: number
  lon: number
}

export async function searchPlaces(name: string, signal?: AbortSignal): Promise<Place[]> {
  const url = `${GEOCODE_URL}?name=${encodeURIComponent(name)}&count=8&language=en&format=json`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Geocoding error ${res.status}`)
  const j = await res.json()
  return ((j.results ?? []) as { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number }[])
    .map((r) => ({ id: r.id, name: r.name, admin1: r.admin1, country: r.country, lat: r.latitude, lon: r.longitude }))
}

// ---- Display helpers ---------------------------------------------------------
export const cToF = (c: number) => (c * 9) / 5 + 32
export const mmToIn = (mm: number) => mm / 25.4
export const kmhToMph = (k: number) => k / 1.609344

export function fmtTemp(c: number, unit: 'F' | 'C') {
  return `${Math.round(unit === 'F' ? cToF(c) : c)}°${unit}`
}
export function fmtPrecip(mm: number, unit: 'in' | 'mm') {
  return unit === 'in' ? `${mmToIn(mm).toFixed(2)} in` : `${mm.toFixed(1)} mm`
}
export function fmtWind(kmh: number, tempUnit: 'F' | 'C') {
  return tempUnit === 'F' ? `${Math.round(kmhToMph(kmh))} mph` : `${Math.round(kmh)} km/h`
}

/** WMO weather code → short label (codes from the Open-Meteo docs). */
export function weatherLabel(code: number): string {
  if (code === 0) return 'Clear'
  if (code <= 3) return 'Partly cloudy'
  if (code === 45 || code === 48) return 'Fog'
  if (code >= 51 && code <= 57) return 'Drizzle'
  if (code >= 61 && code <= 67) return 'Rain'
  if (code >= 71 && code <= 77) return 'Snow'
  if (code >= 80 && code <= 82) return 'Rain showers'
  if (code >= 85 && code <= 86) return 'Snow showers'
  if (code >= 95) return 'Thunderstorm'
  return 'Cloudy'
}

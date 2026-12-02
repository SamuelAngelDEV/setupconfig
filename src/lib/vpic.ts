// NHTSA vPIC client (free, official U.S. government, no key).
// https://vpic.nhtsa.dot.gov/api/
// Responses are cached in localStorage (and by the service worker), so the
// picker keeps working offline for anything already looked up.

import { load, save } from './storage'

const BASE = 'https://vpic.nhtsa.dot.gov/api/vehicles/'

async function cachedJson<T>(key: string, url: string): Promise<T> {
  const hit = load<T | null>(`vpic.${key}`, null)
  if (hit) return hit
  const res = await fetch(url)
  if (!res.ok) throw new Error(`vPIC error ${res.status}`)
  const j = await res.json()
  save(`vpic.${key}`, j)
  return j as T
}

export async function getMakes(): Promise<string[]> {
  const j = await cachedJson<{ Results: { MakeName: string }[] }>('makes', `${BASE}GetMakesForVehicleType/car?format=json`)
  const names = j.Results.map((r) => r.MakeName.trim())
  return [...new Set(names)].sort((a, b) => a.localeCompare(b))
}

export async function getModels(make: string, year: number): Promise<string[]> {
  const j = await cachedJson<{ Results: { Model_Name: string }[] }>(
    `models.${make}.${year}`,
    `${BASE}GetModelsForMakeYear/make/${encodeURIComponent(make)}/modelyear/${year}?format=json`,
  )
  return [...new Set(j.Results.map((r) => r.Model_Name.trim()))].sort((a, b) => a.localeCompare(b))
}

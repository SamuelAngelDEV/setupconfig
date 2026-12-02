// The five published setup guides the rules come from, plus a marker for
// app design choices that are NOT from any guide (so the UI can say so).

import type { SourceId } from '../types'

export interface SetupSource {
  id: SourceId
  short: string
  name: string
  url: string | null
  covers: string
}

export const SETUP_SOURCES: Record<SourceId, SetupSource> = {
  GRM: { id: 'GRM', short: 'GRM', name: 'Grassroots Motorsports', url: 'https://grassrootsmotorsports.com/', covers: 'Wet setup: softer bars and shocks, more wing, springs only if heavy rain is certain; wet tire pressure.' },
  SS: { id: 'SS', short: 'Suspension Secrets', name: 'Suspension Secrets', url: 'https://suspensionsecrets.co.uk/', covers: 'Wet setup: softer bars and shocks, more wing, springs only if heavy rain is certain; wet tire pressure.' },
  HPA: { id: 'HPA', short: 'HP Academy', name: 'HP Academy', url: 'https://www.hpacademy.com/', covers: 'Wet alignment: about 1–1.5° less negative camber on a very wet track.' },
  PPT: { id: 'PPT', short: 'Performance Plus Tire', name: 'Performance Plus Tire', url: 'https://www.performanceplustire.com/', covers: 'Set pressure by a hot target; tires usually gain 4–12 psi cold to hot.' },
  CDA: { id: 'CDA', short: 'Coach Dave Academy', name: 'Coach Dave Academy', url: 'https://coachdaveacademy.com/', covers: 'Fuel: laps × fuel per lap, plus about two extra laps.' },
  APP: { id: 'APP', short: 'App safety note', name: 'SetupConfig safety note', url: null, covers: 'Safety reminders that are app design choices, not setup-guide rules.' },
}

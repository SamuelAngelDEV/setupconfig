// Weather → track-condition thresholds.
//
// IMPORTANT: these are APP DESIGN CHOICES, not setup rules from the guides.
// They only decide which condition is PRE-SELECTED from the forecast; the
// driver can always override it. See DECISIONS.md.
//
// All precipitation values are millimetres per hour (the app always asks
// Open-Meteo for mm and converts to inches only for display).

export const CONDITION_THRESHOLDS = {
  /** Dry: the wettest hour in the session must be BELOW this (mm/h)... */
  dryMaxPrecipMm: 0.1,
  /** ...and the highest precipitation probability must be BELOW this (%). */
  dryMaxProbabilityPct: 40,
  /** Heavy rain: any hour AT OR ABOVE this rate (mm/h). 2.5 mm/h is the
   *  standard boundary between light and moderate rain. */
  heavyMinPrecipMm: 2.5,
  /** ...in an hour whose probability is AT OR ABOVE this (%). */
  heavyMinProbabilityPct: 70,
} as const

// Small pure parsers used by the input screens (and tested).

/**
 * Lap time → seconds. Accepts "1:45.3" (m:ss.s) or "105.3" (seconds).
 * Returns null if the text isn't a valid positive lap time.
 */
export function parseLapTime(text: string): number | null {
  const s = text.trim()
  if (s === '') return null
  const m = /^(\d{1,2}):([0-5]?\d(?:\.\d+)?)$/.exec(s)
  if (m) {
    const total = Number(m[1]) * 60 + Number(m[2])
    return total > 0 ? Math.round(total * 1000) / 1000 : null
  }
  if (/^\d+(\.\d+)?$/.test(s)) {
    const n = Number(s)
    return n > 0 ? n : null
  }
  return null
}

/** "105.3" → "1:45.3" for display. */
export function formatLapTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds - m * 60
  const ss = (Math.round(s * 10) / 10).toFixed(1).padStart(4, '0')
  return `${m}:${ss}`
}

/** Text field → number or null. Empty or invalid → null. */
export function toNumber(text: string): number | null {
  const s = text.trim().replace('−', '-')
  if (s === '' || s === '-' || s === '.') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

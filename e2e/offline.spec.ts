// Test plan, Test 5: offline demo reliability.
// Load once online so the service worker caches the app, go offline, then run
// the full demo flow 20 times. A run is an error if anything fails to load, a
// value is wrong, or the console logs an error.

import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const RUNS = 20
type RunResult = { run: number; ok: boolean; error?: string; values?: Record<string, string> }

async function demoFlow(page: Page): Promise<Record<string, string>> {
  // Fresh start each run: clear saved data and reload (offline).
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  // Onboarding → Add a car.
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.getByLabel('Search make, model or generation').fill('miata nd2')
  await page.getByRole('button', { name: /Mazda MX-5 Miata \(ND2\)/ }).click()

  // Baseline: the "Miata example".
  await page.getByLabel('Tire type').selectOption('200tw')
  await page.getByLabel('Cold tire pressure').fill('30')
  await page.getByLabel('Hot pressure target').fill('36')
  await page.getByLabel('Manufacturer minimum pressure').fill('26')
  await page.getByRole('switch', { name: /Adjustable suspension/ }).check({ force: true })
  await page.getByLabel('Front camber').fill('-2.5')
  await page.getByLabel('Rear camber').fill('-2.0')
  await page.getByLabel('Front sway bar').fill('4')
  await page.getByLabel('Rear sway bar').fill('3')
  await page.getByLabel('Shock damping').fill('8')
  await page.getByRole('button', { name: 'Save baseline' }).click()

  // Today: Heavy rain set by hand, 20 min, 1:45.0, 0.30 gal/lap.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Today' }).click()
  await page.getByLabel('Length').fill('20')
  await page.getByRole('radio', { name: 'Heavy rain' }).check({ force: true })
  await page.getByLabel('Lap time').fill('1:45.0')
  await page.getByLabel('Fuel per lap').fill('0.30')

  // Setup: read the values.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Setup' }).click()
  const rowText = async (label: string) =>
    (await page.locator('dl > div', { has: page.locator('dt', { hasText: new RegExp(`^${label}$`, 'i') }) }).first().innerText({ timeout: 5000 }))
      .replace(/\s+/g, ' ').trim()
  return {
    frontCamber: await rowText('Front camber'),
    rearBar: await rowText('Rear bar'),
    fuel: await rowText('Fuel to add'),
  }
}

test('offline demo: 20 runs in a row', async ({ page, context }) => {
  test.setTimeout(10 * 60_000)
  const consoleErrors: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => consoleErrors.push(`page error: ${e.message}`))

  // 1) Online once: install the service worker and let it take control.
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)

  // 2) Offline.
  await context.setOffline(true)

  const results: RunResult[] = []
  for (let run = 1; run <= RUNS; run++) {
    consoleErrors.length = 0
    try {
      const values = await demoFlow(page)
      const problems: string[] = []
      if (!/−2\.5° → −1\.5° to −1\.0°/.test(values.frontCamber)) problems.push(`front camber was "${values.frontCamber}"`)
      if (!/^Rear bar 3 → 1$/i.test(values.rearBar)) problems.push(`rear bar was "${values.rearBar}"`)
      if (!/4\.2 gal/.test(values.fuel)) problems.push(`fuel was "${values.fuel}"`)
      if (consoleErrors.length) problems.push(`console error: ${consoleErrors.join(' | ')}`)
      results.push(problems.length ? { run, ok: false, error: problems.join('; '), values } : { run, ok: true, values })
    } catch (e) {
      results.push({ run, ok: false, error: `${(e as Error).message.split('\n')[0]}${consoleErrors.length ? ` (console: ${consoleErrors.join(' | ')})` : ''}` })
    }
  }

  const out = process.env.OFFLINE_RESULTS
  if (out) { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, JSON.stringify(results, null, 2)) }
  const passed = results.filter((r) => r.ok).length
  console.log(`Offline demo: ${passed} of ${RUNS} runs with no errors`)
  for (const r of results.filter((x) => !x.ok)) console.log(`  run ${r.run}: ${r.error}`)
  expect(passed).toBe(RUNS)
})

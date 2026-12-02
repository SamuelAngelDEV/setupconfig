// Design Sprint test plan runner.
//
//   node scripts/test-plan.mjs run 1   → Round 1: build, Vitest (all files), Playwright offline × 20
//   node scripts/test-plan.mjs run 2   → Round 2: same, saved separately
//   node scripts/test-plan.mjs report  → writes TEST_RESULTS.md from both rounds + test-runs/fixes.md
//
// Every number in the report is read from the saved run files; nothing is typed in by hand.

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const runsDir = resolve(root, 'test-runs')
const [cmd, arg] = process.argv.slice(2)
const node = process.execPath
const nm = (...p) => resolve(root, 'node_modules', ...p)

function runRound(n) {
  const dir = resolve(runsDir, `round${n}`)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const started = new Date().toISOString()

  console.log(`\n=== Round ${n}: build ===`)
  const build = spawnSync(node, [nm('vite', 'bin', 'vite.js'), 'build'], { cwd: root, stdio: 'inherit' })
  if (build.status !== 0) console.error('Build failed; the offline test will fail too.')

  console.log(`\n=== Round ${n}: Vitest ===`)
  spawnSync(node, [nm('vitest', 'vitest.mjs'), 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${resolve(dir, 'vitest.json')}`], {
    cwd: root, stdio: 'inherit', env: { ...process.env, TEST_RECORDS_DIR: resolve(dir, 'records') },
  })

  console.log(`\n=== Round ${n}: Playwright offline demo ===`)
  spawnSync(node, [nm('@playwright', 'test', 'cli.js'), 'test'], {
    cwd: root, stdio: 'inherit', env: { ...process.env, OFFLINE_RESULTS: resolve(dir, 'offline.json') },
  })

  // Strip this computer's folder path from Vitest's JSON so nothing private gets committed.
  const vj = resolve(dir, 'vitest.json')
  if (existsSync(vj)) {
    const fwd = root.replace(/\\/g, '/') + '/'
    writeFileSync(vj, readFileSync(vj, 'utf8').split(fwd).join('').split(JSON.stringify(root + '\\').slice(1, -1)).join(''))
  }
  writeFileSync(resolve(dir, 'meta.json'), JSON.stringify({ round: n, started, finished: new Date().toISOString() }, null, 2))
  const s = summarize(load(n))
  console.log(`\nRound ${n}: accuracy ${s.accuracy.pass}/${s.accuracy.total}, direction ${s.direction.pass}/${s.direction.total}, fuel ${s.fuel.pass}/${s.fuel.total}, cards ${s.cards.pass}/${s.cards.total}, offline ${s.offline.pass}/${s.offline.total}, whole suite ${s.suite.pass}/${s.suite.total}`)
}

/** Reads one round's saved files into a flat list of tests. */
function load(n) {
  const dir = resolve(runsDir, `round${n}`)
  if (!existsSync(dir)) return null
  const records = {}
  const recDir = resolve(dir, 'records')
  if (existsSync(recDir)) for (const f of readdirSync(recDir)) records[f.replace(/\.json$/, '')] = JSON.parse(readFileSync(resolve(recDir, f), 'utf8'))
  const tests = []
  const vjson = resolve(dir, 'vitest.json')
  if (existsSync(vjson)) {
    const v = JSON.parse(readFileSync(vjson, 'utf8'))
    for (const file of v.testResults) {
      const fname = basename(file.name)
      for (const t of file.assertionResults) {
        const full = [...t.ancestorTitles, t.title].join(' > ')
        const r = records[fname]?.[full] ?? {}
        tests.push({ file: fname, name: full, inputs: r.inputs, expected: r.expected, actual: r.output, ok: t.status === 'passed', failure: (t.failureMessages ?? []).join(' ').split('\n')[0] })
      }
    }
  }
  const ojson = resolve(dir, 'offline.json')
  const offline = existsSync(ojson) ? JSON.parse(readFileSync(ojson, 'utf8')) : []
  const meta = existsSync(resolve(dir, 'meta.json')) ? JSON.parse(readFileSync(resolve(dir, 'meta.json'), 'utf8')) : {}
  return { tests, offline, meta }
}

function summarize(r) {
  const count = (file) => { const t = r.tests.filter((x) => x.file === file); return { pass: t.filter((x) => x.ok).length, total: t.length } }
  return {
    accuracy: count('accuracy.test.ts'), direction: count('direction.test.ts'), fuel: count('fuel.test.ts'), cards: count('cards.test.ts'),
    offline: { pass: r.offline.filter((x) => x.ok).length, total: r.offline.length || 20, errors: r.offline.filter((x) => !x.ok) },
    suite: { pass: r.tests.filter((x) => x.ok).length, total: r.tests.length },
  }
}

const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')
const mark = (ok) => (ok ? '✅ PASS' : '❌ FAIL')

function tables(r) {
  const sections = [
    ['Test 1: Rule accuracy', 'accuracy.test.ts'],
    ['Test 2: Wet changes go the right way', 'direction.test.ts'],
    ['Test 3: Fuel', 'fuel.test.ts'],
    ['Test 4: Card display', 'cards.test.ts'],
    ['Earlier engine tests (part of the whole suite)', 'rules.test.ts'],
  ]
  let md = ''
  for (const [title, file] of sections) {
    const t = r.tests.filter((x) => x.file === file)
    md += `\n#### ${title} (\`${file}\`): ${t.filter((x) => x.ok).length} of ${t.length} passed\n\n| Test | Inputs | Expected | Actual | Result |\n|---|---|---|---|---|\n`
    for (const x of t) md += `| ${esc(x.name)} | ${esc(x.inputs)} | ${esc(x.expected)} | ${esc(x.actual)}${!x.ok && x.failure ? ` (${esc(x.failure)})` : ''} | ${mark(x.ok)} |\n`
  }
  const s = summarize(r)
  md += `\n#### Test 5: Offline demo (\`e2e/offline.spec.ts\`): ${s.offline.pass} of ${s.offline.total} runs with no errors\n\n`
  md += 'Each run: reload offline, add the MX-5 Miata ND2 from the database, enter the Miata example baseline, set Heavy rain by hand, enter 20 min / 1:45.0 / 0.30 gal, open Setup.\n\n'
  md += '| Run | Front camber | Rear bar | Fuel | Result |\n|---|---|---|---|---|\n'
  for (const o of r.offline) md += `| ${o.run} | ${esc(o.values?.frontCamber)} | ${esc(o.values?.rearBar)} | ${esc(o.values?.fuel)} | ${mark(o.ok)}${o.ok ? '' : `: ${esc(o.error)}`} |\n`
  if (!r.offline.length) md += '| — | — | — | — | ❌ no results file (test did not run) |\n'
  md += `\nExpected each run: front camber −2.5° → −1.5° to −1.0°, rear bar 3 → 1, fuel 4.2 gal, no console errors.\n`
  md += `\n#### Test 6: Whole suite (\`npm test\`): ${s.suite.pass} of ${s.suite.total} passed\n`
  return md
}

function report() {
  const r1 = load(1)
  const r2 = load(2)
  if (!r1 || !r2) { console.error('Run both rounds first: node scripts/test-plan.mjs run 1, then run 2.'); process.exit(1) }
  const s1 = summarize(r1)
  const s2 = summarize(r2)
  const fixesPath = resolve(runsDir, 'fixes.md')
  const fixes = existsSync(fixesPath) ? readFileSync(fixesPath, 'utf8').trim() : '_No fixes file._'
  const bugsPath = resolve(runsDir, 'bugs.txt')
  const bugs = existsSync(bugsPath) ? readFileSync(bugsPath, 'utf8').trim() : 'none'

  const summary = [
    `Accuracy: ${s2.accuracy.pass} of ${s2.accuracy.total} cases matched the guides (Round 1: ${s1.accuracy.pass} of ${s1.accuracy.total})`,
    `Direction: ${s2.direction.pass} of ${s2.direction.total} checks passed across FWD, RWD, AWD (Round 1: ${s1.direction.pass} of ${s1.direction.total})`,
    `Fuel: ${s2.fuel.pass} of ${s2.fuel.total} matched my hand math (Round 1: ${s1.fuel.pass} of ${s1.fuel.total})`,
    `Cards: ${s2.cards.pass} of ${s2.cards.total} display checks passed`,
    `Offline demo: ${s2.offline.pass} of ${s2.offline.total} runs with no errors (Round 1: ${s1.offline.pass} of ${s1.offline.total})`,
    `Bugs testing caught: ${bugs}`,
  ].join('\n')
  writeFileSync(resolve(runsDir, 'summary.txt'), summary + '\n')

  const md = `# Test results

Design Sprint test plan for SetupConfig. Generated by \`npm run test:report\` from the saved run files in \`test-runs/\`.

- Round 1 ran ${r1.meta.started ?? '?'} (app exactly as it was).
- Round 2 ran ${r2.meta.started ?? '?'}.

## 1. Summary for my video

\`\`\`
${summary}
\`\`\`

Whole suite (\`npm test\`): Round 2 ${s2.suite.pass} of ${s2.suite.total} passed (Round 1: ${s1.suite.pass} of ${s1.suite.total}).

## 2. Round 1 results
${tables(r1)}
## 3. Fixes

${fixes}

## 4. Round 2 results
${tables(r2)}
## 5. Not tested by software

- **Ease of use (5 people, time and 1–5 rating).** This needs real people, so Samuel runs it.
`
  writeFileSync(resolve(root, 'TEST_RESULTS.md'), md)
  console.log('Wrote TEST_RESULTS.md\n')
  console.log(summary)
}

if (cmd === 'run' && (arg === '1' || arg === '2')) runRound(Number(arg))
else if (cmd === 'report') report()
else { console.error('Usage: node scripts/test-plan.mjs run 1|2   or   node scripts/test-plan.mjs report'); process.exit(1) }

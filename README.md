# SetupConfig

A mobile-first web app for race car and sports car drivers: it tells you **what to change on your setup for today's conditions, and why**.

Save your car and your normal dry setup once. On race day, pick the track and session time. The app reads the hourly forecast, suggests **Dry / Damp / Heavy rain** (you can override it), and turns a short list of published setup rules into a checklist for tire pressure, alignment, suspension, wing and fuel. Every suggestion shows its reason and its source.

FYEL Section 09 design sprint project.

- No backend, no accounts, no API keys, $0 to run.
- Installable PWA. After the first visit it works fully offline (last forecast is cached and labelled with its time).
- Data stays in your browser (localStorage).

## Run it locally

Needs Node.js 20 or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Open the address it prints (usually http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check and build to `dist/` (includes the service worker) |
| `npm run preview` | Serve the built `dist/` locally, to test the PWA and offline mode |
| `npm test` | Run the rules-engine tests (Vitest) |
| `npm run test:round -- 1` / `-- 2` | Run one round of the test plan: build, all Vitest tests, and the 20-run offline Playwright test (saved in `test-runs/`) |
| `npm run test:report` | Write `TEST_RESULTS.md` from the saved Round 1 and Round 2 results |
| `npm run test:e2e` | Only the offline Playwright test (run `npm run build` first; needs `npx playwright install chromium` once) |

### Testing offline

1. `npm run build`, then `npm run preview`.
2. Open the app once with the network on (this installs the service worker and caches a forecast for your track).
3. In browser DevTools → Network, choose **Offline** (or turn WiFi off) and reload. The app loads, the weather card shows "Offline · Forecast from …", and Setup still works. With no cached forecast for the track, the weather card is hidden and you pick the condition yourself.

## Deploy to GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds, tests and deploys on every push to `main`. It sets Vite's `base` to `/<repo-name>/` automatically, so the repo can be called anything.

One-time setup:

1. Create an empty repository on GitHub (for example `setupconfig`).
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push this project:

```powershell
git remote add origin https://github.com/<your-user>/<repo>.git
```

```powershell
git branch -M main
```

```powershell
git push -u origin main
```

4. Watch the **Actions** tab. When it's green, the site is at `https://<your-user>.github.io/<repo>/`.

## How it is organised

```
src/
  engine/rules.ts        computeSetup(car, baseline, today) → { warnings, cards }  (pure, all setup rules)
  engine/rules.test.ts   32 tests, each tied to a source
  engine/classify.ts     forecast hours → Dry / Damp / Heavy, rain summary
  config/conditions.ts   the forecast thresholds (app design choices, one place)
  data/cars.ts           20 cars, every number with a source URL; unverified = null ("—")
  data/tracks.ts         15 U.S. tracks for quick pick
  data/sources.ts        the five setup guides
  lib/                   storage (try/catch), app state, Open-Meteo, NHTSA vPIC, parsing, validation
  screens/               Garage, Today, Setup, About, Onboarding
scripts/test-report.mjs  writes TEST_RESULTS.md
```

## Data and credits

- **Weather and place search:** [Open-Meteo](https://open-meteo.com/) (no key; CC BY 4.0). "Weather data by Open-Meteo.com" is shown on the weather card and the About page.
- **Make/model lists for unlisted cars:** [NHTSA vPIC API](https://vpic.nhtsa.dot.gov/api/) (no key). Responses are cached; offline you can type make and model.
- **Car specs:** manufacturer spec sheets and press kits. See `DATA_AUDIT.md`.
- **Setup rules:** Grassroots Motorsports, Suspension Secrets, HP Academy, Performance Plus Tire, Coach Dave Academy. See the About screen.

Suggestions only, based on published setup guides. Always follow your car and tire manufacturer's guidance.

Built by Samuel Angel for FYEL Section 09 with help from AI coding tools.

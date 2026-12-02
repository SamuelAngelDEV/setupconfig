# Decisions

Choices made while building SetupConfig where the spec left room for interpretation. Anything here that affects advice is labelled **app design choice**, meaning it is **not** from the five setup guides.

## Rules engine

1. **Sway bar and shock step sizes are app choices.** `STEPS = { drivenBar: 2, otherBar: 1, shocks: 2 }` in `src/engine/rules.ts`. GRM and Suspension Secrets give the direction (softer, driven end more), not a number. The About page marks these with an asterisk.
2. **Bars and shocks never go below their softest setting.** Bars stop at position 1, shocks at 0 clicks. If a bar or the shocks are already at the softest setting, the card shows a note instead of a change.
3. **Camber never goes positive.** Heavy rain gives `min(0, base + 1.0)` to `min(0, base + 1.5)`. A baseline of 0° or more is kept, with a note.
4. **Dry tire card can say CHANGE.** The spec says dry is KEEP. But if your baseline cold pressure is below the manufacturer minimum you entered, the app raises it to the minimum (the safety rule), and that is a change, so the pill says CHANGE and the card explains why.
5. **Hot target below the minimum.** This shows as a note on the tire card and also as a warning banner at the top of Setup (app safety note). The app does not change your hot target.
6. **Slick tires on a damp or wet track** show a red banner at the top. This is an app safety note, not a guide rule, and is labelled that way.
7. **Car specs are display only.** No rule reads weight, dimensions or power. Only the drivetrain (FWD/RWD/AWD) is used, to pick which sway bar softens more. If a car's drivetrain is unknown (null in the database), the driver must set it in the Garage before Setup works.
8. **Wing card** only appears when "Has adjustable wing" is on in the baseline. A car's `hasFactoryWing` spec field is information only (whether the car is sold with a fixed wing), not the toggle.
9. **Fuel card without lap time or fuel per lap** stays visible as INFO, asking for those inputs, so drivers know fuel planning exists.

## Forecast → condition

10. **The thresholds are app design choices** (`src/config/conditions.ts`):
    - Heavy rain: at least one session hour with ≥ 2.5 mm rain **and** ≥ 70 % chance. Both must hold in the same hour.
    - Dry: every session hour < 0.1 mm and < 40 % chance.
    - Damp: anything in between.
    They are shown on the About page, and the driver can always override ("Set by you").
11. **Session hours** = every forecast hour that overlaps the session (start hour through the hour containing the end).
12. **Start time is in the track's local time.** Open-Meteo is called with `timezone=auto`, so hourly times are the track's local time, and the session start is compared as a local-time string. The default start is the next full hour on the device clock, which is right when you are at the track.
13. **The forecast is always fetched in metric** (°C, mm, km/h). °F / inches / mph are converted only for display, so the classifier always uses the same units.
14. **A cached forecast is only used for the same spot** (within about 0.01°, ~1 km). Picking a different track never shows another track's weather.

## Data

15. **Unverified numbers are null and shown as "—".** Three cars (NA Miata, Camaro SS 1LE, E46 M3) have no verified numbers at all because the official documents could not be read. See `DATA_AUDIT.md`.
16. **Factory cold tire pressure** is null for almost every car because door-placard values are rarely in press material. The baseline's "manufacturer minimum" is prefilled from it when known; otherwise the driver enters it.
17. **Source chips on Setup cards link to the About page**, and About links each guide's publisher home page. The project proposal names the five guides but not the exact article URLs. **To do:** add the exact article URLs to `src/data/sources.ts`.

## Platform

18. **No web font.** The app uses Inter if installed, otherwise the system UI font, so nothing has to download and it works offline from the first load.
19. **Storage:** one localStorage key for app state, one for the last forecast, and one per vPIC response. Every call is wrapped in try/catch; if storage is blocked, the app still works for the session.
20. **NHTSA vPIC** responses are cached in localStorage and also by the service worker (CacheFirst). Offline with nothing cached, make and model become free-text fields.
21. **Base path:** `vite.config.ts` reads `BASE_PATH`; the GitHub workflow sets it to `/<repo-name>/`. Locally it is `/`.
22. **Placeholder git identity.** No git user was configured on this computer, so the local commits use `Samuel Angel <setupconfig@localhost>` (set only for this repo). Change it before pushing (see README).
23. **Node 24 in CI**, the current LTS line; development used Node 26.

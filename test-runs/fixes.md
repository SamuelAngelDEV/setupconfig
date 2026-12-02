**Round 1 had no failures, so no app code was changed between the rounds.** No test or expected value was edited either. Round 2 runs the same code again to confirm the results repeat.

Notes:

- **Fuel case 5 (floating-point trap).** In JavaScript, 22 × 2.2 = 48.400000000000006. Rounding that up naively gives 48.5. The app already guards against this. `ceilTenth()` in `src/engine/rules.ts` removes floating-point noise (rounds to 6 decimals) before rounding up to 0.1, so it returns 48.4. The test confirms "48.4 L" in both rounds.
- **A bug caught earlier, before this test plan.** In the browser check on 2026-12-02, the weather card said "Offline · Forecast from …" while a new forecast was still downloading over a working connection.
  - Cause: `src/screens/Today.tsx` showed "Offline" whenever the forecast came from the cache.
  - Fix: it now says "Forecast from … · updating…" while loading, and only says "Offline" when the download actually fails with no connection.
  - Verified by making the download fail in the browser: the saved forecast showed with its time. That was a manual check; it is not part of these automated rounds.

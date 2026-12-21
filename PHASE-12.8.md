# RescueSync performance and regression report

## Results

The production build passed. The frontend suite passed 11 tests and the backend suite passed 46 tests with the isolated Atlas option enabled. The accessibility runner found no automated violations in its 20 checks across ten screens or states at 360px and 1366px.

| Local measurement | Before | After |
| --- | ---: | ---: |
| Initial JS, gzip bytes | 145,540 | 129,788 |
| Offline shell, uncompressed bytes | 2,022,294 | 620,653 |
| Files in the offline shell | 32 | 20 |
| Home resource bodies, 390px | 756,017 B | 703,966 B |
| Home resource bodies, 1366px | 910,325 B | 703,966 B |
| Median largest contentful paint, 390px | 280 ms | 272 ms |
| Median largest contentful paint, 1366px | 296 ms | 296 ms |
| Layout shift sum, 390px / 1366px | 0.0093 / 0.0002 | 0.0093 / 0.0002 |

These are three-run medians from fresh Edge contexts on the local production preview, with fixed API fixtures and no service worker during timing. Timings vary between runs. The clear improvement is fewer bytes transferred or cached. The measurements do not establish a production speedup. The performance runner checks a 140,000-byte initial JS budget, a 750,000-byte offline budget, layout stability, earthquake feed deferral and first-visit offline guide access.

## Coverage

- Verified the full browser journey using three simultaneous sessions in an isolated Atlas database. Citizen SOS with photo and simulated GPS, map and heatmap, suggested volunteer, assignment, acceptance, live location, bidirectional chat, arrival, confirmation and rating all passed.
- Tested profile edits, avatar, contact inbox, family invitation and check-in, missing person publication, sighting moderation and reunion, supply handoff, shelter inventory, alert publication and withdrawal, volunteer proof and approval, password change and session invalidation through the application API. Checked the analytics page and PDF generation.
- Tested live weather, city lookup, earthquake data, Groq guide matching, incident analysis and transcription with synthetic speech. Checked English and Hindi interface switching, rapid tab changes, reduced motion, connection recovery and offline guides. Confirmed test collections were removed.
- Physical phone GPS, real microphone input, manual screen-reader use, deployed network performance and sustained high-concurrency load remain unverified.

## Repeatable checks

Run from the repository root with dependencies installed in both projects. The browser scripts use Edge by default. Set `BROWSER_CHANNEL` to another installed Playwright-compatible Chromium channel if needed. Build before running browser scripts.

```powershell
npm --prefix frontend run build
npm --prefix frontend test
npm --prefix frontend run test:a11y
npm --prefix frontend run test:perf
npm --prefix backend test
```

The default backend suite skips the database integration case. To include it and run the multi-role workflow, use the Atlas connection configured in `backend/.env`. Both checks create randomly named databases and clean up their own temporary collections. Use an account with permission to create and remove test collections. No production users are needed.

```powershell
$env:TEST_ATLAS='1'
try { npm --prefix backend test } finally { Remove-Item Env:TEST_ATLAS }
npm --prefix backend run test:e2e
```

The live provider checks were separate from these scripts. The browser workflow uses a synthetic test image and browser geolocation coordinates. Application startup creates rescue history and queue indexes on the configured database. Only the isolated test databases were used to verify these indexes.

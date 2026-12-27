# Measuring Monkey Matchups

Build the app with Node 20.9 or later. The development and production scripts generate WebP thumbnails from the local originals. Running Vite directly on a clean checkout skips this step.

```sh
npm ci
npm run build
npx playwright-core install chromium
npm run bench
```

Set `CHROMIUM_PATH` to use an existing Chromium executable. To compare builds, save the earlier production output outside the current build directory and pass both directories to the benchmark.

```sh
npm run bench -- ../previous-dist dist
```

The benchmark alternates build order and reports the median of five runs per route. Set `RUNS` to change the sample count. Each run uses a new browser context at 1366 × 768 with 4× CPU throttling, 40 ms latency and 5 Mbps downloads.

- `readyMs` measures navigation to the first catalog card or the detail progression section appearing in the DOM. It does not measure paint.
- `firstDetailMs` measures a click on Adora in a settled catalog until her progression section appears. A synthetic click skips the mouse press preload.
- `lastResourceMs` records the final resource response before interaction. Byte counts use encoded response bodies and exclude the HTML and HTTP headers. Image traffic varies with viewport, pixel density and lazy loading.

## Data and caching

The Vite plugin builds a module for each hero and tower using the full synergy engine. The browser loads the selected module and the shared detail UI together. Each module includes class-wide knowledge so changing filters stays local. Shared edges occur in multiple modules, so a session visiting every entity can download more data than the old single dataset. The app reuses loaded details for the rest of the session.

Run `npm test` to compare the displayed order of partners, synergies and applicable knowledge against the engine for every entity and filter combination.

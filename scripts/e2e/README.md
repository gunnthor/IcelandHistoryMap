# Browser checks

Playwright scripts that drive the built app. They are not a test framework: each prints one
`PASS`/`FAIL` line per check and saves screenshots under `shots/` (git-ignored) for a human — or
Claude — to look at. Playwright lives here, not in the app's `package.json`.

## Setup (once)
```bash
cd scripts/e2e
npm install
npx playwright install chromium
```

## Run
Build and serve the app from the repo root, then run a suite from this folder:
```bash
npm run build && npm run preview      # repo root, serves http://localhost:4173
node e2e.mjs                          # scripts/e2e
```
Every suite targets `http://localhost:4173`; set `BASE` to point one elsewhere, e.g. a Vercel
preview: `BASE=https://<preview-url> node e2e.mjs`.

| Script | What it covers | Screenshots |
| --- | --- | --- |
| `e2e.mjs` | The main pass (~74 checks): story, search, filters, eras, language switch, map styles, tours, autoplay, Escape, deep and legacy links, keyboard, reduced motion; then six viewports from 320 to 1920 plus phone landscape (overflow, story not covering the marker, touch targets, search). Ends with a console-error summary | `shots/after/` |
| `regressions.mjs` | QA round-1 findings: phone search matches visible after "Show N events", eras close an out-of-era story and frame the era, closing returns to the overview, Back closes the story | `shots/repro/` |
| `regressions-2.mjs` | QA round-2 findings: deep-link close, landscape first visit, the 320px route peek, the `#event=bogus` toast, timeline year flag vs band labels, route-end framing, place names, `/event/<id>/` URLs, "Where next?" after follow-a-person | `shots/r2/` |
| `stability.mjs` | Per-frame checks a screenshot can't make: the phone welcome card holds one height; a route on a 320px phone opens with stop 1 above the sheet | `shots/stability/` |
| `limits.mjs` | The fishing limits: the Cod Wars story at six sizes (plays through, line fits the visible map, button above the dock), stopping the run, the layer switch, returning to the normal view, reduced motion | `shots/limits/` |
| `share-card.ts` | Not a check — renders `public/og-image.png` (see below) | — |

**Expected failures (2026-10-31):**
- `e2e.mjs` 72/74 — the touch-target check flags the sheet handle, the certainty line and the
  credits ⓘ button, whose 44px hit areas are `::before` pseudo-elements it can't measure (false negatives).
- `regressions.mjs` — "390/320 overview: individual events" fail: the open phone-cluster issue
  in `docs/TODO.md` (real, not a test bug).

Everything else passes; a new failure is a regression.

The suites match on UI copy and class names (`.tl-era` with "Sturlung", `.route-card` with
"Sturlung", `.chrome-toast`, …). After renaming copy or classes, update the selectors here too.

## Share card
`public/og-image.png` (1200×630) is the wordmark plus every event plotted on Iceland's outline as
its type seal. After adding events or changing the type palette, regenerate it from the repo root:
```bash
npx tsx scripts/e2e/share-card.ts             # overwrites public/og-image.png
npx tsx scripts/e2e/share-card.ts card.png    # or write it elsewhere to compare first
```

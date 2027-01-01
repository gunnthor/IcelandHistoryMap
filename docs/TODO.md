# Status & next steps

*Handoff written 2026-10-31, at merge commit `f467d43` on `main` (pushed). Keep this file current:
tick items off, add new ones, and update the status line when something ships.*

## Where things stand

**The "Basalt & Vellum" redesign is merged into `main` and pushed** (Vercel deploys `main` to
https://map.gunnthor.is — the deployment itself hasn't been checked yet). It replaced the whole UI:

- **Layout:** a full-bleed map with floating chrome — a command bar (search with ranked results,
  filters), a story folio on desktop / bottom sheet on phones / side sheet in landscape, and a time
  dock (ordinal axis, era tabs, range brush, autoplay).
- **Design system:** tokens, self-hosted Cormorant Garamond + Instrument Sans, primitives, an SVG
  icon set with one glyph per event type, the "type seal" (pigment disc + glyph + confidence rim).
  Spec and rationale: `docs/DESIGN.md`.
- **Map:** diffed markers, pixel-space clustering with a place card for same-site groups, a camera
  that frames into the uncovered part of the map (and follows filters, search, eras, routes and
  closing), OSM-anchored place names, Esri World Hillshade under Summer/Parchment, route lines.
- **Story:** editorial order (masthead with dateline + certainty, lede with "explain like I'm 12",
  at-a-glance ledger, the story, chain of events, how sure are we, numbered sources), a "where in
  Iceland" locator, Earlier/Later, route stepper and end card, follow-a-person (`state/people.ts`).
- **Plumbing:** one store (`useExplorer`), Back closes a story, `/event/<id>/` URLs (trailing slash =
  the prerendered page with its own share tags), a share card (`public/og-image.png`), the Icelandic
  event overlay lazy-loaded, the 1590 plate as WebP.
- **Also on main:** the `disaster` event type (verdigris, hazard glyph) and two new events,
  `axlar-bjorn-1596` and `spiramalid-1943`.

An independent QA critic reviewed three rounds. Its last scores (before the final blocker fix):
visual 8, desktop 8.5, mobile 5.5, cartography 6.5, storytelling 8.5, accessibility 7.5,
performance 7, overall 7 — "about 8 once the phone welcome-card loop is fixed" (it now is, but that
fix hasn't been re-reviewed). Mobile and cartography are the weakest areas.

**Progressive-disclosure pass (2027-01-01, on local `main`; not yet pushed or deployed):** stories open as a brief
and expand on request, one-row time dock, shorter welcome card, Surprise me always reachable. See
`docs/DESIGN.md` §1b.

## Next steps, in priority order

### P1 — do first
- [ ] **Icelandic text for the two new events** — `axlar-bjorn-1596` and `spiramalid-1943` have no
      `events.is.ts` entry, so Icelandic visitors see them in English (validator warning).
- [ ] **Check the production deploy** on https://map.gunnthor.is: the redesign loads, `/event/<id>/`
      serves the prerendered page (view-source shows the event's own `og:title` and
      `og:image`), `/event/<id>` without the slash still works, a shared link unfurls with the card,
      `/assets/*` gets the immutable `Cache-Control` from `vercel.json`.
- [ ] **Real-device testing** — everything so far was Chromium + Playwright emulation. Try iOS
      Safari and Android Chrome (bottom-sheet drag and scroll hand-off, `100dvh`/safe areas, the
      keyboard over the search view, `backdrop-filter`) and desktop Firefox/Safari.
- [ ] **Regenerate the share card** — the committed `public/og-image.png` predates the two new
      events, so their seals are missing (see "Regenerate the share card" below).
- [ ] **Re-run the QA critic** (`.claude/agents/qa-critic.md`) for a fresh, evidence-based score;
      its round-3 report is summarised in the issues below.

### P2 — known issues from QA (round 3)
- [ ] Phones: the overview still has a ~17-event cluster around Reykjavík/Þingvellir. Ideas: a
      slightly closer default zoom on phones, or a list view of the cluster on tap (place card).
      The two "overview: individual events" checks in `scripts/e2e/regressions.mjs` fail until
      this is fixed.
- [ ] Cormorant titles: the acute on "í" collides with "V" ("Víg", "Víðines") — the font's V+í
      kerning. Options: `font-kerning: none` on titles, or a targeted fix.
- [ ] 320×568 during a route: the peek has no room for the summary line (title, date, certainty and
      the full-story button only).
- [ ] The story eyebrow ("BURNING · AGE OF THE…") truncates at 320px.
- [ ] Place labels can sit under the top chrome or be clipped by the folio; map controls can cover
      an edge marker.
- [x] `#event=bogus` — QA once saw no "not found" toast; `scripts/e2e/regressions-2.mjs` passes
      (re-checked 2026-10-31). Watch it on the real deploy.
- [ ] Every event shares one share image. Per-event images would need generating at build time
      (e.g. satori + resvg) or committing pre-rendered PNGs.
- [ ] The E2E touch-target check flags the sheet handle and credits ⓘ — false negatives: their 44px
      hit areas are `::before` pseudo-elements the check can't see. Teach the check about them.
- [ ] CSS grew to ~115 kB raw / 24 kB gzip (was 44/13). Worth a trim pass.
- [ ] Pre-existing: `tsc -p tsconfig.node.json` reports errors in `vite.config.ts` (not part of the
      build, which bundles the config itself).

### Decisions for the owner (data / product)
- [ ] `njalsbrenna-1011`: the English base has `name: 'Njálsbrenna'` and the English
      `icelandicName: 'Burning of Bergþórshvoll'` — swapped? In English mode the English alternate
      gets marked `lang="is"`.
- [ ] Era naming: event `period` text says "Age of the Sturlungs" where the timeline says
      "Sturlung Age".
- [ ] "Probably Legends" is built from `confidence: 'low'`, which includes `reformation-1550`
      (its note calls it rock-solid). Re-rate the event or build the route from the `legendary` flag?
- [ ] Back closes a story but doesn't step back through earlier stories (by design — stories
      replace one history entry). Change if wanted.
- [ ] A story outside the current search stays open (by design — the map frames the matches plus
      the open story). Eras do close an out-of-range story.

### Ideas, when there's appetite (see `docs/IDEAS.md`)
- Animated route for Tyrkjaránið (reuse the route-line code in `components/map/overlays.ts`).
- Clickable place names inside stories that fly the map there.
- Road-trip mode (events ordered along the Ring Road / Golden Circle).
- Phase-by-phase "battle chapters" for Örlygsstaðir or Flugumýri.

## How-tos

### Add an event type
Touches: `src/types` union · `EVENT_CONFIG` + `EVENT_TYPES` (`utils/eventConfig.ts`) ·
`--type-<id>` in `styles/tokens.css` (bone glyph `#f6f1e7` on it must be ≥ 4.5:1) · a glyph in
`TYPE_GLYPHS` (`components/icons/paths.ts`) · `.seal--<id>` (`components/ui/ui.css`) · `.ev--<id>`
(`map/map.css`) · `.tl-tick--<id>` (`timeline/timeline.css`) · labels in
`i18n/strings/common.ts` (both languages) · `EVENT_TYPES` in `scripts/validate-events.ts` · the
README table. TypeScript catches the Record entries; nothing catches a missing CSS class.

### Regenerate the share card
`public/og-image.png` (1200×630) is static: the wordmark plus every event plotted on the Natural
Earth outline (`src/data/icelandOutline.ts`) as its type seal. Regenerate it after adding events or
changing the palette: `npx tsx scripts/e2e/share-card.ts` from the repo root (setup in
`scripts/e2e/README.md`).

### Verify a change
`npm run build`, `npm run preview`, then the `verify` skill or `scripts/e2e/` (README there).

## Gotchas learned the hard way
- **A still screenshot can't show a feedback loop.** The phone welcome card once flipped between two
  heights every frame; it took a per-frame measurement to see it (`scripts/e2e/stability.mjs`).
- **Never derive an element's position or size from an inset it reports itself** (`--inset-*` is the
  sum of all reporters). Use `--dock-h` or the element's own box instead.
- **`maxBounds` clamps camera pans.** On phones the viewport is taller than Iceland at whole-island
  zoom; the bounds in `components/map/geo.ts` are deliberately a viewport of sea wide.
- **Fractional zoom draws hairline tile seams in Chromium** — `outline: 1px solid transparent` on
  `.leaflet-tile` (map.css) removes them.
- **Esri World Shaded Relief has no real detail for Iceland past z7** — use World Hillshade.
- **Measure animated panels by their layout box** (`offsetLeft`/`offsetHeight`), not
  `getBoundingClientRect`, or the inset is reported mid-slide.
- Overpass regexes with non-ASCII letters failed from Git Bash; use `.` wildcards
  (`Reykjav.k`) and send a User-Agent.

# Sagas of Blood & Fire — guide for Claude Code

An interactive atlas of Iceland's dramatic history (53+ events, EN/ÍS), live at
https://map.gunnthor.is. React 18 + TypeScript + Vite + react-leaflet, static on Vercel —
pushing `main` deploys to production.

**Start here:** `docs/TODO.md` (current status, open issues, next steps) and `docs/DESIGN.md`
(the design system and the contract between UI areas).

## Commands
```bash
npm run dev               # http://localhost:5173
npm run build             # validate-events + tsc + vite build + per-event pages + sitemap
npm run preview           # serve the build at http://localhost:4173
npm run validate-events   # data checks only
```
Browser verification: the `verify` skill (`.claude/skills/verify/SKILL.md`) and the Playwright
suites in `scripts/e2e/` (see its README). There is no unit-test suite.

## Map of the code
- `src/state/explorer.tsx` — the one store (`useExplorer()`): selection (by id), filters, search,
  routes (tours + follow-a-person), autoplay, URL sync, Back, Escape base layer.
- `src/state/layout.ts` — layout mode + the **insets contract** (floating panels report the
  viewport edge they cover; the map frames into what's left).
- `src/components/{map,story,timeline,chrome}/` — the four UI areas; `ui/` primitives; `icons/`
  (UI icons + event-type glyphs shared by React and Leaflet HTML).
- `src/styles/tokens.css` — every colour/size/z-index/motion value. Area CSS uses tokens only.
- `src/i18n/strings/*.ts` — UI copy, one file per area, both languages (TypeScript enforces both).
- `src/data/` — events (`events.ts` + Icelandic overlay `events.is.ts`), tours, clans, glaciers,
  place names, Iceland outline.

## Rules
- **Never invent historical facts**, quotations, images, dates or casualty figures. Content comes
  from `src/data`; components only present it.
- **Coordinates are OSM-verified** — geocode anything new via the Overpass API, never by guess.
- Every new event needs an `events.is.ts` entry in natural Icelandic (saga terminology where apt).
- Every user-visible string goes in `src/i18n/strings/<area>.ts` in **both** languages. Icelandic
  declines names: keep person names in the nominative in templates.
- A new event *type* touches many files — see the checklist in `docs/TODO.md`.
- Don't push `main` without the owner's go-ahead (it deploys to production).
- Specialist subagent definitions live in `.claude/agents/` (creative-director, ux-architect,
  cartographer, frontend-engineer, mobile-specialist, story-editor, a11y-perf-engineer, qa-critic).

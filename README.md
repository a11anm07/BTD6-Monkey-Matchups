<p align="center">
  <img src="public/atlas.svg" alt="Monkey Matchups" width="64" height="64" />
</p>

<h1 align="center">Monkey Matchups</h1>

<p align="center">
  An interactive Bloons TD 6 field guide for exploring hero and tower synergies, crosspath costs, hero level progression, and Monkey Knowledge interactions.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Bloons_TD_6-v58.1-263d30?style=flat-square" alt="Bloons TD 6 v58.1" />
  <img src="https://img.shields.io/badge/React-19-263d30?style=flat-square" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-263d30?style=flat-square" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Vite-6-263d30?style=flat-square" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Cloudflare_Workers-Static_SPA-263d30?style=flat-square" alt="Cloudflare Workers" />
</p>

<p align="center">
  <img src="docs/screenshots/catalog.png" alt="Monkey Matchups catalog showing Heroes and Monkeys with search, category filters, and CHIMPS Mode toggle" width="100%" />
</p>

## Dataset at a glance

Built against **Bloons TD 6 v58.1** data compiled from structured JSON sources in `research/`.

| Collection | Count | Details |
| --- | ---: | --- |
| Monkeys | 27 | Primary (7), Military (7), Magic (7), Support (6) — all 15 upgrades each plus 14 Paragons |
| Heroes | 18 | Full Lv. 1–20 descriptions with synergy milestone callouts |
| Monkey Knowledge | 145 | Primary (32), Military (32), Magic (25), Support (28), Heroes (13), Powers (15) |
| Synergy links | 421 | 371 curated + 50 synthesized direct MK links (182 CHIMPS-legal), ranked `S`, `A`, or `B` |

## What it does

### Field-guide catalog and CHIMPS Mode
Browse all 45 heroes and monkeys in grid or list view, filter by type or tower category, and sort by name, Medium base cost, or synergy count. Press `Alt + /` to search across names, roles, categories, summaries, and Paragon titles, or pin favorites locally in `localStorage`.

Flipping **CHIMPS Mode** in the header strips out Monkey Knowledge and CHIMPS-illegal synergies everywhere at once, recalculating catalog counts and updating detail pages in place.

### Synergy Links inspector
Open any hero or monkey to see its partners grouped into same-tower synergies, heroes, monkeys, and Monkey Knowledge. Each partner displays directional badges (`Incoming`, `Outgoing`, `Mutual`, `Combo`) from the open entity's perspective, with live filtering and an optional toggle for class-wide Monkey Knowledge.

Selecting a partner opens the inspector with strength ranks (`S`, `A`, `B`), synergy kinds (`buff`, `debuff`, `economy`, `utility`, `combo`, `mk-upgrade`, `paragon`), exact mechanics, and source/target upgrade notes. Expandable tables below list every direct synergy and applicable class-wide or global Monkey Knowledge.

<p align="center">
  <img src="docs/screenshots/synergy-links.png" alt="Synergy Links panel for Adora showing partner groups, direction badges, and the Super Monkey Blood Sacrifice detail inspector" width="100%" />
</p>

### Interactive crosspath builder and pricing
Every tower page includes a crosspath builder that enforces BTD6's two-path and tier-2 locking rules while updating base, upgrade, and total costs across **Easy**, **Medium**, **Hard**, and **Impoppable** difficulties. Click upgrade cards directly to step tiers, jump to any of the six Tier-5 builds (`5-2-0`, `5-0-2`, `2-5-0`, `0-5-2`, `2-0-5`, `0-2-5`), inspect Paragon costs and effects, or expand the table of all 63 valid crosspaths filtered by primary path.

<p align="center">
  <img src="docs/screenshots/crosspath-builder.png" alt="Dart Monkey upgrades and crosspath builder set to 5-2-0 on Hard difficulty" width="100%" />
</p>

### Hero levels and coverage strip
Hero pages list all 20 levels with a **Synergy milestones only** toggle that filters down to levels with partner interactions. Both hero and tower headers surface placement (`Land`, `Water`, `Land / Water`), XP speed or Paragon name, role tags, a 9-attribute coverage checklist (`Camo`, `Lead`, `Purple`, `DDT`, `MOAB`, `Economy`, `Buff`, `Debuff`, `Cooldown`), and a direct link to the Bloons Wiki.

## Getting started

Requires **Node.js 20+**.

```bash
git clone https://github.com/a11anm07/BTD6-Monkey-Matchups.git
cd BTD6-Monkey-Matchups
npm install
npm run dev
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build:data` | Validate `research/*.json` and compile `src/data/generated*.json` |
| `npm run build` | Compile datasets, run `tsc --noEmit`, and build `dist/` |
| `npm run typecheck` | Type-check with TypeScript without emitting files |
| `npm test` | Run the Vitest test suite |

## Architecture and data pipeline

```text
research/                 Source JSON for towers, heroes, upgrades, levels, MK, and synergies
scripts/
  compile-research.mjs    Validates references, normalizes CHIMPS flags, compiles output bundles
  fetch-upgrades.mjs      Pulls tower upgrade and hero level data from Bloons Wiki
  fetch-images.mjs        Downloads and saves hero portrait and tower icon artwork
src/
  data/                   Compiled catalog (generated-catalog.json) and full dataset (generated.json)
  engine/                 Pre-indexed synergy query engine (synergyEngine.ts) and crosspath pricing (crosspaths.ts)
  components/             Catalog, Synergy Links inspector, crosspath builder, hero levels, and site chrome
public/                   App icon (atlas.svg), trimmed WebP portraits/icons, and credits
wrangler.jsonc            Cloudflare Workers static SPA configuration
```

Running `npm run build:data` checks that every synergy endpoint, Monkey Knowledge prerequisite, affected entity ID, and local image path exists, enforces `chimpsLegal: false` on any edge touching Monkey Knowledge, and synthesizes direct links for single-tower and single-hero Monkey Knowledge entries that are not already hand-curated. It emits two deterministic bundles:

- `src/data/generated-catalog.json` — lightweight catalog data loaded immediately on startup.
- `src/data/generated.json` — full upgrades, hero levels, Monkey Knowledge, and synergy graph loaded on demand when opening an entity page.

## Tech stack

- **UI:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Lucide icons, Fontsource (`Lilita One` and `Nunito`)
- **Testing:** Vitest, Testing Library, `jsdom`
- **Deployment:** Static SPA configured for Cloudflare Workers via [`wrangler.jsonc`](wrangler.jsonc)

## Credits

Monkey Matchups is an unofficial fan reference guide and is not affiliated with Ninja Kiwi. Bloons TD 6 hero portraits and tower icons are copyright Ninja Kiwi; see [`public/images/CREDITS.md`](public/images/CREDITS.md) for asset sources.

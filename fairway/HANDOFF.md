# Fairway handoff

Fairway is a Vite + React + Three.js teaching lab for the Namibia to Finland chilled-beef lane. The Day 1 workbook lane stays locked. Other lanes are planning cases.

## Run

Inside Threadwise, `npm run dev` and `npm run build` build Fairway into
`public/fairway`; the app is served at `/fairway`. It has its own package pins
and Vite base, so it never enters Threadwise's React/CSS/Three bundle.

The simulator entry is `#/` — the seat-first landing. Mission 01 plays at
`#/mission`; the editorial workbook story has moved to `#/lane`. The simulator
uses its own shell (no editorial mast/footer) while the lane and rooms keep the
original Fairway mast.

Standalone:

```bash
npm install
npm run dev
```

Build and check the workbook lock:

```bash
npm run verify:model
npm run build
```

The build runs `verify:model` as `prebuild`. `scripts/emit-atlas.mjs` writes
`public/atlas` first. The standalone dev/preview proxy forwards `/api/fairway`
to Threadwise (`FAIRWAY_API_ORIGIN`, default `http://127.0.0.1:8080`).

## Mission 01 boundary

- `src/missions/` is the pure mission layer: workbook-safe decision replay,
  provenance facts, checks, mastery evidence and the mission source pack.
- `src/pages/Landing.tsx` is the seat-first simulator entry: a 3D lane hero,
  Producer / Buyer / Intermediary chairs, saved-run states and the live
  regulatory chip. It writes the chosen seat through `src/missions/progress.ts`.
- `src/pages/Mission.tsx` is the guest-first control room (Producer, Buyer,
  Intermediary; 12 MT pilot → 44 MT baseline). It has a live cycle day, compact
  role instruments, an operational chain board with node inspection, a
  counterparty negotiation reply, an evidence workbench, route comparison, a
  decision dock and a separate debrief. Progress is localStorage only.
- `src/missions/runtime.ts` now folds an event ledger over the workbook cycle:
  container lots, cash movements, cost/revenue to date, a working-capital
  facility and a day-level balance. The totals and cash cycle stay workbook-locked;
  the ledger timing and facility sizing are explicit teaching assumptions.
- `src/spatial/ops.ts` is the 3D operational layer. `SpatialVoyage` projects
  node markers, cargo columns and clickable labels into the actual Three.js
  scene from the run's lots and facility state.
- `src/missions/role.ts` defines each chair's mandate and outcome: producer
  retailer commitment, buyer lower-landed-route, intermediary buyer outside
  option. Private books stay private: hub margin is hidden from buyer/producer
  in the cockpit and AI context, and counterparty floors are no longer shown.
- `src/missions/negotiation.ts` now supports two offer rounds and a real
  walk-away. Holding a refused offer or refusing a second counter ends the order
  and sends the run to a lost-order debrief. The terms policy remains a labeled
  role-play overlay; the hub cap is workbook-derived.
- `src/missions/negotiation.ts` is a deterministic role-play terms policy.
  Buyer, supplier and hub counterparts accept or counter the learner's actual
  terminal/manufacturer offer. The hub counter uses the workbook's margin cap;
  the terms policy is labelled separately from workbook outputs.
- `src/missions/scenario.ts` is the debrief shock lab: baseline versus delay,
  cold-chain hold, weaker euro, tight capacity and the live market-access
  suspension as a hard stop. `src/components/ScenarioLab.tsx` renders it.
- `src/missions/transfer.ts` and `/api/fairway/transfer` implement the unseen
  transfer case. The workbook decides the route and break-even; the AI examiner
  only assesses whether the learner's reasoning supports it and cannot override
  the route verdict.
- `src/missions/challenge.ts` and the debrief "Challenge another chair" button
  create a shareable seat-exchange link. The recipient opens the counterpart
  chair, and the debrief compares each seat's role result.
- `src/missions/record.ts` creates anonymous `FWR1.` learning records (seat,
  decisions, checks, transfer verdict). `src/missions/cohort.ts` aggregates them.
  `src/pages/Cohort.tsx` is the instructor room: paste codes, or create/load a
  live cohort; seat/route/terms/transfer distributions, diagnostic rates, common
  misses, CSV export and a synthetic demo cohort. No names/emails/account ids
  are included.
- Live cohorts use `public.fairway_cohorts` and `public.fairway_cohort_records`
  via `supabase/migrations/20261230000000_fairway_cohort.sql`, with a service-role
  `/api/fairway/cohort` endpoint. The code is the capability; students submit
  from their debrief with the cohort code (or the `?cohort=` student link). The
  service-role tables are RLS-locked with no anon/authenticated policies.
- /api/fairway/cohort supports create, load and submit. It validates the FWR1
  record, upserts by the stable `seat:startedAt` run key and never exposes a
  student name, email or account id. Until the migration is applied, the
  instructor room shows a migration-required message and the local room still
  works.
- The debrief offers a downloadable decision memo and a "Copy learning record"
  action. The transfer verdict is now stored in the local progress record.
- The six checks are diagnostics, not the mastery gate; the transfer bench is
  the gate.
- The 3D first mission stage reuses the existing spatial voyage at the chosen
  route and volume; it does not add a second three.js scene. When WebGL is
  unavailable it falls back to the existing 2D corridor map.
- `/api/fairway/coach`, `/api/fairway/debrief` and `/api/fairway/transfer` live
  in Threadwise, not here. They replay the decision log through this workbook
  engine. They use the existing DeepSeek key and do not add xAI/Grok calls or
  new AI accounts.
- Mission 01 still never creates or reads gameplay tables for a solo run. The
  only `fairway_*` tables are the opt-in instructor cohort tables above. The
  seat exchange remains a link/local-state feature.

## Architecture

- `src/App.tsx` holds the lane, the workbook lock, and the rooms.
- `src/pages/Home.tsx` is the scroll voyage. The left panel reads the same cost clock as the globe.
- `src/spatial/SpatialVoyage.tsx` is the 3D voyage: globe, follow cameras, HUD callout, and landed-cost ledger.
- `src/spatial/detailPatch.ts` streams close-range Sentinel-2 tiles, applies the restrained grade, and drapes Namibia and Baltic relief.
- `src/spatial/lanePath.ts` builds the lane. The inland truck follows `B2_WINDHOEK_WALVIS`.
- `src/spatial/road.ts` draws the B2 as a thin asphalt ribbon with a shoulder.
- `src/spatial/fleet.ts` loads the ship, feeder, aircraft, tractor, and reefer trailer, plus wake, contrail, and dust.
- `src/model.ts` is the landed-cost model. `scripts/verify-model.ts` checks it against the workbook.
- `src/pages/Method.tsx` records the cost method and the imagery and model credits.

## Workbook lock

Namibia chilled beef to Helsinki by sea, via Rotterdam:

- Direct €16.01/kg
- Rotterdam hub €17.39/kg
- Break-even 12.1 MT

`npm run verify:model` must keep those figures. Do not retune the workbook constants to chase a screenshot. The original XLSX/CSV workbook was not present in the source repository; the lock is the constants plus the verifier.

The left story panel, the spatial callout, and the ledger running total use `costProgress(storyProgress(...))` so they stay on the same stage and euro figure.

## Licences and credits

- Close imagery: EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2020. The 2020 viewing tiles are CC BY-NC-SA 4.0 and are used here for this non-commercial teaching project. Credit stays on the map and on Method.
- Globe: NASA Blue Marble Next Generation, NASA Black Marble, GEBCO elevation and bathymetry, NASA cloud composite. Public domain; NASA asks for credit.
- Relief: Mapzen / AWS Terrain Tiles for the Namibian escarpment and the Baltic coast.
- B2 alignment: OpenStreetMap, © OpenStreetMap contributors.
- Borders: Natural Earth.
- Fleet models: Mint CC0 container ship, freighter, cargo aircraft, tractor, and refrigerated trailer. Credit is not required; Method names them.

## Remaining gaps

- Vehicles are larger and the follow cameras are lower, but they still sit a little under a fifth to a quarter of frame height.
- The dust trail behind the truck is faint.
- Vuosaari harbour is on the arrival path, but the Baltic frame still reads as dark archipelago water more than a readable harbour.
- The feeder wake is softer and shorter than the old bright strip, and it can still read as a thin trail.
- Air ground is less yellow than before, and the horizon is in frame, but the desert grade is still warm.
- Namibia close imagery is quieter than the old neon orange; some dune colour is now a little grey.


## Fairway World (v6)

The product front is now a persistent career sandbox, not Mission 01.

- `src/world/types.ts`: seats, firms, lanes, opportunities, contracts, news, save state.
- `src/world/data.ts`: three seats, three lanes, nine companies, founder/employee starts, salary/authority ladder, seeded first offers.
- `src/world/engine.ts`: deterministic ledger, contract settlement, salary, authority, promotion, save/load, AI turn application and bounded effects.
- `src/world/WorldAtlas.tsx`: live atlas with lanes and open-opportunity markers.
- `src/pages/WorldLanding.tsx`: the new default entry at `/#/`: seat, founder/employee, company, name, continue.
- `src/pages/World.tsx`: the desk at `/#/world`: map, Director, quick actions, free-form action, offers, contracts, career and feed.
- `src/components/SimHeader.tsx`: World is primary; the old mission is `Guided case` at `#/case`.
- `src/lib/fairway/world.server.ts` + `src/routes/api/fairway/world.ts`: World Director endpoint using the existing DeepSeek route.
- `src/lib/fairway/world.test.ts`: engine tests.

Design rules:
- The AI owns narrative, news, new offers and bounded consequences. It does not own money, time, authority, contracts or promotions.
- The engine clamps cash, authority, volume, prices, days and market moves. The client fallback still advances time if the Director fails.
- The world is single-player and guest-first for now. The save is `fairway:v1:world:save` in local storage; no gameplay cloud table is used.
- The beef lane is anchored to the locked workbook; coffee and seafood are clearly labelled scenario lanes.
- The old guided mission and cohort room remain available as the reference/teaching layer.


### Phase 2: the living career

- `catchUpWorld` advances up to five days when the saved `savedAt` is old
  (one world day per four real hours away): contracts settle, salary posts,
  promotions land and the lanes drift. The desk shows a "While you were away"
  report and narrates the catch-up in the Director panel.
- `careerOffers`: the AI can generate one rival offer per turn for employees.
  The engine sanitises it to a known rival company and a career level, and the
  player can accept or decline. Accepting moves the employer, clears the old
  employer's pipeline, resets trust, and seeds a new desk.
- `foundFirm`: an employee with at least EUR 15,000 personal capital can leave,
  pay EUR 3,000 setup, and turn the rest into a founder balance sheet. The old
  employer's contracts stay behind; a small seed offer book is created.
- `advanceWorldDays` now drifts lane prices deterministically each day, so the
  world moves even when the AI is not called.
- Existing saves are normalised on load for `careerOffers` and company focus.


### Visual redesign: daylight desk

The world UI no longer uses the dark AI-terminal language. It is now a light
paper-and-ink trading desk: cream background, atlas map, serif headlines,
sentence-case interface labels, plain buttons, and a compact market note. The
"World Director" persona, "live world" chips, "nothing is scripted" copy,
cinematic intro and custom cursor are gone. The AI remains the engine, but it
writes a concise market bulletin; it is no longer a character in the interface.
The world routes use `WorldHeader`; the old guided case and cohort keep
`SimHeader`.

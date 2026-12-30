# Threadwise — Spatial Intelligence OS

Threadwise runs locally as a TanStack Start / Vite app. Supabase supplies
accounts and cloud sync; DeepSeek, Gemini, and OpenAI power all AI features.

## The Architecture
Threadwise is an AI-powered intelligence machine consisting of:
1. **The Discourse Lab (Reading Room):** Ingests documents/URLs and uses AI to perform forensic linguistics, find logical fallacies, run Cross-Source synthesis, and identify "Blind Spots" (The Dog That Didn't Bark).
2. **The Canvas (War Room):** A React Flow spatial graph. It handles smart-wiring (auto-connecting insights), semantic auto-layout (`intelligentTidy`), and AI Red Teaming. Sources are anchored as "Dossier" nodes, and blind spots as dashed "Omission" nodes.
3. **Briefing Mode:** A cinematic presentation tool that glides the camera across the canvas, dimming the background and showing the active node's intelligence in a frosted-glass side panel.

## Start locally

1. Install [Bun](https://bun.sh), then run `bun install` in this folder.
2. Copy `.env.example` to `.env.local` and fill in its values. Add your
   server-only `DEEPSEEK_API_KEY`. To test AI before setting up accounts, set
   `ALLOW_LOCAL_AI_UNAUTHENTICATED=true`; it works only on localhost and must
   never be deployed.
3. Run `bun run dev` and open the local URL Vite prints (usually
   `http://localhost:3000`).

Use `bun run build` for a production build and `bun run preview` to serve it
locally. Never use `VITE_DEEPSEEK_API_KEY`: browser variables are public.

## AI Configuration

The default is `deepseek-chat`. Set `DEEPSEEK_MODEL` to choose a different
DeepSeek chat model. The app calls DeepSeek's OpenAI-compatible
`https://api.deepseek.com/v1` endpoint from server routes only. 
Gemini and OpenAI are used for specific multi-model consensus and cross-source tasks.

## Fairway

Fairway is served as a separate static document under `/fairway` from this same
deployment. It has its own React / Three.js / Vite toolchain under `fairway/` and
builds into `public/fairway`; the Threadwise React tree never imports it.

```bash
npm run build:fairway   # verify the workbook lock, then build to public/fairway
npm run build           # Fairway first, then Threadwise
npm run dev             # prebuilds Fairway, then serves the normal dev server
```

The `/fairway` entry is seat-first: a cinematic 3D lane, three chairs and a
36-minute Mission 01 control room. The cockpit now has an event-folded cycle with container lots,
cash ledger, inventory, documents and a working-capital facility, 3D node markers
and clickable projected labels, role mandates with private books, two-round
counterparty negotiation with real walk-aways, an evidence workbench, a stress
lab, a transfer bench, a shareable seat exchange and an instructor cohort room at
`/fairway/#/cohort`. The cohort room works from pasted record codes or a live
cohort code backed by `fairway_cohorts` / `fairway_cohort_records`. The editorial
workbook story stays available at `/fairway/#/lane`.

Mission 01 is guest-first: progress stays in `localStorage` and no Supabase
`fairway_*` tables exist yet. The coach uses the existing server-side DeepSeek
key at `/api/fairway/coach`, `/api/fairway/debrief` and
`/api/fairway/transfer`. No xAI/Grok calls and no new AI account are required. See `fairway/HANDOFF.md` for the mission boundary,
source pack and remaining accuracy gaps. Live cohort persistence requires the
additive migration in `supabase/migrations/20261230000000_fairway_cohort.sql`.

## Google sign-in and cloud sync

Threadwise uses Supabase for accounts and cloud sync. Create a Supabase project,
then add its Project URL and publishable key (`VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY`) to Vercel and `.env.local`. In Supabase, enable **Authentication → Providers →
Google**, supply Google OAuth client credentials, and add
`http://127.0.0.1:3000/auth/callback` (and
`http://localhost:3000/auth/callback`) to the allowed redirect URLs. Add your
production callback too, for example
`https://threadwise-beta.vercel.app/auth/callback`. The app now uses Supabase's
Google OAuth directly; it does not require
Lovable, GitHub, or Vercel to run locally.


## Fairway World

Fairway now opens on a persistent, AI-run career sandbox. Choose Supplier, Buyer or Middleman, then either found a small firm or join a company and climb from Analyst to Director. The world engine owns cash, authority, contracts, time and promotion; the AI World Director generates market events, opportunities, counterparties and bounded consequences for free-form actions. The locked Namibia–Finland mission remains available as the guided case.


The world also continues while the tab is closed: contracts settle, salary posts and lanes drift, up to a five-day catch-up. Employees can be recruited by rival companies and can eventually leave to found their own firm.


The world interface is a daylight paper-and-ink desk: a world atlas, plain company status, a short market note, and one action bar. The AI is the engine behind the market, not a narrator character.

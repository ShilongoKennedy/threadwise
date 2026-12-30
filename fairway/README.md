# Namibia → Finland Beef Supply Chain Simulator

Day 1 interactive lab for LUT University Master’s in Supply Management. The web simulator is locked to the verified landed-cost workbook: Direct import versus a Rotterdam hub, Incoterms 2020, cold-chain delay, volume break-even, and three trading seats.

This copy is the Fairway sub-app inside Threadwise. Threadwise builds it to
`public/fairway` and serves it at `/fairway`; Mission 01 opens on a seat-first
landing and plays Producer, Buyer and Intermediary seats in a 3D control room
with local guest progress, a day-level cycle, counterparty negotiation, a stress
lab, a transfer bench, a seat-exchange link and an instructor cohort room at
`/fairway/#/cohort` with optional live cohorts backed by the `fairway_*` tables.
The editorial workbook story is at `/fairway/#/lane`. The standalone instructions below still work for model and
visual work.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Verify the model

```bash
npm run verify:model
npm run build
```

See `HANDOFF.md` for the voyage architecture, workbook lock, licences, and remaining gaps.

Fresh Namibian beef is temporarily suspended under Regulation (EU) 2026/2238. The lab models normal EU–SADC EPA trade economics.

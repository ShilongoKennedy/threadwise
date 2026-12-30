import type { Inputs, Seat, Simulation } from "./model";
import { BASELINE } from "./model";
import { originById } from "./lanes";

export interface Scenario {
  id: string;
  kicker: string;
  title: string;
  blurb: string;
  inputs: Inputs;
  debrief: (sim: Simulation) => string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: "boutique",
    kicker: "01",
    title: "Boutique Importer",
    blurb: "12 MT/yr",
    inputs: { ...BASELINE, mode: "Chilled", annualMt: 12 },
    debrief: (sim) =>
      sim.cheaper === "hub"
        ? `At ${sim.inputs.annualMt} tonnes Direct still pays for whole containers. The boxes are only ${Math.round(sim.direct.fillRate * 100)}% full, and the ${sim.hubName} hub lands cheaper. A small buyer should take cleared stock from the hub, and look at Direct again once orders fill a container.`
        : `At ${sim.inputs.annualMt} tonnes the boxes are ${Math.round(sim.direct.fillRate * 100)}% full, and Direct already lands cheaper than the ${sim.hubName} hub. A small buyer still carries the cost of running its own import, so the hub can stay the safer first contract.`,
  },
  {
    id: "nordic",
    kicker: "02",
    title: "Retail Chain Scale-Up",
    blurb: "110 MT/yr",
    inputs: { ...BASELINE, mode: "Chilled", annualMt: 110 },
    debrief: (sim) =>
      sim.cheaper === "direct"
        ? `At ${sim.inputs.annualMt} tonnes the containers fill and the fixed costs spread out. Direct beats the ${sim.hubName} hub by €${sim.savingPerKg.toFixed(2)} a saleable kilo on ${sim.laneTitle}, because the hub adds a margin to every kilo. This is the volume where a retail chain can run its own import.`
        : `At ${sim.inputs.annualMt} tonnes the ${sim.hubName} hub is still cheaper on ${sim.laneTitle}. The volume has not yet covered Direct’s own import costs and empty space in the boxes. Keep buying cleared hub stock until the orders fill the containers.`,
  },
  {
    id: "bcp",
    kicker: "03",
    title: "10-Day Border Hold",
    blurb: "5.5% delay risk",
    inputs: { ...BASELINE, mode: "Chilled", delayRisk: 0.055 },
    debrief: (sim) =>
      `A hold on ${sim.laneTitle} uses up shelf life and raises loss on Direct. The hub takes only half of that delay risk, so more of its kilos stay saleable. After the hold, Direct has ${Math.round(sim.remainingShelf.direct)} days of life left and the hub has ${Math.round(sim.remainingShelf.hub)}. That remaining life is what a shop can still sell.`,
  },
  {
    id: "fx",
    kicker: "04",
    title: "Net 60 + Currency Swing",
    blurb: "Net 60 · −10% FX",
    inputs: { ...BASELINE, payTerm: "Net 60", fxShift: -0.1 },
    debrief: (sim) =>
      `A 10% fall in the euro against the ${originById(sim.inputs.origin).fxName} means one euro buys less, so the euro price of the goods rises by about 11%. Net 60 means the buyer pays sixty days after delivery. That helps the buyer’s cash, but the ${originById(sim.inputs.origin).country} exporter waits while the currency moves. Cash timing and the exchange rate now matter more than the freight rate.`,
  },
];

export const KRALJIC = [
  {
    id: "bottleneck",
    name: "Bottleneck",
    risk: "High supply risk",
    spend: "Low to moderate spend",
    tactic: "Secure supply",
    body: "Few approved sources, a long haul, or a short shelf life put the buy here. Dual-source, keep hub buffer stock, and do not chase the last cent until continuity is safe.",
  },
  {
    id: "strategic",
    name: "Strategic",
    risk: "High supply risk",
    spend: "High spend",
    tactic: "Partner and develop",
    body: "If the range became a signature line with material profit impact, the tactic would shift to a long-term supplier partnership, joint forecasting and shared handling investment.",
  },
  {
    id: "noncritical",
    name: "Non-critical",
    risk: "Low supply risk",
    spend: "Low spend",
    tactic: "Simplify buying",
    body: "Routine packaging, labels and commodity cartons live here. Automate the PO, keep two catalogues, and spend management time elsewhere.",
  },
  {
    id: "leverage",
    name: "Leverage",
    risk: "Low supply risk",
    spend: "High spend",
    tactic: "Use competition",
    body: "Standard goods with many sellers can be tendered. Price, payment terms and volume rebates are the levers.",
  },
] as const;

export const SEAT_COPY: Record<Seat, { label: string; short: string; question: string }> = {
  buyer: {
    label: "Buyer",
    short: "Importer / Retailer",
    question: "Should I import Direct, or buy cleared stock at the hub?",
  },
  exporter: {
    label: "Exporter",
    short: "Origin plant",
    question: "What do the payment rule and the pay date do to my invoice and my cash?",
  },
  hub: {
    label: "Hub",
    short: "Distributor",
    question: "Where is my margin safe, and when does the buyer outgrow me?",
  },
};

export const PAGES = [
  { id: "home", path: "/", index: "00", label: "World" },
  { id: "economics", path: "/economics", index: "01", label: "Costs" },
  { id: "incoterms", path: "/incoterms", index: "02", label: "Who pays" },
  { id: "desk", path: "/desk", index: "03", label: "Three seats" },
  { id: "lab", path: "/lab", index: "04", label: "Shocks" },
  { id: "method", path: "/method", index: "05", label: "Method" },
  { id: "world", path: "/world", index: "05a", label: "Desk" },
  { id: "case", path: "/case", index: "05b", label: "Guided case" },
  { id: "mission", path: "/mission", index: "06", label: "Case mission" },
  { id: "lane", path: "/lane", index: "07", label: "The lane" },
  { id: "cohort", path: "/cohort", index: "08", label: "Cohort" },
] as const;

export type PageId = (typeof PAGES)[number]["id"];

export const ROOMS = [
  {
    path: "/economics",
    index: "01",
    title: "Costs",
    body: "Landed cost, how full the container is, and the yearly volume where Direct becomes cheaper than the hub.",
  },
  {
    path: "/incoterms",
    index: "02",
    title: "Who pays",
    body: "Who books each leg, and the place where the risk of loss leaves the seller.",
  },
  {
    path: "/desk",
    index: "03",
    title: "Three seats",
    body: "Sit as the buyer, the exporter, or the hub, and see how the same lane looks from each chair.",
  },
  {
    path: "/lab",
    index: "04",
    title: "Shocks",
    body: "Place the buy, then try a shock to volume, delay, payment, or the exchange rate.",
  },
  {
    path: "/method",
    index: "05",
    title: "Method",
    body: "Where the freight figures, prices, and duty rules come from, and which lane stays locked.",
  },
] as const;

export const PAGE_TITLE: Record<(typeof PAGES)[number]["id"], string> = {
  home: "Fairway World · Choose your chair",
  economics: "Costs · Fairway",
  incoterms: "Who pays · Fairway",
  desk: "Three seats · Fairway",
  lab: "Shocks · Fairway",
  method: "Method · Fairway",
  world: "Fairway World · Live desk",
  case: "Guided case · Fairway",
  mission: "Mission 01 · Fairway",
  lane: "The locked lane · Fairway",
  cohort: "Cohort room · Fairway",
};

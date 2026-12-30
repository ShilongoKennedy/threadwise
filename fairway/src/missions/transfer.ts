import { simulate, BASELINE, type Simulation } from "../model";
import { mt, num, pct, eurKg } from "../format";
import type { MissionFact } from "./types";

export interface TransferCase {
  id: string;
  label: string;
  title: string;
  prompt: string;
  volume: number;
  delayRisk: number;
  fxShift: number;
  expectedRoute: "direct" | "hub";
  expectedBreakEven: number | null;
  baselineBreakEven: number | null;
  facts: MissionFact[];
  sourceIds: string[];
}

function caseFacts(sim: Simulation, baseline: Simulation): MissionFact[] {
  const route = sim.cheaper;
  return [
    {
      id: "transfer-volume",
      label: "New order volume",
      value: `${mt(sim.inputs.annualMt)} programme`,
      provenance: "assumption",
      sourceIds: ["workbook-01"],
    },
    {
      id: "transfer-direct",
      label: "Direct landed cost under the shock",
      value: eurKg(sim.direct.landedPerSaleableKg),
      provenance: "workbook-locked",
      sourceIds: ["workbook-01", "fairway-method"],
    },
    {
      id: "transfer-hub",
      label: "Hub landed cost under the shock",
      value: eurKg(sim.hub.landedPerSaleableKg),
      provenance: "workbook-locked",
      sourceIds: ["workbook-01", "fairway-method"],
    },
    {
      id: "transfer-cheaper",
      label: "Cheaper route under the shock",
      value: route === "direct" ? "Direct import" : "Rotterdam hub",
      provenance: "derived",
      sourceIds: ["workbook-01"],
    },
    {
      id: "transfer-break-even",
      label: "Break-even under the shock",
      value: sim.breakEvenMt === null ? "not found" : mt(sim.breakEvenMt),
      provenance: "derived",
      sourceIds: ["workbook-01"],
    },
    {
      id: "transfer-base-break-even",
      label: "Break-even before the shock",
      value: baseline.breakEvenMt === null ? "not found" : mt(baseline.breakEvenMt),
      provenance: "workbook-locked",
      sourceIds: ["workbook-01"],
    },
    {
      id: "transfer-fill",
      label: "Direct container fill",
      value: pct(sim.direct.fillRate, 1),
      provenance: "derived",
      sourceIds: ["workbook-01"],
    },
    {
      id: "transfer-boxes",
      label: "Direct containers",
      value: num(sim.direct.containers),
      provenance: "derived",
      sourceIds: ["workbook-01"],
    },
    {
      id: "transfer-delay",
      label: "Delay exposure in this case",
      value: pct(sim.inputs.delayRisk, 1),
      provenance: "assumption",
      sourceIds: ["workbook-01", "one-freight-jan-2026"],
    },
    {
      id: "transfer-fx",
      label: "Euro FX move in this case",
      value: pct(sim.inputs.fxShift, 1),
      provenance: "assumption",
      sourceIds: ["ecb-fx"],
    },
    {
      id: "transfer-shelf",
      label: "Shelf life at arrival on the cheaper route",
      value: `${num(sim.remainingShelf[route], 0)} days`,
      provenance: "derived",
      sourceIds: ["workbook-01"],
    },
  ];
}

function buildCase(
  id: string,
  label: string,
  title: string,
  prompt: string,
  overrides: { volume: number; delayRisk: number; fxShift: number },
): TransferCase {
  const inputs = {
    ...BASELINE,
    annualMt: overrides.volume,
    delayRisk: overrides.delayRisk,
    fxShift: overrides.fxShift,
  };
  const sim = simulate(inputs);
  const baseline = simulate({ ...BASELINE, annualMt: overrides.volume });
  return {
    id,
    label,
    title,
    prompt,
    volume: overrides.volume,
    delayRisk: overrides.delayRisk,
    fxShift: overrides.fxShift,
    expectedRoute: sim.cheaper,
    expectedBreakEven: sim.breakEvenMt,
    baselineBreakEven: baseline.breakEvenMt,
    facts: caseFacts(sim, baseline),
    sourceIds: ["workbook-01", "fairway-method", "one-freight-jan-2026", "ecb-fx"],
  };
}

export const TRANSFER_CASES: TransferCase[] = [
  buildCase(
    "shock-13",
    "Case A · 13 MT under stress",
    "A new order arrives between the old two answers.",
    "The retailer offers 13 MT on the locked lane. A six-day delay exposure has appeared at Rotterdam and the euro is 6% weaker. Which route is cheaper, and what exactly flips it?",
    { volume: 13, delayRisk: 0.06, fxShift: -0.06 },
  ),
  buildCase(
    "recover-16",
    "Case B · 16 MT after the shock clears",
    "The same lane, a larger order, the shock gone.",
    "The delay exposure is back to the workbook baseline and the euro is unchanged. The retailer offers 16 MT. Which route is cheaper, and why is it not the same answer as Case A?",
    { volume: 16, delayRisk: BASELINE.delayRisk, fxShift: BASELINE.fxShift },
  ),
];

export function parseTransferCase(id: string): TransferCase | null {
  return TRANSFER_CASES.find((item) => item.id === id) ?? null;
}

export const TRANSFER_DEFAULT_CASE = TRANSFER_CASES[0];

export function transferOutcomeLine(item: TransferCase): string {
  return `${item.label}: expected ${item.expectedRoute === "direct" ? "Direct import" : "Rotterdam hub"} at ${item.expectedBreakEven === null ? "no break-even" : mt(item.expectedBreakEven)}.`;
}

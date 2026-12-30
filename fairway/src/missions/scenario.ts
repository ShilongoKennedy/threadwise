import { simulate } from "../model";
import type { MissionState } from "./types";

export type ShockId =
  "baseline" | "port-delay" | "cold-hold" | "fx-weak" | "capacity" | "regulatory";

export interface ShockOption {
  id: ShockId;
  label: string;
  summary: string;
  delayRisk: number | null;
  fxShift: number | null;
  hardStop: boolean;
}

export const SHOCK_OPTIONS: ShockOption[] = [
  {
    id: "baseline",
    label: "Locked baseline",
    summary: "The workbook lane with the learner’s decisions and no added shock.",
    delayRisk: null,
    fxShift: null,
    hardStop: false,
  },
  {
    id: "port-delay",
    label: "Port delay",
    summary:
      "A five-day-rise in delay exposure at Rotterdam. The workbook adds hold days and spoilage.",
    delayRisk: 0.06,
    fxShift: null,
    hardStop: false,
  },
  {
    id: "cold-hold",
    label: "Cold-chain hold",
    summary: "A four-percent delay-risk world. Cold-chain and shelf-life pressure rise.",
    delayRisk: 0.04,
    fxShift: null,
    hardStop: false,
  },
  {
    id: "fx-weak",
    label: "Euro weakens 6%",
    summary: "The euro buys fewer Namibia dollars; the locked FOB price moves against the buyer.",
    delayRisk: null,
    fxShift: -0.06,
    hardStop: false,
  },
  {
    id: "capacity",
    label: "Carrier capacity tightens",
    summary:
      "A teaching proxy: a larger delay exposure and a longer cash cycle are the workbook-visible effects.",
    delayRisk: 0.075,
    fxShift: null,
    hardStop: false,
  },
  {
    id: "regulatory",
    label: "Market access suspended",
    summary:
      "The live EU fresh-meat suspension is a hard stop. The workbook cannot price a blocked border.",
    delayRisk: null,
    fxShift: null,
    hardStop: true,
  },
];

export interface ScenarioSnapshot {
  label: string;
  volume: number;
  delayRisk: number;
  fxShift: number;
  directLanded: number;
  hubLanded: number;
  directShelf: number;
  hubShelf: number;
  directDays: number;
  hubDays: number;
  breakEven: number | null;
  directContainers: number;
  hubMarginCap: number | null;
  hardStop: boolean;
}

export interface ScenarioComparison {
  baseline: ScenarioSnapshot;
  branch: ScenarioSnapshot;
  baselineShock: ShockOption;
  branchShock: ShockOption;
}

function labelFor(shock: ShockOption): string {
  return shock.label;
}

export function scenarioSnapshot(state: MissionState, shock: ShockOption): ScenarioSnapshot {
  const inputs = {
    ...state.inputs,
    delayRisk: shock.delayRisk ?? state.inputs.delayRisk,
    fxShift: shock.fxShift ?? state.inputs.fxShift,
  };
  const sim = simulate(inputs);
  const hubBase = simulate({ ...inputs, hubMargin: 0 }).hub.landedPerSaleableKg;
  const hubMarginCap =
    hubBase > 0 ? Math.max(0, sim.direct.landedPerSaleableKg / hubBase - 1) : null;
  return {
    label: labelFor(shock),
    volume: state.volume,
    delayRisk: inputs.delayRisk,
    fxShift: inputs.fxShift,
    directLanded: sim.direct.landedPerSaleableKg,
    hubLanded: sim.hub.landedPerSaleableKg,
    directShelf: sim.remainingShelf.direct,
    hubShelf: sim.remainingShelf.hub,
    directDays: sim.doorToDoorDays.direct,
    hubDays: sim.doorToDoorDays.hub,
    breakEven: sim.breakEvenMt,
    directContainers: sim.direct.containers,
    hubMarginCap,
    hardStop: shock.hardStop,
  };
}

export function compareShock(state: MissionState, shockId: ShockId): ScenarioComparison {
  const baselineShock = SHOCK_OPTIONS[0];
  const branchShock = SHOCK_OPTIONS.find((shock) => shock.id === shockId) ?? baselineShock;
  return {
    baseline: scenarioSnapshot(state, baselineShock),
    branch: scenarioSnapshot(state, branchShock),
    baselineShock,
    branchShock,
  };
}

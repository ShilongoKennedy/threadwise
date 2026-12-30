import { eur, eurKg, mt, num, pct } from "../format";
import type { MissionState } from "./types";

/**
 * A day-level reading of the locked workbook.
 *
 * The workbook only exposes door-to-door days, shelf life and a cash cycle. This
 * layer turns those totals into a readable teaching cycle. It does not change
 * the economics: every cost still comes from the model. The phase split below
 * is an explicit assumption so the learner can see where the numbers come from.
 */
export const RUNTIME_ASSUMPTIONS = [
  "The workbook gives door-to-door days, not a dated sailing schedule. This cycle splits those days into inland 1, ocean 20, Rotterdam dwell 2 direct / 4 hub, feeder 6, plus the workbook delay hold.",
  "Payment events are a day-level reading of the locked payment term; the cash-cycle figure shown in the HUD is the workbook cash cycle.",
  "The live EU fresh-meat suspension is a market-access hard stop, not a cost this workbook can price.",
];

export type RuntimeNodeId = "windhoek" | "walvis" | "rotterdam" | "helsinki";
export type RuntimeTone = "info" | "docs" | "cash" | "risk" | "arrival";

export interface RuntimeNode {
  id: RuntimeNodeId;
  index: string;
  name: string;
  place: string;
  cargoMt: number;
  docsOpen: number;
  cashTied: number;
  cashStatus: "tied" | "released" | "benefit";
  status: "loading" | "departed" | "held" | "arrived" | "waiting";
  note: string;
}

export interface RuntimeEvent {
  id: string;
  day: number;
  node: RuntimeNodeId | "sea";
  title: string;
  detail: string;
  tone: RuntimeTone;
  upcoming: boolean;
}

export interface RuntimeDocument {
  id: string;
  name: string;
  owner: "seller" | "buyer" | "carrier";
  readyDay: number;
  status: "pending" | "ready";
  note: string;
}

export interface RuntimeRisk {
  delayRisk: number;
  extraHoldDays: number;
  fxShift: number;
  coldTarget: string;
  shelfAtArrival: number;
  level: "normal" | "elevated";
}

export interface MissionRun {
  day: number;
  timelineDays: number;
  shipmentDays: number;
  routeProgress: number;
  currentLocation: string;
  currentNode: RuntimeNodeId | "sea";
  shelfNow: number;
  shelfAtArrival: number;
  cashCycleDays: number;
  cashTied: number;
  cashStatus: "tied" | "released" | "benefit";
  inventoryMt: number;
  docsOpen: number;
  risk: RuntimeRisk;
  nodes: RuntimeNode[];
  events: RuntimeEvent[];
  documents: RuntimeDocument[];
  nextEvent: RuntimeEvent | null;
  latestEvent: RuntimeEvent | null;
}

function clampDay(day: number, timelineDays: number): number {
  if (!Number.isFinite(day)) return timelineDays;
  return Math.max(0, Math.min(timelineDays, day));
}

export function buildMissionRun(state: MissionState, requestedDay?: number): MissionRun {
  const { inputs, sim, books, route, volume } = state;
  const dwell = route === "hub" ? 4 : 2;
  const inland = 1;
  const ocean = 20;
  const feeder = 6;
  const hold = Math.max(0, sim.extraHoldDays);
  const shipmentDays = sim.doorToDoorDays[route];
  const cashCycleDays = Math.max(0, books.cashDays);
  const timelineDays = Math.max(shipmentDays, cashCycleDays);
  const day = clampDay(requestedDay ?? timelineDays, timelineDays);
  const hubArrival = inland + ocean;
  const feederDepart = hubArrival + dwell + hold;
  const arrival = feederDepart + feeder;
  const cashTied = day < cashCycleDays ? books.cashTied : 0;
  const cashStatus: RuntimeNode["cashStatus"] =
    cashTied > 0 ? "tied" : cashTied < 0 ? "benefit" : "released";
  const currentLocation =
    day < inland
      ? "Windhoek plant"
      : day < hubArrival
        ? day < hubArrival * 0.5
          ? "Inland reefer"
          : "Walvis Bay → Rotterdam"
        : day < feederDepart
          ? "Rotterdam"
          : day < arrival
            ? "Rotterdam → Helsinki"
            : "Helsinki";
  const currentNode: RuntimeNode["id"] | "sea" =
    day < inland
      ? "windhoek"
      : day < hubArrival
        ? "sea"
        : day < feederDepart
          ? "rotterdam"
          : day < arrival
            ? "sea"
            : "helsinki";
  const shelfNow = Math.max(0, sim.shelfLife - day);
  const shelfAtArrival = sim.remainingShelf[route];

  const documentBase: Array<Omit<RuntimeDocument, "status">> = [
    {
      id: "invoice",
      name: "Commercial invoice",
      owner: "seller",
      readyDay: 0,
      note: "The invoice under the chosen Incoterm.",
    },
    {
      id: "packing",
      name: "Packing list",
      owner: "seller",
      readyDay: 0,
      note: "Container and pallet build.",
    },
    {
      id: "health",
      name: "Health certificate",
      owner: "seller",
      readyDay: 0.5,
      note: "Veterinary and cold-chain release at origin.",
    },
    {
      id: "origin",
      name: "Certificate of origin",
      owner: "seller",
      readyDay: 0.5,
      note: "EPA preference paper for the 0% duty lane.",
    },
    {
      id: "bill",
      name: "Bill of lading",
      owner: "carrier",
      readyDay: inland,
      note: "The main-haul document the bank and buyer can trace.",
    },
    {
      id: "import",
      name: "Import declaration",
      owner: inputs.incoterm === "DDP Helsinki" ? "seller" : "buyer",
      readyDay: hubArrival,
      note: "Customs entry. The workbook assumes normal EPA access.",
    },
    {
      id: "cold",
      name: "Cold-chain log",
      owner: "carrier",
      readyDay: 0,
      note: "Continuous 0–2°C record; a delay is a shelf-life cost.",
    },
  ];
  const documents: RuntimeDocument[] = documentBase.map((document) => ({
    ...document,
    status: day >= document.readyDay ? "ready" : "pending",
  }));
  const docsOpen = documents.filter((document) => document.status === "pending").length;

  const nodeStatus = (id: RuntimeNode["id"]): RuntimeNode["status"] => {
    if (id === "windhoek") return day < inland ? "loading" : "departed";
    if (id === "walvis") return day < inland ? "waiting" : "departed";
    if (id === "rotterdam")
      return day < hubArrival ? "waiting" : day < feederDepart ? "held" : "departed";
    return day < arrival ? "waiting" : "arrived";
  };
  const cargoAt = (id: RuntimeNode["id"]) => {
    if (id === "windhoek" && day < inland) return volume;
    if (id === "rotterdam" && day >= hubArrival && day < feederDepart) return volume;
    if (id === "helsinki" && day >= arrival) return volume;
    return 0;
  };
  const nodeNote = (id: RuntimeNode["id"]) => {
    if (id === "windhoek")
      return day < inland
        ? "Order released; production and loading."
        : "Cargo released to the inland reefer.";
    if (id === "walvis")
      return day < inland
        ? "Waiting for the main-haul departure."
        : "Port cleared; cargo is on the main haul or already beyond.";
    if (id === "rotterdam")
      return day < hubArrival
        ? "Waiting for the vessel."
        : day < feederDepart
          ? `${dwell + hold} day dwell, including ${hold.toFixed(1)} delay hold.`
          : "Feeder departed.";
    return day < arrival
      ? "Waiting for the feeder."
      : "Arrived; shelf life is the remaining constraint.";
  };
  const buildNode = (
    id: RuntimeNode["id"],
    index: string,
    name: string,
    place: string,
  ): RuntimeNode => {
    const nodeCargo = cargoAt(id);
    return {
      id,
      index,
      name,
      place,
      cargoMt: nodeCargo,
      docsOpen,
      cashTied,
      cashStatus,
      status: nodeStatus(id),
      note: nodeNote(id),
    };
  };
  const nodes: RuntimeNode[] = [
    buildNode("windhoek", "01", "Windhoek", "Plant · Namibia"),
    buildNode("walvis", "02", "Walvis Bay", "Port · Namibia"),
    buildNode("rotterdam", "03", "Rotterdam", "Hub · Netherlands"),
    buildNode("helsinki", "04", "Helsinki", "Market · Finland"),
  ];

  const eventBase: Array<Omit<RuntimeEvent, "upcoming">> = [
    {
      id: "order",
      day: 0,
      node: "windhoek",
      title: "Order committed",
      detail: `${mt(volume)} · ${route === "hub" ? "Rotterdam hub" : "direct import"} · ${inputs.incoterm}`,
      tone: "info",
    },
    {
      id: "inland",
      day: inland,
      node: "windhoek",
      title: "Inland reefer released",
      detail: `Windhoek → Walvis Bay. ${inputs.mode} at ${sim.coldTarget}.`,
      tone: "info",
    },
    {
      id: "main-haul",
      day: inland,
      node: "walvis",
      title: "Main haul departs",
      detail: `${route === "hub" ? "Consolidated via Rotterdam" : "Direct booking"} · ${route === "hub" ? "hub dwell 4 days" : "Rotterdam dwell 2 days"}.`,
      tone: "info",
    },
    {
      id: "rotterdam-arrival",
      day: hubArrival,
      node: "rotterdam",
      title: "Arrives Rotterdam",
      detail:
        hold > 0
          ? `${hold.toFixed(1)} days of extra hold are already exposed by the current delay risk. ${eurKg(state.route === "hub" ? sim.hub.landedPerSaleableKg : sim.direct.landedPerSaleableKg)} landed.`
          : `Customs and cold-chain check. ${eurKg(state.route === "hub" ? sim.hub.landedPerSaleableKg : sim.direct.landedPerSaleableKg)} landed.`,
      tone: "docs",
    },
    {
      id: "feeder",
      day: feederDepart,
      node: "rotterdam",
      title: "Feeder departs for Helsinki",
      detail: `Six-day feeder leg. Shelf life at arrival will be ${num(shelfAtArrival, 0)} days.`,
      tone: "info",
    },
    {
      id: "arrival",
      day: arrival,
      node: "helsinki",
      title: "Arrives Helsinki",
      detail: `Door to door in ${num(shipmentDays, 0)} days. Shelf life ${num(shelfAtArrival, 0)} days.`,
      tone: "arrival",
    },
  ];
  if (cashCycleDays > 0) {
    eventBase.push({
      id: "cash",
      day: cashCycleDays,
      node: "helsinki",
      title: "Cash cycle completes",
      detail: `${books.role}. ${num(cashCycleDays, 0)} cash days. Working capital read from the workbook.`,
      tone: "cash",
    });
  }
  if (hold > 0) {
    eventBase.push({
      id: "hold",
      day: hubArrival,
      node: "rotterdam",
      title: "Delay exposure",
      detail: `${hold.toFixed(1)} days of extra hold at current delay risk ${pct(inputs.delayRisk, 1)}.`,
      tone: "risk",
    });
  }
  const events: RuntimeEvent[] = eventBase
    .map((event) => ({ ...event, upcoming: day < event.day }))
    .sort((a, b) => a.day - b.day || a.id.localeCompare(b.id));
  const upcoming = events.find((event) => event.upcoming) ?? null;
  const latest = [...events].reverse().find((event) => !event.upcoming) ?? null;
  const inventoryMt = nodes.reduce((sum, node) => sum + node.cargoMt, 0);
  const riskLevel: RuntimeRisk["level"] =
    inputs.delayRisk > 0.035 || shelfAtArrival < 60 ? "elevated" : "normal";

  return {
    day,
    timelineDays,
    shipmentDays,
    routeProgress: shipmentDays > 0 ? Math.min(1, day / shipmentDays) : 1,
    currentLocation,
    currentNode,
    shelfNow,
    shelfAtArrival,
    cashCycleDays,
    cashTied,
    cashStatus,
    inventoryMt,
    docsOpen,
    risk: {
      delayRisk: inputs.delayRisk,
      extraHoldDays: hold,
      fxShift: inputs.fxShift,
      coldTarget: sim.coldTarget,
      shelfAtArrival,
      level: riskLevel,
    },
    nodes,
    events,
    documents,
    nextEvent: upcoming,
    latestEvent: latest,
  };
}

export function runtimeAssumptionSummary(): string {
  return RUNTIME_ASSUMPTIONS.join(" ");
}

export function runtimeCashLabel(run: MissionRun): string {
  if (run.cashStatus === "tied") return `${eur(run.cashTied, 0)} tied`;
  if (run.cashStatus === "benefit") return `${eur(Math.abs(run.cashTied), 0)} supplier-funded`;
  return "cash released";
}

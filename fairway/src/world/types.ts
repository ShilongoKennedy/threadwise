export type WorldSeat = "supplier" | "buyer" | "middleman";
export type WorldPath = "founder" | "employee";

export interface WorldRoutePoint {
  name: string;
  lon: number;
  lat: number;
}

export interface WorldLane {
  id: string;
  commodity: string;
  origin: string;
  destination: string;
  originLabel: string;
  destinationLabel: string;
  baseBuy: number;
  baseSell: number;
  buy: number;
  sell: number;
  volatility: number;
  note: string;
  route: WorldRoutePoint[];
}

export interface WorldCompany {
  id: string;
  name: string;
  seat: WorldSeat;
  city: string;
  focus: string;
  note: string;
}

export interface WorldOpportunity {
  id: string;
  title: string;
  laneId: string;
  counterparty: string;
  volumeMt: number;
  buyPrice: number;
  sellPrice: number;
  settleDays: number;
  risk: "low" | "medium" | "high";
  note: string;
  source: "seed" | "pulse" | "scan" | "action";
  expiresDay: number;
}

export interface WorldContract {
  id: string;
  title: string;
  laneId: string;
  counterparty: string;
  volumeMt: number;
  cashOut: number;
  cashIn: number;
  startedDay: number;
  settleDay: number;
  risk: "low" | "medium" | "high";
}

export interface WorldNews {
  id: string;
  day: number;
  headline: string;
  body: string;
  tone: "up" | "down" | "risk" | "neutral";
}

export interface WorldLogEntry {
  id: string;
  day: number;
  kind: "world" | "deal" | "career" | "action" | "settlement" | "system";
  text: string;
}

export interface WorldPlayer {
  name: string;
  seat: WorldSeat;
  path: WorldPath;
  companyId: string;
  companyName: string;
  title: string;
  level: number;
  salaryWeekly: number;
  authority: number;
  personalCash: number;
  reputation: number;
  trust: number;
}

export interface WorldFirm {
  id: string;
  name: string;
  seat: WorldSeat;
  cash: number;
}

export interface WorldState {
  version: 1;
  id: string;
  createdAt: number;
  savedAt: number;
  day: number;
  seat: WorldSeat;
  path: WorldPath;
  player: WorldPlayer;
  firm: WorldFirm;
  companies: WorldCompany[];
  lanes: WorldLane[];
  opportunities: WorldOpportunity[];
  contracts: WorldContract[];
  news: WorldNews[];
  log: WorldLogEntry[];
  relationships: Record<string, number>;
  lastTurn: string;
  careerOffers: WorldCareerOffer[];
}

export interface WorldCareerOffer {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  level: number;
  salaryWeekly: number;
  authority: number;
  note: string;
  expiresDay: number;
}

export interface WorldCatchupReport {
  days: number;
  fromDay: number;
  toDay: number;
  settled: { title: string; cashIn: number }[];
  salary: number;
  promotion: string | null;
}

export interface WorldStartInput {
  seat: WorldSeat;
  path: WorldPath;
  name: string;
  companyId?: string;
  companyName?: string;
}

export interface WorldActionResult {
  state: WorldState;
  ok: boolean;
  message: string;
}

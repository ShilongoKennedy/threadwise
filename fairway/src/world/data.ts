import type {
  WorldCompany,
  WorldLane,
  WorldNews,
  WorldOpportunity,
  WorldPath,
  WorldRoutePoint,
  WorldSeat,
  WorldStartInput,
  WorldState,
} from "./types";

export const SEAT_COPY: Record<
  WorldSeat,
  { label: string; short: string; brief: string; power: string; companyLabel: string }
> = {
  supplier: {
    label: "Supplier",
    short: "Origin",
    brief: "You control production, stock and the first invoice. You sell into the chain.",
    power: "Your lever is margin at origin and who carries the cash cycle.",
    companyLabel: "Producer",
  },
  buyer: {
    label: "Buyer",
    short: "Destination",
    brief: "You own demand, shelf and the landed cost. You buy the chain's promise.",
    power: "Your lever is the landed price and what you can sell it for.",
    companyLabel: "Importer / retailer",
  },
  middleman: {
    label: "Middleman",
    short: "Hub",
    brief: "You own the spread between origin and destination. You make the market.",
    power: "Your lever is fill, timing and the spread you can defend.",
    companyLabel: "Hub / trader",
  },
};

export const PATH_COPY: Record<WorldPath, { label: string; short: string; brief: string }> = {
  founder: {
    label: "Found your own firm",
    short: "Founder",
    brief: "Start small with your own capital. Every deal is your balance sheet. No salary.",
  },
  employee: {
    label: "Join a company",
    short: "Employee",
    brief: "Get a salary, a desk and a mandate. Build trust, authority and a title.",
  },
};

export interface WorldLevel {
  title: string;
  level: number;
  salaryWeekly: number;
  authority: number;
  trustAt: number;
}

export const CAREER_LEVELS: WorldLevel[] = [
  { title: "Analyst", level: 0, salaryWeekly: 2400, authority: 35_000, trustAt: 0 },
  { title: "Associate", level: 1, salaryWeekly: 3200, authority: 75_000, trustAt: 35 },
  { title: "Manager", level: 2, salaryWeekly: 4500, authority: 180_000, trustAt: 65 },
  { title: "Director", level: 3, salaryWeekly: 6500, authority: 400_000, trustAt: 85 },
];

export const WORLD_COMPANIES: WorldCompany[] = [
  {
    id: "windhoek-protein",
    name: "Windhoek Protein",
    seat: "supplier",
    city: "Windhoek",
    focus: "beef-fi",
    note: "Integrated beef processor. Strong origin book, thin cash buffer.",
  },
  {
    id: "namib-cold",
    name: "Namib Cold Chain",
    seat: "supplier",
    city: "Walvis Bay",
    focus: "beef-fi",
    note: "Cold-chain exporter. Reliable, expensive, close to the port.",
  },
  {
    id: "okahandja-beef",
    name: "Okahandja Beef",
    seat: "supplier",
    city: "Okahandja",
    focus: "beef-fi",
    note: "Family abattoir. Smaller lots, sharper relationship decisions.",
  },
  {
    id: "helsinki-retail",
    name: "Helsinki Retail Group",
    seat: "buyer",
    city: "Helsinki",
    focus: "beef-fi",
    note: "Premium retail chain. Demanding on shelf life and continuity.",
  },
  {
    id: "nordic-fresh",
    name: "Nordic Fresh",
    seat: "buyer",
    city: "Espoo",
    focus: "beef-fi",
    note: "Foodservice buyer. Volume first, price second, patience thin.",
  },
  {
    id: "baltic-table",
    name: "Baltic Table",
    seat: "buyer",
    city: "Tallinn",
    focus: "beef-fi",
    note: "Price-led buyer. Fast decisions, low tolerance for delays.",
  },
  {
    id: "rotterdam-hub",
    name: "Rotterdam Cold Hub",
    seat: "middleman",
    city: "Rotterdam",
    focus: "beef-fi",
    note: "EU entry consolidator. Can fill a container and defend a spread.",
  },
  {
    id: "lowlands-freeze",
    name: "Lowlands Freeze",
    seat: "middleman",
    city: "Vlissingen",
    focus: "beef-fi",
    note: "Cold store and re-exporter. Sells capacity as much as product.",
  },
  {
    id: "hanse-consolidators",
    name: "Hanse Consolidators",
    seat: "middleman",
    city: "Hamburg",
    focus: "beef-fi",
    note: "Hamburg hub trader. Fast, opportunistic, relationship-driven.",
  },
  {
    id: "nairobi-coffee",
    name: "Nairobi Coffee Co.",
    seat: "supplier",
    city: "Nairobi",
    focus: "coffee-de",
    note: "Kenyan green coffee. Bright lots, tight cash, proud owners.",
  },
  {
    id: "mombasa-green",
    name: "Mombasa Green",
    seat: "supplier",
    city: "Mombasa",
    focus: "coffee-de",
    note: "Port-side coffee trader. Faster paperwork, thinner margin.",
  },
  {
    id: "bergen-seafood",
    name: "Bergen Seafood",
    seat: "supplier",
    city: "Bergen",
    focus: "seafood-jp",
    note: "Norwegian frozen seafood. Cold-chain discipline, long transit.",
  },
  {
    id: "berlin-roasters",
    name: "Berlin Roasters",
    seat: "buyer",
    city: "Berlin",
    focus: "coffee-de",
    note: "Specialty roaster. Cares about cup, contract and timing.",
  },
  {
    id: "hamburg-coffee",
    name: "Hamburg Coffee House",
    seat: "buyer",
    city: "Hamburg",
    focus: "coffee-de",
    note: "Volume roaster. Predictable demand, price-led.",
  },
  {
    id: "tokyo-fresh",
    name: "Tokyo Fresh",
    seat: "buyer",
    city: "Tokyo",
    focus: "seafood-jp",
    note: "Premium seafood buyer. Unforgiving on cold chain.",
  },
  {
    id: "hamburg-coffee-hub",
    name: "Hamburg Coffee Hub",
    seat: "middleman",
    city: "Hamburg",
    focus: "coffee-de",
    note: "Consolidates East African lots for German roasters.",
  },
  {
    id: "antwerp-green",
    name: "Antwerp Green",
    seat: "middleman",
    city: "Antwerp",
    focus: "coffee-de",
    note: "Port trader. Strong on finance, light on romance.",
  },
  {
    id: "oslo-marine",
    name: "Oslo Marine Hub",
    seat: "middleman",
    city: "Oslo",
    focus: "seafood-jp",
    note: "Cold-chain consolidator. Sells certainty on a long lane.",
  },
];

const BEEF_ROUTE: WorldRoutePoint[] = [
  { name: "Windhoek", lon: 17.0836, lat: -22.5597 },
  { name: "Walvis Bay", lon: 14.5053, lat: -22.9575 },
  { name: "Rotterdam", lon: 4.4777, lat: 51.9244 },
  { name: "Helsinki", lon: 24.9384, lat: 60.1699 },
];

const COFFEE_ROUTE: WorldRoutePoint[] = [
  { name: "Nairobi", lon: 36.8219, lat: -1.2921 },
  { name: "Mombasa", lon: 39.6682, lat: -4.0435 },
  { name: "Hamburg", lon: 9.9937, lat: 53.5511 },
  { name: "Berlin", lon: 13.405, lat: 52.52 },
];

const SEAFOOD_ROUTE: WorldRoutePoint[] = [
  { name: "Oslo", lon: 10.7522, lat: 59.9139 },
  { name: "Tokyo", lon: 139.6917, lat: 35.6895 },
];

interface LaneDefinition {
  id: string;
  commodity: string;
  origin: string;
  destination: string;
  originLabel: string;
  destinationLabel: string;
  volatility: number;
  note: string;
  route: WorldRoutePoint[];
  prices: Record<WorldSeat, { buy: number; sell: number }>;
  settleDays: { low: number; medium: number; high: number };
}

export const LANE_DEFINITIONS: LaneDefinition[] = [
  {
    id: "beef-fi",
    commodity: "Chilled beef",
    origin: "NA",
    destination: "FI",
    originLabel: "Namibia",
    destinationLabel: "Finland",
    volatility: 0.016,
    note: "Anchored to the locked Fairway workbook: supplier FOB, buyer direct landed, hub sell. Production cost is a scenario figure.",
    route: BEEF_ROUTE,
    prices: {
      supplier: { buy: 12.1, sell: 14.75 },
      buyer: { buy: 16.01, sell: 19.4 },
      middleman: { buy: 14.75, sell: 17.39 },
    },
    settleDays: { low: 18, medium: 30, high: 42 },
  },
  {
    id: "coffee-de",
    commodity: "Green coffee",
    origin: "KE",
    destination: "DE",
    originLabel: "Kenya",
    destinationLabel: "Germany",
    volatility: 0.022,
    note: "Scenario lane, not a quote. Shows how the same seat behaves in a faster, lighter cargo.",
    route: COFFEE_ROUTE,
    prices: {
      supplier: { buy: 2.1, sell: 2.85 },
      buyer: { buy: 3.15, sell: 4.5 },
      middleman: { buy: 2.85, sell: 3.8 },
    },
    settleDays: { low: 20, medium: 36, high: 50 },
  },
  {
    id: "seafood-jp",
    commodity: "Frozen seafood",
    origin: "NO",
    destination: "JP",
    originLabel: "Norway",
    destinationLabel: "Japan",
    volatility: 0.028,
    note: "Scenario lane, not a quote. Long transit, high value, unforgiving cold chain.",
    route: SEAFOOD_ROUTE,
    prices: {
      supplier: { buy: 4.6, sell: 6.25 },
      buyer: { buy: 6.6, sell: 9.4 },
      middleman: { buy: 6.25, sell: 8.2 },
    },
    settleDays: { low: 25, medium: 38, high: 55 },
  },
];

export function lanesForSeat(seat: WorldSeat): WorldLane[] {
  return LANE_DEFINITIONS.map((definition) => ({
    id: definition.id,
    commodity: definition.commodity,
    origin: definition.origin,
    destination: definition.destination,
    originLabel: definition.originLabel,
    destinationLabel: definition.destinationLabel,
    baseBuy: definition.prices[seat].buy,
    baseSell: definition.prices[seat].sell,
    buy: definition.prices[seat].buy,
    sell: definition.prices[seat].sell,
    volatility: definition.volatility,
    note: definition.note,
    route: definition.route,
  }));
}

export function settleDaysFor(laneId: string, risk: "low" | "medium" | "high"): number {
  const definition = LANE_DEFINITIONS.find((lane) => lane.id === laneId);
  return definition ? definition.settleDays[risk] : 30;
}

function uid(prefix: string): string {
  const id =
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${id.slice(0, 8)}`;
}

function startCapital(seat: WorldSeat): number {
  if (seat === "supplier") return 42_000;
  if (seat === "buyer") return 38_000;
  return 32_000;
}

function counterpartFor(seat: WorldSeat, laneId: string, companies: WorldCompany[]): string {
  const targetSeat = seat === "buyer" ? "supplier" : "buyer";
  return (
    companies.find((company) => company.seat === targetSeat && company.focus === laneId)?.name ??
    companies.find((company) => company.seat === targetSeat)?.name ??
    "The market"
  );
}

function seedOffers(
  state: WorldState,
  seat: WorldSeat,
  authority: number,
  companies: WorldCompany[],
): WorldOpportunity[] {
  const lanes = state.lanes;
  return lanes.slice(0, 2).map((lane, index) => {
    const target = Math.max(0.8, Math.min(3.2, (authority * 0.55) / (lane.buy * 1000)));
    const volumeMt = Math.round(target * 10) / 10;
    const definition = LANE_DEFINITIONS.find((item) => item.id === lane.id);
    const risk = index === 0 ? "medium" : "low";
    return {
      id: uid("seed"),
      title: `${lane.commodity}, ${volumeMt} MT`,
      laneId: lane.id,
      counterparty: counterpartFor(seat, lane.id, companies),
      volumeMt,
      buyPrice: lane.buy,
      sellPrice: lane.sell,
      settleDays: definition?.settleDays[risk] ?? 30,
      risk,
      note:
        index === 0
          ? "A first desk offer. Small enough to learn the cash cycle; real enough to hurt if you misread it."
          : "A second lane is open. The cash cycle and the margin are not the same as the beef lane.",
      source: "seed",
      expiresDay: 7,
    };
  });
}

export function createWorld(input: WorldStartInput): WorldState {
  const createdAt = Date.now();
  const seat = input.seat;
  const path = input.path;
  const companies = [...WORLD_COMPANIES];
  const chosen =
    path === "employee"
      ? (companies.find((company) => company.id === input.companyId && company.seat === seat) ??
        companies.find((company) => company.seat === seat)!)
      : null;
  const firmCash = path === "founder" ? startCapital(seat) : 260_000;
  const companyName =
    path === "founder"
      ? (input.companyName?.trim() || `${input.name.trim() || "Your"} Trading`).slice(0, 48)
      : (chosen?.name ?? "The company");
  const companyId = path === "founder" ? uid("firm") : (chosen?.id ?? "company");
  const playerName = (input.name.trim() || "New operator").slice(0, 36);
  const state: WorldState = {
    version: 1,
    id: uid("world"),
    createdAt,
    savedAt: createdAt,
    day: 1,
    seat,
    path,
    player: {
      name: playerName,
      seat,
      path,
      companyId,
      companyName,
      title: path === "founder" ? "Founder" : "Analyst",
      level: 0,
      salaryWeekly: path === "founder" ? 0 : CAREER_LEVELS[0].salaryWeekly,
      authority: path === "founder" ? firmCash : CAREER_LEVELS[0].authority,
      personalCash: 5000,
      reputation: path === "founder" ? 6 : 12,
      trust: path === "founder" ? 50 : 18,
    },
    firm: { id: companyId, name: companyName, seat, cash: firmCash },
    companies:
      path === "founder"
        ? [
            ...companies,
            {
              id: companyId,
              name: companyName,
              seat,
              city: seat === "supplier" ? "Windhoek" : seat === "buyer" ? "Helsinki" : "Rotterdam",
              focus: "multi",
              note: "Your firm. Small, unknown, and entirely yours.",
            },
          ]
        : companies,
    lanes: lanesForSeat(seat),
    opportunities: [],
    contracts: [],
    news: [],
    log: [],
    relationships: {},
    lastTurn:
      "The desk is yours. There is no script. Read the market, choose a counterparty, and decide what you are willing to carry.",
  };
  state.opportunities = seedOffers(state, seat, state.player.authority, state.companies);
  const openingNews: WorldNews[] = [
    {
      id: uid("news"),
      day: 1,
      headline: "The corridor is open",
      body:
        seat === "supplier"
          ? "Buyers are quoting again. They want continuity, not promises, and they are comparing you with the hub."
          : seat === "buyer"
            ? "Origin offers are arriving at different prices and different patience. The landed number is only part of the decision."
            : "A few origin lots are moving. The spread is there for a desk that can fill a container without lying about the date.",
      tone: "neutral",
    },
    {
      id: uid("news"),
      day: 1,
      headline: "Cash is a weapon",
      body: "The market rewards the desk that can wait. Every deal ties up cash until it settles. Authority is not the same as money.",
      tone: "risk",
    },
  ];
  state.news = openingNews;
  state.log = [
    {
      id: uid("log"),
      day: 1,
      kind: "system",
      text:
        path === "founder"
          ? `${companyName} is incorporated. ${state.player.name} owns the desk.`
          : `${state.player.name} joins ${companyName} as an Analyst.`,
    },
  ];
  for (const company of companies) state.relationships[company.id] = 0;
  return state;
}

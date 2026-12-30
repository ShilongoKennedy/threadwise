import {
  worldRequestSchema,
  worldTurnSchema,
  type WorldContext,
  type WorldEffects,
  type WorldOfferInput,
  type WorldMarketMove,
  type WorldRequest,
  type WorldTurn,
} from "./contract";
import { CAREER_LEVELS, seedOffers, settleDaysFor } from "./data";
import type {
  WorldActionResult,
  WorldCareerOffer,
  WorldCatchupReport,
  WorldContract,
  WorldNews,
  WorldOpportunity,
  WorldPath,
  WorldSeat,
  WorldState,
} from "./types";

export const WORLD_SAVE_KEY = "fairway:v1:world:save";

function uid(prefix: string): string {
  const id =
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${id.slice(0, 8)}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clone(state: WorldState): WorldState {
  return structuredClone(state);
}

function entry(
  state: WorldState,
  kind: WorldState["log"][number]["kind"],
  text: string,
): WorldState {
  return {
    ...state,
    log: [...state.log, { id: uid("log"), day: state.day, kind, text }].slice(-60),
  };
}

function refreshAuthority(state: WorldState): WorldState {
  if (state.path === "founder") {
    return {
      ...state,
      player: {
        ...state.player,
        authority: Math.max(0, Math.floor(state.firm.cash * 0.85)),
      },
    };
  }
  const level = CAREER_LEVELS.find((item) => item.level === state.player.level) ?? CAREER_LEVELS[0];
  return { ...state, player: { ...state.player, authority: level.authority } };
}

function promoteIfNeeded(state: WorldState): WorldState {
  if (state.path !== "employee") return state;
  let next = state;
  const eligible = [...CAREER_LEVELS].reverse().find((level) => next.player.trust >= level.trustAt);
  if (!eligible || eligible.level <= next.player.level) return next;
  const previous = CAREER_LEVELS.find((level) => level.level === next.player.level);
  next = {
    ...next,
    player: {
      ...next.player,
      level: eligible.level,
      title: eligible.title,
      salaryWeekly: eligible.salaryWeekly,
      authority: eligible.authority,
    },
  };
  next = entry(
    next,
    "career",
    `${next.player.name} is promoted to ${eligible.title}. Salary now EUR ${eligible.salaryWeekly}/week and authority is EUR ${eligible.authority.toLocaleString("en-US")}. ${previous ? `The desk was ${previous.title}.` : ""}`,
  );
  return next;
}

function settleDue(state: WorldState): WorldState {
  const due = state.contracts.filter((contract) => contract.settleDay <= state.day);
  if (!due.length) return state;
  let next = {
    ...state,
    contracts: state.contracts.filter((contract) => contract.settleDay > state.day),
  };
  for (const contract of due) {
    next = { ...next, firm: { ...next.firm, cash: next.firm.cash + contract.cashIn } };
    next = {
      ...next,
      player: {
        ...next.player,
        reputation: clamp(next.player.reputation + (contract.risk === "high" ? 2 : 1), 0, 100),
        trust:
          next.path === "employee"
            ? clamp(next.player.trust + (contract.risk === "high" ? 3 : 2), 0, 100)
            : next.player.trust,
      },
    };
    next = entry(
      next,
      "settlement",
      `${contract.title} settled. EUR ${contract.cashIn.toLocaleString("en-US", { maximumFractionDigits: 0 })} received from ${contract.counterparty}.`,
    );
  }
  return promoteIfNeeded(refreshAuthority(next));
}

function driftMarkets(state: WorldState): WorldState {
  return {
    ...state,
    lanes: state.lanes.map((lane, index) => {
      const wave = Math.sin((state.day + index * 2.17) * 1.13) * lane.volatility;
      return {
        ...lane,
        buy: clamp(lane.buy * (1 + wave * 0.6), lane.baseBuy * 0.75, lane.baseBuy * 1.35),
        sell: clamp(lane.sell * (1 + wave), lane.baseSell * 0.75, lane.baseSell * 1.35),
      };
    }),
  };
}

function advanceWorldDays(state: WorldState, days: number): WorldState {
  let next = state;
  for (let index = 0; index < days; index += 1) {
    next = driftMarkets({ ...next, day: next.day + 1 });
    if (next.path === "employee") {
      const pay = next.player.salaryWeekly / 7;
      next = {
        ...next,
        firm: { ...next.firm, cash: next.firm.cash - pay },
        player: { ...next.player, personalCash: next.player.personalCash + pay },
      };
    }
    next = settleDue(next);
    next = refreshAuthority(next);
  }
  return next;
}

function applyMarketMoves(state: WorldState, moves: WorldMarketMove[]): WorldState {
  if (!moves.length) return state;
  return {
    ...state,
    lanes: state.lanes.map((lane) => {
      const move = moves.find((item) => item.laneId === lane.id);
      if (!move) return lane;
      const base = { buy: lane.baseBuy, sell: lane.baseSell };
      return {
        ...lane,
        buy: clamp(lane.buy * (1 + move.buyPct / 100), base.buy * 0.75, base.buy * 1.35),
        sell: clamp(lane.sell * (1 + move.sellPct / 100), base.sell * 0.75, base.sell * 1.35),
      };
    }),
  };
}

function sanitizeOffer(
  state: WorldState,
  offer: WorldOfferInput,
  source: WorldOpportunity["source"],
): WorldOpportunity | null {
  const lane = state.lanes.find((item) => item.id === offer.laneId);
  if (!lane) return null;
  const buyPrice = clamp(offer.buyPrice, lane.buy * 0.86, lane.buy * 1.14);
  const sellPrice = clamp(offer.sellPrice, lane.sell * 0.86, lane.sell * 1.14);
  const maxVolume = Math.max(0.5, state.player.authority / Math.max(1, buyPrice * 1000));
  const volumeMt = Math.max(0.5, Math.min(offer.volumeMt, Math.floor(maxVolume * 10) / 10));
  const settleDays = clamp(
    Math.round(offer.settleDays),
    Math.min(7, settleDaysFor(lane.id, offer.risk)),
    settleDaysFor(lane.id, offer.risk) + 20,
  );
  return {
    id: uid("offer"),
    title: offer.title.slice(0, 120),
    laneId: lane.id,
    counterparty: offer.counterparty.slice(0, 80),
    volumeMt,
    buyPrice,
    sellPrice,
    settleDays,
    risk: offer.risk,
    note: offer.note.slice(0, 400),
    source,
    expiresDay: state.day + 6,
  };
}

function sanitizeCareerOffer(
  state: WorldState,
  offer: WorldTurn["careerOffers"][number],
): WorldCareerOffer | null {
  if (state.path !== "employee") return null;
  const company =
    state.companies.find((item) => item.seat === state.seat && item.name === offer.company) ??
    state.companies.find((item) => item.seat === state.seat && item.id !== state.player.companyId);
  if (!company || company.id === state.player.companyId) return null;
  const level = CAREER_LEVELS.find((item) => item.level === offer.level) ?? CAREER_LEVELS[0];
  return {
    id: uid("role"),
    companyId: company.id,
    companyName: company.name,
    title: level.title,
    level: level.level,
    salaryWeekly: level.salaryWeekly,
    authority: level.authority,
    note: offer.note.slice(0, 400),
    expiresDay: state.day + 8,
  };
}

function appendTurnContent(
  state: WorldState,
  turn: WorldTurn,
  source: WorldOpportunity["source"],
): WorldState {
  let next = state;
  for (const offered of turn.careerOffers) {
    const career = sanitizeCareerOffer(next, offered);
    if (career) next = { ...next, careerOffers: [...next.careerOffers, career].slice(-3) };
  }
  for (const offered of turn.offers) {
    const opportunity = sanitizeOffer(next, offered, source);
    if (opportunity) {
      next = { ...next, opportunities: [...next.opportunities, opportunity].slice(-8) };
    }
  }
  for (const news of turn.news) {
    const item: WorldNews = {
      id: uid("news"),
      day: next.day,
      headline: news.headline.slice(0, 150),
      body: news.body.slice(0, 650),
      tone: news.tone,
    };
    next = { ...next, news: [item, ...next.news].slice(0, 30) };
  }
  return next;
}

function applyEffects(state: WorldState, effects: WorldEffects): WorldState {
  let next = state;
  const firmCash = next.firm.cash;
  const companyDelta = clamp(
    effects.companyCash,
    -Math.min(firmCash, 30_000),
    Math.min(25_000, Math.max(2_000, firmCash * 0.18)),
  );
  const personalDelta = clamp(
    effects.personalCash,
    -Math.min(next.player.personalCash, 6_000),
    Math.min(6_000, Math.max(1_000, next.player.personalCash * 0.15)),
  );
  next = {
    ...next,
    firm: { ...next.firm, cash: firmCash + companyDelta },
    player: {
      ...next.player,
      personalCash: next.player.personalCash + personalDelta,
      reputation: clamp(next.player.reputation + effects.reputation, 0, 100),
      trust: clamp(next.player.trust + (next.path === "employee" ? effects.trust : 0), 0, 100),
    },
  };
  next = applyMarketMoves(next, effects.marketMoves);
  next = refreshAuthority(next);
  next = promoteIfNeeded(next);
  if (Math.abs(companyDelta) > 0.5 || Math.abs(personalDelta) > 0.5) {
    next = entry(
      next,
      "action",
      `The desk books EUR ${companyDelta.toLocaleString("en-US", { maximumFractionDigits: 0 })} to the firm and EUR ${personalDelta.toLocaleString("en-US", { maximumFractionDigits: 0 })} personally.`,
    );
  }
  return next;
}

export function applyWorldTurn(
  state: WorldState,
  turn: WorldTurn,
  source: WorldOpportunity["source"] = "pulse",
): WorldState {
  let next = clone(state);
  const days = clamp(Math.round(turn.effects.days), 0, 3);
  if (days > 0) next = advanceWorldDays(next, days);
  next = applyEffects(next, turn.effects);
  next = appendTurnContent(next, turn, source);
  next = entry(next, "world", turn.narration);
  next = { ...next, lastTurn: turn.narration, savedAt: Date.now() };
  return next;
}

export function acceptOpportunity(state: WorldState, opportunityId: string): WorldActionResult {
  const opportunity = state.opportunities.find((item) => item.id === opportunityId);
  if (!opportunity) return { state, ok: false, message: "That offer is no longer open." };
  const exposure = opportunity.buyPrice * opportunity.volumeMt * 1000;
  if (exposure > state.player.authority) {
    return {
      state,
      ok: false,
      message: `That deal needs EUR ${Math.round(exposure).toLocaleString("en-US")} of authority, but your desk can commit EUR ${Math.round(state.player.authority).toLocaleString("en-US")}.`,
    };
  }
  if (exposure > state.firm.cash) {
    return {
      state,
      ok: false,
      message: `The firm has EUR ${Math.round(state.firm.cash).toLocaleString("en-US")} of cash. This deal needs EUR ${Math.round(exposure).toLocaleString("en-US")} up front.`,
    };
  }
  const settleDay = state.day + opportunity.settleDays;
  const contract: WorldContract = {
    id: uid("contract"),
    title: opportunity.title,
    laneId: opportunity.laneId,
    counterparty: opportunity.counterparty,
    volumeMt: opportunity.volumeMt,
    cashOut: exposure,
    cashIn: opportunity.sellPrice * opportunity.volumeMt * 1000,
    startedDay: state.day,
    settleDay,
    risk: opportunity.risk,
  };
  let next: WorldState = {
    ...state,
    firm: { ...state.firm, cash: state.firm.cash - exposure },
    opportunities: state.opportunities.filter((item) => item.id !== opportunityId),
    contracts: [...state.contracts, contract],
  };
  next = entry(
    next,
    "deal",
    `Committed ${opportunity.volumeMt} MT of ${opportunity.title.split(",")[0] ?? "cargo"} at EUR ${opportunity.buyPrice.toFixed(2)}/kg. EUR ${Math.round(exposure).toLocaleString("en-US")} left the firm; EUR ${Math.round(contract.cashIn).toLocaleString("en-US")} is due on day ${settleDay}.`,
  );
  next = {
    ...next,
    lastTurn: `${opportunity.title} is live. The cash is committed.`,
    savedAt: Date.now(),
  };
  return {
    state: refreshAuthority(next),
    ok: true,
    message: "Deal committed. The cash cycle is now live.",
  };
}

export function declineOpportunity(state: WorldState, opportunityId: string): WorldState {
  const opportunity = state.opportunities.find((item) => item.id === opportunityId);
  if (!opportunity) return state;
  let next = {
    ...state,
    opportunities: state.opportunities.filter((item) => item.id !== opportunityId),
  };
  next = entry(next, "deal", `Passed on ${opportunity.title} from ${opportunity.counterparty}.`);
  return { ...next, savedAt: Date.now() };
}

function worldContext(state: WorldState): WorldContext {
  return {
    day: state.day,
    seat: state.seat,
    path: state.path,
    seatMeaning:
      state.seat === "buyer"
        ? "The player is the Buyer. The lane buy price is landed/import cost; the lane sell price is wholesale demand. Never call the buy price FOB."
        : state.seat === "supplier"
          ? "The player is the Supplier. The lane buy price is production/origin cost; the lane sell price is the FOB sale. Never call the buy price an invoice."
          : "The player is the Middleman. The lane buy price is hub buy-in; the lane sell price is the onward sale. Never call the buy price landed retail cost.",
    player: {
      name: state.player.name,
      title: state.player.title,
      level: state.player.level,
      salaryWeekly: state.player.salaryWeekly,
      authority: state.player.authority,
      personalCash: state.player.personalCash,
      reputation: state.player.reputation,
      trust: state.player.trust,
      companyName: state.player.companyName,
    },
    firm: { cash: state.firm.cash },
    lanes: state.lanes.map((lane) => ({
      id: lane.id,
      commodity: lane.commodity,
      origin: lane.origin,
      destination: lane.destination,
      baseBuy: lane.baseBuy,
      baseSell: lane.baseSell,
      buy: lane.buy,
      sell: lane.sell,
      volatility: lane.volatility,
      note: lane.note,
    })),
    offers: state.opportunities.map((offer) => ({
      title: offer.title,
      laneId: offer.laneId,
      counterparty: offer.counterparty,
      volumeMt: offer.volumeMt,
      buyPrice: offer.buyPrice,
      sellPrice: offer.sellPrice,
      settleDays: offer.settleDays,
      risk: offer.risk,
      note: offer.note,
    })),
    contracts: state.contracts.map((contract) => ({
      title: contract.title,
      laneId: contract.laneId,
      counterparty: contract.counterparty,
      volumeMt: contract.volumeMt,
      cashOut: contract.cashOut,
      cashIn: contract.cashIn,
      startedDay: contract.startedDay,
      settleDay: contract.settleDay,
    })),
    news: state.news.slice(0, 6).map((item) => ({
      day: item.day,
      headline: item.headline,
      body: item.body,
      tone: item.tone,
    })),
    log: state.log.slice(-6).map((item) => item.text),
    companies: state.companies.slice(0, 24).map((company) => ({
      name: company.name,
      seat: company.seat,
      city: company.city,
      focus: company.focus,
    })),
    careerOffers: state.careerOffers.slice(-3).map((offer) => ({
      company: offer.companyName,
      level: offer.level,
      note: offer.note,
    })),
  };
}

export function worldRequestFrom(
  state: WorldState,
  mode: WorldRequest["mode"],
  action = "",
): WorldRequest {
  return worldRequestSchema.parse({ mode, action, context: worldContext(state) });
}

function fallbackTurn(mode: WorldRequest["mode"]): WorldTurn {
  const days = mode === "advance" || mode === "work" || mode === "network" ? 1 : 0;
  return {
    narration:
      mode === "advance"
        ? "The day turns. The market is quiet, but the desk is still yours."
        : mode === "work"
          ? "You work the desk. The task is done; the relationship moves a little."
          : mode === "network"
            ? "You make the calls. Nothing is signed, but the room knows your name a little better."
            : "The line goes quiet. You will need to act again to move the world.",
    headline: "",
    news: [],
    offers: [],
    careerOffers: [],
    effects: {
      days,
      companyCash: 0,
      personalCash: 0,
      reputation: mode === "network" ? 1 : 0,
      trust: mode === "work" ? 1 : 0,
      marketMoves: [],
    },
  };
}

export async function requestWorldTurn(
  state: WorldState,
  mode: WorldRequest["mode"],
  action = "",
): Promise<{ turn: WorldTurn; live: boolean; error?: string }> {
  try {
    const request = worldRequestFrom(state, mode, action);
    const response = await fetch("/api/fairway/world", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(50_000),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      return {
        turn: fallbackTurn(mode),
        live: false,
        error: data.error ?? "The world director did not answer. The desk moved without a story.",
      };
    }
    const data = (await response.json()) as unknown;
    return { turn: worldTurnSchema.parse(data), live: true };
  } catch (error) {
    return {
      turn: fallbackTurn(mode),
      live: false,
      error:
        error instanceof Error && error.name === "TimeoutError"
          ? "The world director took too long. The desk moved without a story."
          : "The world director is unreachable. The desk moved without a story.",
    };
  }
}

export function saveWorld(state: WorldState): void {
  try {
    window.localStorage.setItem(WORLD_SAVE_KEY, JSON.stringify(state));
  } catch {
    // A full or private storage should never break the desk.
  }
}

export function loadWorld(): WorldState | null {
  try {
    const raw = window.localStorage.getItem(WORLD_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorldState;
    if (parsed?.version !== 1 || !parsed.player || !parsed.firm) return null;
    return {
      ...parsed,
      careerOffers: Array.isArray(parsed.careerOffers) ? parsed.careerOffers : [],
      companies: parsed.companies.map((company) => ({
        ...company,
        focus: company.focus ?? "multi",
      })),
    };
  } catch {
    return null;
  }
}

export function clearWorld(): void {
  try {
    window.localStorage.removeItem(WORLD_SAVE_KEY);
  } catch {
    // ignore
  }
}

export function worldPathLabel(path: WorldPath): string {
  return path === "founder" ? "Founder" : "Employee";
}

export function worldSeatLabel(seat: WorldSeat): string {
  return seat === "supplier" ? "Supplier" : seat === "buyer" ? "Buyer" : "Middleman";
}

export type { WorldEffects };

export const WORLD_OFFLINE_DAY_MS = 4 * 60 * 60 * 1000;
export const WORLD_OFFLINE_CAP_DAYS = 5;
export const FOUNDING_CAPITAL = 15_000;
export const FOUNDING_SETUP = 3_000;

export function catchUpWorld(
  state: WorldState,
  now = Date.now(),
): { state: WorldState; report: WorldCatchupReport | null } {
  const days = Math.min(
    WORLD_OFFLINE_CAP_DAYS,
    Math.floor((now - state.savedAt) / WORLD_OFFLINE_DAY_MS),
  );
  if (days <= 0) return { state, report: null };
  let next = advanceWorldDays(state, days);
  next = { ...next, savedAt: now };
  const settled = state.contracts
    .filter((contract) => !next.contracts.some((item) => item.id === contract.id))
    .map((contract) => ({ title: contract.title, cashIn: contract.cashIn }));
  const salary = state.path === "employee" ? (state.player.salaryWeekly / 7) * days : 0;
  const promotion = next.player.level > state.player.level ? next.player.title : null;
  const lines = [`You were away ${days} day${days === 1 ? "" : "s"}.`];
  if (settled.length)
    lines.push(`${settled.length} contract${settled.length === 1 ? "" : "s"} settled.`);
  if (salary > 0) lines.push(`Salary posted: EUR ${Math.round(salary).toLocaleString("en-US")}.`);
  if (promotion) lines.push(`You were promoted to ${promotion}.`);
  if (!settled.length && salary <= 0 && !promotion)
    lines.push("The market drifted. Nothing came due.");
  next = { ...next, lastTurn: lines.join(" ") };
  return {
    state: next,
    report: {
      days,
      fromDay: state.day,
      toDay: next.day,
      settled,
      salary,
      promotion,
    },
  };
}

export function foundFirm(state: WorldState, rawName: string): WorldActionResult {
  if (state.path !== "employee") {
    return { state, ok: false, message: "You already own your own firm." };
  }
  if (state.player.personalCash < FOUNDING_CAPITAL) {
    return {
      state,
      ok: false,
      message: `You need EUR ${FOUNDING_CAPITAL.toLocaleString("en-US")} of personal capital to found a firm. You have EUR ${Math.floor(state.player.personalCash).toLocaleString("en-US")}.`,
    };
  }
  const name = (rawName.trim() || `${state.player.name} Trading`).slice(0, 48);
  const firmCash = Math.floor(state.player.personalCash - FOUNDING_SETUP);
  const id = uid("firm");
  const city =
    state.seat === "supplier" ? "Windhoek" : state.seat === "buyer" ? "Helsinki" : "Rotterdam";
  let next: WorldState = {
    ...state,
    path: "founder",
    player: {
      ...state.player,
      companyId: id,
      companyName: name,
      title: "Founder",
      level: 0,
      salaryWeekly: 0,
      authority: Math.floor(firmCash * 0.85),
      personalCash: 0,
      trust: 50,
    },
    firm: { id, name, seat: state.seat, cash: firmCash },
    companies: [
      ...state.companies,
      {
        id,
        name,
        seat: state.seat,
        city,
        focus: "multi",
        note: "Your firm. Small, unknown, and entirely yours.",
      },
    ],
    opportunities: [],
    contracts: [],
    careerOffers: [],
    savedAt: Date.now(),
    lastTurn: `You hand in your notice and incorporate ${name}.`,
  };
  next = {
    ...next,
    opportunities: seedOffers(next, state.seat, next.player.authority, next.companies),
  };
  next = entry(
    next,
    "career",
    `${name} is incorporated with EUR ${firmCash.toLocaleString("en-US")} of capital. ${state.player.name} leaves ${state.player.companyName}.`,
  );
  return {
    state: next,
    ok: true,
    message: `${name} is live. You have EUR ${firmCash.toLocaleString("en-US")} of firm cash and no salary.`,
  };
}

export function acceptCareerOffer(state: WorldState, offerId: string): WorldActionResult {
  if (state.path !== "employee") {
    return { state, ok: false, message: "A founder does not take a job offer. You own the desk." };
  }
  const offer = state.careerOffers.find((item) => item.id === offerId);
  if (!offer) return { state, ok: false, message: "That offer has expired." };
  const company = state.companies.find((item) => item.id === offer.companyId);
  if (!company || company.id === state.player.companyId) {
    return { state, ok: false, message: "That move is not available." };
  }
  let next: WorldState = {
    ...state,
    player: {
      ...state.player,
      companyId: company.id,
      companyName: company.name,
      title: offer.title,
      level: offer.level,
      salaryWeekly: offer.salaryWeekly,
      authority: offer.authority,
      trust: 12,
    },
    firm: { id: company.id, name: company.name, seat: state.seat, cash: 260_000 },
    opportunities: [],
    contracts: [],
    careerOffers: [],
    savedAt: Date.now(),
    lastTurn: `You join ${company.name} as ${offer.title}.`,
  };
  next = {
    ...next,
    opportunities: seedOffers(next, state.seat, next.player.authority, next.companies),
  };
  next = entry(
    next,
    "career",
    `${state.player.name} leaves ${state.player.companyName} for ${company.name} as ${offer.title}.`,
  );
  return { state: next, ok: true, message: `You join ${company.name} as ${offer.title}.` };
}

export function declineCareerOffer(state: WorldState, offerId: string): WorldState {
  const offer = state.careerOffers.find((item) => item.id === offerId);
  if (!offer) return state;
  let next = { ...state, careerOffers: state.careerOffers.filter((item) => item.id !== offerId) };
  next = entry(next, "career", `Declined ${offer.title} at ${offer.companyName}.`);
  return { ...next, savedAt: Date.now() };
}

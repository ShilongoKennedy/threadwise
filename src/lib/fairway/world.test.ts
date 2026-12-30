import { describe, expect, it } from "vitest";
import {
  FOUNDING_CAPITAL,
  FOUNDING_SETUP,
  WORLD_OFFLINE_DAY_MS,
  acceptCareerOffer,
  acceptOpportunity,
  applyWorldTurn,
  catchUpWorld,
  createWorld,
  foundFirm,
  worldRequestFrom,
} from "../../../fairway/src/world";
import type { WorldTurn } from "../../../fairway/src/world/contract";
import type { WorldState } from "../../../fairway/src/world/types";

function quietTurn(partial: Partial<WorldTurn> = {}): WorldTurn {
  return {
    narration: "The desk holds.",
    headline: "",
    news: [],
    offers: [],
    careerOffers: [],
    effects: {
      days: 0,
      companyCash: 0,
      personalCash: 0,
      reputation: 0,
      trust: 0,
      marketMoves: [],
    },
    ...partial,
  };
}

function employee(): WorldState {
  return createWorld({
    seat: "supplier",
    path: "employee",
    name: "Naledi Amutenya",
    companyId: "windhoek-protein",
  });
}

function founder(): WorldState {
  return createWorld({
    seat: "buyer",
    path: "founder",
    name: "Alex Mwangi",
    companyName: "Mwangi Import",
  });
}

describe("Fairway World engine", () => {
  it("starts a founder and an employee with different balance sheets", () => {
    const owner = founder();
    const staff = employee();
    expect(owner.player.title).toBe("Founder");
    expect(owner.player.salaryWeekly).toBe(0);
    expect(owner.firm.cash).toBeGreaterThan(0);
    expect(staff.player.title).toBe("Analyst");
    expect(staff.player.salaryWeekly).toBeGreaterThan(0);
    expect(staff.player.authority).toBe(35_000);
    expect(staff.firm.cash).not.toBe(owner.firm.cash);
  });

  it("seeds lane-native counterparties", () => {
    const state = founder();
    const coffee = state.opportunities.find((offer) => offer.laneId === "coffee-de");
    expect(coffee?.counterparty).toBe("Nairobi Coffee Co.");
    expect(state.companies.some((company) => company.focus === "seafood-jp")).toBe(true);
  });

  it("commits an offer, deducts cash and settles after the terms run", () => {
    const state = employee();
    const offer = state.opportunities[0];
    expect(offer).toBeDefined();
    const exposure = offer.buyPrice * offer.volumeMt * 1000;
    const result = acceptOpportunity(state, offer.id);
    expect(result.ok).toBe(true);
    expect(result.state.firm.cash).toBeCloseTo(state.firm.cash - exposure, 4);
    expect(result.state.contracts).toHaveLength(1);
    expect(result.state.opportunities.some((item) => item.id === offer.id)).toBe(false);
    const contract = result.state.contracts[0];
    let next = result.state;
    while (next.contracts.length) {
      next = applyWorldTurn(next, quietTurn({ effects: { ...quietTurn().effects, days: 3 } }));
    }
    expect(next.firm.cash).toBeGreaterThan(result.state.firm.cash);
    expect(next.day).toBeGreaterThan(result.state.day);
    expect(next.player.trust).toBeGreaterThan(result.state.player.trust);
    expect(contract.cashIn).toBeGreaterThan(contract.cashOut);
  });

  it("rejects a deal that needs more authority than the desk has", () => {
    const state = employee();
    const offer = state.opportunities[0];
    const broke = {
      ...state,
      player: { ...state.player, authority: 1 },
    };
    const result = acceptOpportunity(broke, offer.id);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/authority/i);
    expect(result.state.contracts).toHaveLength(0);
  });

  it("clamps AI cash effects and promotes employees on trust", () => {
    const state = employee();
    const trusted = { ...state, player: { ...state.player, trust: 90 } };
    const next = applyWorldTurn(trusted, quietTurn({ effects: { ...quietTurn().effects, days: 1, companyCash: 30_000, personalCash: 6_000, trust: 1 } }));
    expect(next.firm.cash).toBeGreaterThan(state.firm.cash);
    expect(next.firm.cash - state.firm.cash).toBeLessThan(31_000);
    expect(next.player.personalCash).toBeGreaterThan(state.player.personalCash);
    expect(next.player.title).toBe("Director");
    expect(next.player.salaryWeekly).toBe(6500);
  });

  it("catches up contracts and salary while the player is away", () => {
    const state = employee();
    const offer = state.opportunities[0];
    const accepted = acceptOpportunity(state, offer.id);
    expect(accepted.ok).toBe(true);
    const withDue = {
      ...accepted.state,
      contracts: accepted.state.contracts.map((contract) => ({ ...contract, settleDay: accepted.state.day + 1 })),
      savedAt: Date.now() - 2 * WORLD_OFFLINE_DAY_MS,
    };
    const { state: next, report } = catchUpWorld(withDue, Date.now());
    expect(report?.days).toBe(2);
    expect(report?.salary).toBeGreaterThan(0);
    expect(report?.settled).toHaveLength(1);
    expect(next.day).toBe(withDue.day + 2);
    expect(next.contracts).toHaveLength(0);
    expect(next.firm.cash).toBeGreaterThan(withDue.firm.cash);
  });

  it("lets an employee leave and found a firm with their savings", () => {
    const state = employee();
    const withSavings = { ...state, player: { ...state.player, personalCash: FOUNDING_CAPITAL + 2000 } };
    const poor = foundFirm(state, "Too Soon");
    expect(poor.ok).toBe(false);
    const founded = foundFirm(withSavings, "Amutenya Trading");
    expect(founded.ok).toBe(true);
    expect(founded.state.path).toBe("founder");
    expect(founded.state.player.companyName).toBe("Amutenya Trading");
    expect(founded.state.player.personalCash).toBe(0);
    expect(founded.state.firm.cash).toBe(FOUNDING_CAPITAL + 2000 - FOUNDING_SETUP);
    expect(founded.state.opportunities.length).toBeGreaterThan(0);
  });

  it("lets an employee accept a rival company's offer", () => {
    const state = employee();
    const rival = state.companies.find((company) => company.seat === "supplier" && company.id !== state.player.companyId)!;
    const withOffer = {
      ...state,
      careerOffers: [
        {
          id: "role-test",
          companyId: rival.id,
          companyName: rival.name,
          title: "Associate",
          level: 1,
          salaryWeekly: 3200,
          authority: 75_000,
          note: "A rival wants the desk.",
          expiresDay: state.day + 8,
        },
      ],
    };
    const accepted = acceptCareerOffer(withOffer, "role-test");
    expect(accepted.ok).toBe(true);
    expect(accepted.state.player.companyId).toBe(rival.id);
    expect(accepted.state.player.trust).toBe(12);
    expect(accepted.state.firm.id).toBe(rival.id);
  });

  it("builds a compact desk context for the Director", () => {
    const state = founder();
    const request = worldRequestFrom(state, "action", "Call Helsinki Retail and ask for terms.");
    expect(request.context.day).toBe(1);
    expect(request.context.seat).toBe("buyer");
    expect(request.context.lanes.length).toBe(3);
    expect(request.context.player.companyName).toBe("Mwangi Import");
    expect(request.context.offers.length).toBeGreaterThan(0);
    expect(request.action).toContain("Helsinki Retail");
  });
});

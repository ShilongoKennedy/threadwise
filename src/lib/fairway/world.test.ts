import { describe, expect, it } from "vitest";
import {
  acceptOpportunity,
  applyWorldTurn,
  createWorld,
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

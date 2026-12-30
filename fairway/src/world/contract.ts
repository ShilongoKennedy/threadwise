import { z } from "zod";

export const worldNewsInputSchema = z.object({
  headline: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(700),
  tone: z.enum(["up", "down", "risk", "neutral"]),
});

export const worldOfferInputSchema = z.object({
  title: z.string().trim().min(1).max(140),
  laneId: z.string().trim().min(1).max(40),
  counterparty: z.string().trim().min(1).max(90),
  volumeMt: z.number().min(0.5).max(80),
  buyPrice: z.number().min(0.1).max(600),
  sellPrice: z.number().min(0.1).max(600),
  settleDays: z.number().int().min(1).max(120),
  risk: z.enum(["low", "medium", "high"]).default("medium"),
  note: z.string().trim().max(500).default(""),
});

export const worldMarketMoveSchema = z.object({
  laneId: z.string().trim().min(1).max(40),
  buyPct: z.number().min(-3).max(3),
  sellPct: z.number().min(-3).max(3),
});

export const worldCareerOfferInputSchema = z.object({
  company: z.string().trim().min(1).max(90),
  level: z.number().int().min(0).max(3),
  note: z.string().trim().max(500).default(""),
});

export const worldEffectsSchema = z.object({
  days: z.number().int().min(0).max(3).default(0),
  companyCash: z.number().min(-30000).max(30000).default(0),
  personalCash: z.number().min(-6000).max(6000).default(0),
  reputation: z.number().min(-4).max(4).default(0),
  trust: z.number().min(-3).max(6).default(0),
  marketMoves: z.array(worldMarketMoveSchema).max(3).default([]),
});

export const worldTurnSchema = z.object({
  narration: z.string().trim().min(1).max(2600),
  headline: z.string().trim().max(160).default(""),
  news: z.array(worldNewsInputSchema).max(3).default([]),
  offers: z.array(worldOfferInputSchema).max(2).default([]),
  careerOffers: z.array(worldCareerOfferInputSchema).max(1).default([]),
  effects: worldEffectsSchema,
});

export const worldLaneContextSchema = z.object({
  id: z.string(),
  commodity: z.string(),
  origin: z.string(),
  destination: z.string(),
  baseBuy: z.number(),
  baseSell: z.number(),
  buy: z.number(),
  sell: z.number(),
  volatility: z.number(),
  note: z.string(),
});

export const worldContextSchema = z.object({
  day: z.number(),
  seat: z.enum(["supplier", "buyer", "middleman"]),
  path: z.enum(["founder", "employee"]),
  seatMeaning: z.string(),
  player: z.object({
    name: z.string(),
    title: z.string(),
    level: z.number(),
    salaryWeekly: z.number(),
    authority: z.number(),
    personalCash: z.number(),
    reputation: z.number(),
    trust: z.number(),
    companyName: z.string(),
  }),
  firm: z.object({ cash: z.number() }),
  lanes: z.array(worldLaneContextSchema).max(8),
  offers: z
    .array(
      z.object({
        title: z.string(),
        laneId: z.string(),
        counterparty: z.string(),
        volumeMt: z.number(),
        buyPrice: z.number(),
        sellPrice: z.number(),
        settleDays: z.number(),
        risk: z.string(),
        note: z.string(),
      }),
    )
    .max(8),
  contracts: z
    .array(
      z.object({
        title: z.string(),
        laneId: z.string(),
        counterparty: z.string(),
        volumeMt: z.number(),
        cashOut: z.number(),
        cashIn: z.number(),
        startedDay: z.number(),
        settleDay: z.number(),
      }),
    )
    .max(8),
  news: z
    .array(z.object({ day: z.number(), headline: z.string(), body: z.string(), tone: z.string() }))
    .max(6),
  log: z.array(z.string()).max(8),
  companies: z
    .array(
      z.object({
        name: z.string(),
        seat: z.string(),
        city: z.string(),
        focus: z.string(),
      }),
    )
    .max(24),
  careerOffers: z
    .array(
      z.object({
        company: z.string(),
        level: z.number(),
        note: z.string(),
      }),
    )
    .max(3),
});

export const worldRequestSchema = z.object({
  mode: z.enum(["advance", "scan", "work", "network", "action"]),
  action: z.string().trim().max(1200).default(""),
  context: worldContextSchema,
});

export type WorldNewsInput = z.infer<typeof worldNewsInputSchema>;
export type WorldOfferInput = z.infer<typeof worldOfferInputSchema>;
export type WorldMarketMove = z.infer<typeof worldMarketMoveSchema>;
export type WorldEffects = z.infer<typeof worldEffectsSchema>;
export type WorldTurn = z.infer<typeof worldTurnSchema>;
export type WorldRequest = z.infer<typeof worldRequestSchema>;
export type WorldContext = z.infer<typeof worldContextSchema>;

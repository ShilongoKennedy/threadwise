import { z } from "zod";
import {
  FIRST_MISSION_ID,
  MISSION_INCOTERMS,
  MISSION_PAY_TERMS,
  MISSION_ROUTES,
} from "../../../fairway/src/missions";

const decisionPhase = z.enum(["pilot", "scale"]);
const rationale = z.string().trim().min(1).max(1200);
const at = z.number().finite();

const buyerDecision = z.object({
  kind: z.literal("buyer"),
  phase: decisionPhase,
  route: z.enum(MISSION_ROUTES),
  incoterm: z.enum(MISSION_INCOTERMS),
  payTerm: z.enum(MISSION_PAY_TERMS),
  rationale,
  at,
});

const producerDecision = z.object({
  kind: z.literal("producer"),
  phase: decisionPhase,
  incoterm: z.enum(MISSION_INCOTERMS),
  payTerm: z.enum(MISSION_PAY_TERMS),
  rationale,
  at,
});

const intermediaryDecision = z.object({
  kind: z.literal("intermediary"),
  phase: decisionPhase,
  hubMargin: z.number().finite().min(0).max(0.5),
  rationale,
  at,
});

export const missionDecisionSchema = z.discriminatedUnion("kind", [
  buyerDecision,
  producerDecision,
  intermediaryDecision,
]);

const baseInput = z.object({
  missionId: z.literal(FIRST_MISSION_ID),
  specVersion: z.string().trim().min(1).max(40),
  seat: z.enum(["producer", "buyer", "intermediary"]),
  phase: z.enum(["brief", "read", "pilot", "pilot-result", "scale", "scale-result", "debrief"]),
  decisions: z.array(missionDecisionSchema).max(8),
});

export const coachInputSchema = baseInput.extend({
  mode: z.enum(["question", "hint"]).default("question"),
  question: z.string().trim().max(800).default(""),
});

export const debriefInputSchema = baseInput.extend({
  checks: z.record(z.string(), z.string()).default({}),
});

export const transferInputSchema = z.object({
  caseId: z.string().trim().min(1).max(40),
  choice: z.enum(["direct", "hub"]),
  rationale: z.string().trim().min(1).max(1200),
});

export type CoachInput = z.infer<typeof coachInputSchema>;
export type DebriefInput = z.infer<typeof debriefInputSchema>;
export type TransferInput = z.infer<typeof transferInputSchema>;

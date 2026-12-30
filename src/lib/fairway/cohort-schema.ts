import { z } from "zod";

const cohortCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6,12}$/, "Cohort codes are 6–12 letters or digits.");

export const cohortInputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    title: z.string().trim().min(1).max(80).optional(),
  }),
  z.object({
    action: z.literal("load"),
    code: cohortCode,
  }),
  z.object({
    action: z.literal("submit"),
    code: cohortCode,
    record: z.string().trim().min(20).max(40_000),
  }),
]);

export type CohortInput = z.infer<typeof cohortInputSchema>;

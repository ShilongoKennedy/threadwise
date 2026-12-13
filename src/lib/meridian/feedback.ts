import { generateObject } from "ai";
import { z } from "zod";
import { getModel } from "@/lib/threadwise/ai/ai-providers.server";

export const feedbackSchema = z.object({
  rating: z.enum(["still forming", "solid", "precise"]),
  noticed: z.string().trim().min(20).max(700),
  missed: z.string().trim().min(10).max(700),
  correction: z.string().trim().min(10).max(600),
  next: z.string().trim().min(10).max(500),
});

export type Feedback = z.infer<typeof feedbackSchema>;

export async function assessExplanation(input: {
  question: string;
  concept: string;
  terms: string[];
  answer: string;
}): Promise<Feedback> {
  const { object } = await generateObject({
    model: getModel("deepseek"),
    schema: feedbackSchema,
    temperature: 0.2,
    maxOutputTokens: 900,
    system: `You are a rigorous but generous tutor in international trade and political economy. You are assessing a master's student's explanation. The goal is diagnostic, not flattering.

Do not rewrite the student's answer. Do not introduce new facts that were not part of the question. Identify one thing they genuinely understood, one gap or imprecision, one correction, and one next question that would deepen their understanding. If the answer is vague, say what is vague. If it is accurate, say why. Never give a percentage or a grade.`,
    prompt: `CONCEPT: ${input.concept}\nQUESTION: ${input.question}\nKEY TERMS: ${input.terms.join(", ")}\n\nSTUDENT'S EXPLANATION:\n${input.answer}`,
  });
  return object;
}

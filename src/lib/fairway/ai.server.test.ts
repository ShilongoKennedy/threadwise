import { generateText } from "ai";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ai")>();
  return { ...actual, generateText: vi.fn() };
});

vi.mock("@/lib/threadwise/ai/ai-providers.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/threadwise/ai/ai-providers.server")>();
  return { ...actual, getModel: vi.fn(() => ({ modelId: "test-model" })) };
});

import { FIRST_MISSION } from "../../../fairway/src/missions";
import {
  coachReplySchema,
  debriefReplySchema,
  handleFairwayCoach,
  handleFairwayDebrief,
  handleFairwayTransfer,
  transferReplySchema,
} from "./ai.server";

const basePayload = {
  missionId: FIRST_MISSION.id,
  specVersion: FIRST_MISSION.version,
  seat: "buyer",
  phase: "read",
  decisions: [
    {
      kind: "buyer",
      phase: "pilot",
      route: "hub",
      incoterm: "FOB Walvis Bay",
      payTerm: "Letter of Credit (LC)",
      rationale: "The hub consolidates the half-full direct container.",
      at: 1,
    },
  ],
  mode: "question",
  question: "Why is the hub cheaper at 12 MT?",
};

function post(body: unknown) {
  return new Request("http://localhost/api/fairway/coach", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Fairway AI endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a grounded coach reply and passes the fact pack to the model", async () => {
    vi.mocked(generateText).mockResolvedValue({
      output: {
        answer:
          "At 12 MT the direct container is half full. Direct lands at €17.40/kg and the hub at €17.39/kg, so the hub is marginally cheaper.",
        probe: "What would make that one-cent gap irrelevant?",
        evidenceIds: ["direct-landed", "hub-landed", "direct-fill"],
        sourceIds: ["workbook-01"],
      },
    } as never);

    const response = await handleFairwayCoach(post(basePayload));
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      answer: string;
      evidenceIds: string[];
      sourceIds: string[];
    };
    expect(body.answer).toContain("hub");
    expect(body.evidenceIds).toEqual(["direct-landed", "hub-landed", "direct-fill"]);
    expect(body.sourceIds).toEqual(["workbook-01"]);

    const call = vi.mocked(generateText).mock.calls[0]?.[0] as { prompt?: string } | undefined;
    expect(call?.prompt).toContain("direct-landed");
    expect(call?.prompt).toContain("workbook-01");
  });

  it("returns the safe fallback when the model introduces an unsupported figure", async () => {
    vi.mocked(generateText).mockResolvedValue({
      output: {
        answer: "The freight rate is €9,999, which settles the point.",
        probe: "",
        evidenceIds: [],
        sourceIds: [],
      },
    } as never);

    const response = await handleFairwayCoach(post(basePayload));
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).not.toContain("9,999");
    expect(text).not.toContain("9999");
    expect(text).toContain("will not invent a figure");
    expect(generateText).toHaveBeenCalledTimes(2);
  });

  it("retries once with stricter numeric instructions and then returns the valid reply", async () => {
    vi.mocked(generateText)
      .mockResolvedValueOnce({
        output: {
          answer: "The freight rate is €9,999, which settles the point.",
          probe: "",
          evidenceIds: [],
          sourceIds: [],
        },
      } as never)
      .mockResolvedValueOnce({
        output: {
          answer: "At 12 MT the direct container is half full, so the hub is cheaper.",
          probe: "What would make that per-kilo gap irrelevant?",
          evidenceIds: ["direct-fill", "hub-landed"],
          sourceIds: ["workbook-01"],
        },
      } as never);

    const response = await handleFairwayCoach(post(basePayload));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { answer: string };
    expect(body.answer).toContain("half full");
    expect(generateText).toHaveBeenCalledTimes(2);
    const retry = vi.mocked(generateText).mock.calls[1]?.[0] as { system?: string } | undefined;
    expect(retry?.system).toContain("unsupported numeric figures");
  });

  it("returns 409 and does not call the model for a stale mission version", async () => {
    const response = await handleFairwayCoach(post({ ...basePayload, specVersion: "0.0.0-stale" }));
    expect(response.status).toBe(409);
    expect(generateText).not.toHaveBeenCalled();
  });

  it("returns 400 for an invalid decision term", async () => {
    const response = await handleFairwayCoach(
      post({
        ...basePayload,
        decisions: [{ ...basePayload.decisions[0], incoterm: "DAP Helsinki" }],
      }),
    );
    expect(response.status).toBe(400);
    expect(generateText).not.toHaveBeenCalled();
  });

  it("evaluates the transfer bench without letting the model choose the route", async () => {
    vi.mocked(generateText).mockResolvedValue({
      output: {
        verdict: "sound",
        summary:
          "You connect the weaker euro and delay exposure to a higher break-even, so 13 MT sits below it.",
        strengths: ["Names the break-even shift."],
        gaps: [],
        probe: "What volume would put this case back above break-even?",
        evidenceIds: ["transfer-break-even", "transfer-base-break-even", "transfer-volume"],
        sourceIds: ["workbook-01"],
      },
    } as never);

    const response = await handleFairwayTransfer(
      new Request("http://localhost/api/fairway/transfer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          caseId: "shock-13",
          choice: "hub",
          rationale:
            "The six percent weaker euro and the delay exposure lift the break-even to 14.2 MT, so 13 MT is below it.",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      choiceCorrect: boolean;
      expectedRoute: string;
      verdict: string;
      expectedBreakEven: number;
    };
    expect(body.choiceCorrect).toBe(true);
    expect(body.expectedRoute).toBe("hub");
    expect(body.verdict).toBe("sound");
    expect(body.expectedBreakEven).toBeCloseTo(14.2, 1);
  });

  it("forces an unsupported verdict when the transfer route is wrong", async () => {
    vi.mocked(generateText).mockResolvedValue({
      output: {
        verdict: "sound",
        summary: "The learner chose direct with a confident rationale.",
        strengths: [],
        gaps: [],
        probe: "",
        evidenceIds: [],
        sourceIds: [],
      },
    } as never);

    const response = await handleFairwayTransfer(
      new Request("http://localhost/api/fairway/transfer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          caseId: "shock-13",
          choice: "direct",
          rationale: "Direct has fewer handoffs.",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as { verdict: string; choiceCorrect: boolean };
    expect(body.choiceCorrect).toBe(false);
    expect(body.verdict).toBe("unsupported");
  });

  it("rejects a transfer case id that is not in the mission pack", async () => {
    const response = await handleFairwayTransfer(
      new Request("http://localhost/api/fairway/transfer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          caseId: "invented-case",
          choice: "hub",
          rationale: "The break-even moved.",
        }),
      }),
    );
    expect(response.status).toBe(400);
    expect(generateText).not.toHaveBeenCalled();
  });

  it("accepts a full fact-pack citation list in the reply schemas", () => {
    const ids = Array.from({ length: 31 }, (_, index) => `fact-${index}`);
    const coach = coachReplySchema.safeParse({
      answer: "The hub is cheaper at 12 MT.",
      probe: "What changes at 44 MT?",
      evidenceIds: ids,
      sourceIds: ["workbook-01"],
    });
    const debrief = debriefReplySchema.safeParse({
      headline: "The route flip is justified.",
      summary: "The direct containers fill at 44 MT.",
      strengths: [],
      gaps: [],
      probe: "What risk remains?",
      evidenceIds: ids,
      sourceIds: ["workbook-01"],
    });
    const transfer = transferReplySchema.safeParse({
      verdict: "partial",
      summary: "The route is right but the mechanism is missing.",
      strengths: [],
      gaps: [],
      probe: "Which figure moved?",
      evidenceIds: ids,
      sourceIds: ["workbook-01"],
    });
    expect(coach.success).toBe(true);
    expect(debrief.success).toBe(true);
    expect(transfer.success).toBe(true);
  });

  it("builds a structured debrief with supplied checks", async () => {
    vi.mocked(generateText).mockResolvedValue({
      output: {
        headline: "You read the volume shift correctly.",
        summary:
          "The hub is cheaper at 12 MT and Direct is cheaper at 44 MT because the direct containers fill and the fixed import overhead spreads.",
        strengths: ["You used the fill-rate mechanism."],
        gaps: ["Name the risk-transfer point before choosing CIF."],
        probe: "What would you check before trusting a one-cent gap?",
        evidenceIds: ["direct-fill", "break-even"],
        sourceIds: ["workbook-01"],
      },
    } as never);

    const response = await handleFairwayDebrief(
      new Request("http://localhost/api/fairway/debrief", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...basePayload,
          mode: undefined,
          question: undefined,
          phase: "debrief",
          decisions: [
            ...basePayload.decisions,
            {
              kind: "buyer",
              phase: "scale",
              route: "direct",
              incoterm: "FOB Walvis Bay",
              payTerm: "Letter of Credit (LC)",
              rationale: "At 44 MT the direct containers fill and the fixed overhead spreads.",
              at: 2,
            },
          ],
          checks: { "cost-44": "b" },
        }),
      }),
    );
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      headline: string;
      strengths: string[];
      sourceIds: string[];
    };
    expect(body.headline).toContain("volume");
    expect(body.strengths).toHaveLength(1);
    expect(body.sourceIds).toEqual(["workbook-01"]);
    const call = vi.mocked(generateText).mock.calls[0]?.[0] as { prompt?: string } | undefined;
    expect(call?.prompt).toContain("Net 60");
    expect(call?.prompt).toContain("checkDetails");
  });
});

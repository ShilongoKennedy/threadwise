import { useEffect, useMemo, useRef, useState } from "react";
import type {
  CoachReply,
  DebriefReply,
  MissionDecision,
  MissionFact,
  MissionPhaseId,
  MissionRole,
  MissionSpec,
} from "../missions";

interface CoachProps {
  spec: MissionSpec;
  seat: MissionRole;
  phase: MissionPhaseId;
  decisions: MissionDecision[];
  facts: MissionFact[];
  prompt?: { id: number; question: string } | null;
}

function citationNames(ids: string[], items: { id: string; label: string }[]): string[] {
  return ids
    .map((id) => items.find((item) => item.id === id)?.label)
    .filter((value): value is string => Boolean(value));
}

function PromptRows({
  prompts,
  disabled,
  onPick,
}: {
  prompts: string[];
  disabled: boolean;
  onPick: (prompt: string) => void;
}) {
  return (
    <div className="mission-prompts">
      {prompts.map((prompt) => (
        <button key={prompt} type="button" disabled={disabled} onClick={() => onPick(prompt)}>
          {prompt}
        </button>
      ))}
    </div>
  );
}

const PHASE_PROMPTS: Record<MissionPhaseId, string[]> = {
  brief: ["What should I compare first?", "Is the hub always cheaper?"],
  read: ["What drives the break-even?", "What does the hub really sell?"],
  pilot: ["What should I watch before deciding?", "Where does risk sit under my Incoterm?"],
  "pilot-result": ["What did my decision change?", "What should I test at 44 MT?"],
  scale: ["What has changed at 44 MT?", "What is my outside option?"],
  "scale-result": ["Why did the answer flip?", "What would I have to change to win?"],
  debrief: ["Explain the trade-off I just made.", "What should I remember on the next lane?"],
};

export function MissionCoach({ spec, seat, phase, decisions, facts, prompt }: CoachProps) {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<CoachReply | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lastPrompt = useRef<number | null>(null);

  useEffect(() => {
    setReply(null);
    setError("");
  }, [phase, decisions.length]);

  useEffect(() => {
    if (!prompt || prompt.id === lastPrompt.current) return;
    lastPrompt.current = prompt.id;
    void ask("question", prompt.question);
  }, [prompt]);

  const sourceLabels = useMemo(
    () => spec.sources.map((source) => ({ id: source.id, label: source.title })),
    [spec],
  );

  async function ask(mode: "question" | "hint", ownQuestion?: string) {
    const prompt = (ownQuestion ?? question).trim();
    if (mode === "question" && !prompt) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/fairway/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionId: spec.id,
          specVersion: spec.version,
          seat,
          phase,
          decisions,
          mode,
          question: prompt,
        }),
      });
      const body = (await response.json()) as CoachReply & { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(body.error ?? body.message ?? "The coach could not answer just now.");
      }
      setReply({
        answer: body.answer,
        probe: body.probe,
        evidenceIds: Array.isArray(body.evidenceIds) ? body.evidenceIds : [],
        sourceIds: Array.isArray(body.sourceIds) ? body.sourceIds : [],
      });
      setQuestion("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The coach could not answer just now.");
    } finally {
      setBusy(false);
    }
  }

  const citations = reply ? citationNames(reply.sourceIds, sourceLabels) : [];
  const evidence = reply
    ? citationNames(
        reply.evidenceIds,
        facts.map((fact) => ({ id: fact.id, label: fact.label })),
      )
    : [];

  return (
    <section className="mission-coach" aria-label="AI coach">
      <header>
        <p className="kicker">AI coach</p>
        <h2>Ask, then test the answer.</h2>
        <p>
          The coach sees this seat’s current facts and the cited sources below. It does not change
          the simulation or award mastery.
        </p>
      </header>

      <PromptRows
        prompts={PHASE_PROMPTS[phase]}
        disabled={busy}
        onPick={(prompt) => void ask("question", prompt)}
      />

      <form
        className="mission-coach-form"
        onSubmit={(event) => {
          event.preventDefault();
          void ask("question");
        }}
      >
        <label htmlFor={`mission-coach-${phase}`} className="sr-only">
          Ask the Fairway coach
        </label>
        <textarea
          id={`mission-coach-${phase}`}
          value={question}
          maxLength={800}
          rows={3}
          placeholder="Why is the answer different at 44 MT?"
          onChange={(event) => setQuestion(event.target.value)}
        />
        <div>
          <button type="submit" disabled={busy || !question.trim()}>
            {busy ? "Thinking…" : "Ask the coach"}
          </button>
          <button type="button" disabled={busy} onClick={() => void ask("hint")}>
            Give me a hint
          </button>
        </div>
      </form>

      {error ? (
        <p className="mission-coach-error" role="status">
          {error}
        </p>
      ) : null}

      {reply ? (
        <div className="mission-coach-reply" aria-live="polite">
          <p>{reply.answer}</p>
          {reply.probe ? <p className="mission-coach-probe">{reply.probe}</p> : null}
          {evidence.length || citations.length ? (
            <p className="mission-coach-citations">
              {evidence.length ? <span>Grounded in: {evidence.join("; ")}</span> : null}
              {citations.length ? <span>Sources: {citations.join("; ")}</span> : null}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

interface DebriefProps {
  spec: MissionSpec;
  seat: MissionRole;
  phase: MissionPhaseId;
  decisions: MissionDecision[];
  facts: MissionFact[];
  checks: Record<string, string>;
}

export function MissionDebriefCoach({ spec, seat, phase, decisions, facts, checks }: DebriefProps) {
  const [reply, setReply] = useState<DebriefReply | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function requestDebrief() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/fairway/debrief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionId: spec.id,
          specVersion: spec.version,
          seat,
          phase,
          decisions,
          checks,
        }),
      });
      const body = (await response.json()) as DebriefReply & { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(body.error ?? body.message ?? "The debrief could not be built just now.");
      }
      setReply(body);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "The debrief could not be built just now.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!reply) {
    return (
      <section className="mission-debrief-coach">
        <p className="kicker">Coach debrief</p>
        <h2>Pull the reasoning together.</h2>
        <p>
          The debrief uses your decisions, your written rationale and the mission’s source pack. It
          will not replace the evidence profile below.
        </p>
        <button type="button" disabled={busy} onClick={() => void requestDebrief()}>
          {busy ? "Building the debrief…" : "Get the coach debrief"}
        </button>
        {error ? (
          <p className="mission-coach-error" role="status">
            {error}
          </p>
        ) : null}
      </section>
    );
  }

  const evidence = citationNames(
    reply.evidenceIds ?? [],
    facts.map((fact) => ({ id: fact.id, label: fact.label })),
  );
  const citations = citationNames(
    reply.sourceIds ?? [],
    spec.sources.map((source) => ({ id: source.id, label: source.title })),
  );

  return (
    <section className="mission-debrief-coach" aria-live="polite">
      <p className="kicker">Coach debrief</p>
      <h2>{reply.headline}</h2>
      <p>{reply.summary}</p>
      <div className="mission-debrief-columns">
        <div>
          <h3>What worked</h3>
          <ul>
            {(reply.strengths ?? []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>What to revisit</h3>
          <ul>
            {(reply.gaps ?? []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
      {reply.probe ? <p className="mission-coach-probe">{reply.probe}</p> : null}
      {evidence.length || citations.length ? (
        <p className="mission-coach-citations">
          {evidence.length ? <span>Grounded in: {evidence.join("; ")}</span> : null}
          {citations.length ? <span>Sources: {citations.join("; ")}</span> : null}
        </p>
      ) : null}
    </section>
  );
}

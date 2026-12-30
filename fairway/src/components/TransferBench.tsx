import { useMemo, useState } from "react";
import {
  TRANSFER_CASES,
  TRANSFER_DEFAULT_CASE,
  type MissionTransferResult,
  type TransferCase,
} from "../missions";
import { mt } from "../format";

interface TransferReply {
  verdict: "sound" | "partial" | "unsupported";
  summary: string;
  strengths: string[];
  gaps: string[];
  probe: string;
  evidenceIds: string[];
  sourceIds: string[];
  choiceCorrect: boolean;
  expectedRoute: "direct" | "hub";
  expectedBreakEven: number | null;
  baselineBreakEven: number | null;
  caseId: string;
}

const VERDICT_LABEL: Record<TransferReply["verdict"], string> = {
  sound: "Reasoning holds",
  partial: "Partly supported",
  unsupported: "Not supported",
};

export function TransferBench({
  onResult,
}: {
  onResult?: (result: MissionTransferResult) => void;
}) {
  const [caseId, setCaseId] = useState(TRANSFER_DEFAULT_CASE.id);
  const [choice, setChoice] = useState<"direct" | "hub" | "">("");
  const [rationale, setRationale] = useState("");
  const [reply, setReply] = useState<TransferReply | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const item: TransferCase = useMemo(
    () => TRANSFER_CASES.find((candidate) => candidate.id === caseId) ?? TRANSFER_DEFAULT_CASE,
    [caseId],
  );
  const visibleFacts = useMemo(
    () => item.facts.filter((fact) => fact.id !== "transfer-cheaper"),
    [item],
  );

  function reset(nextCaseId = caseId) {
    setCaseId(nextCaseId);
    setChoice("");
    setRationale("");
    setReply(null);
    setError("");
  }

  async function submit() {
    if (!choice) {
      setError("Choose a route before you ask the examiner.");
      return;
    }
    if (!rationale.trim()) {
      setError("Write the mechanism: what changed, and why does it flip the route?");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/fairway/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: item.id, choice, rationale }),
      });
      const data = (await response.json()) as TransferReply & { error?: string };
      if (!response.ok) {
        setError(data.error ?? "The examiner could not read that answer.");
        return;
      }
      setReply(data);
      onResult?.({
        caseId: data.caseId,
        choice,
        choiceCorrect: data.choiceCorrect,
        expectedRoute: data.expectedRoute,
        verdict: data.verdict,
        at: Date.now(),
      });
    } catch {
      setError("The examiner is unreachable just now. The case itself is unaffected.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="transfer-bench">
      <div className="transfer-head">
        <p className="kicker">Transfer bench · unseen case</p>
        <h2>A new order, not the one you rehearsed.</h2>
        <p>
          The six checks diagnose the original mission. This bench tests whether the idea moves to a
          case you have not seen. The workbook decides the route; the examiner judges only your
          explanation.
        </p>
      </div>

      <div className="transfer-tabs" role="tablist" aria-label="Transfer cases">
        {TRANSFER_CASES.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            role="tab"
            aria-selected={candidate.id === caseId}
            className={candidate.id === caseId ? "on" : ""}
            onClick={() => reset(candidate.id)}
          >
            {candidate.label}
          </button>
        ))}
      </div>

      <div className="transfer-case">
        <h3>{item.title}</h3>
        <p>{item.prompt}</p>
        <dl className="transfer-facts">
          {visibleFacts.map((fact) => (
            <div key={fact.id}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
        <p className="transfer-case-meta">
          Case {item.label} · volume {mt(item.volume)} · delay risk{" "}
          {Math.round(item.delayRisk * 1000) / 10}% · FX {Math.round(item.fxShift * 1000) / 10}%
        </p>

        <fieldset className="transfer-choice">
          <legend>Your route</legend>
          <button
            type="button"
            className={choice === "direct" ? "on" : ""}
            onClick={() => setChoice("direct")}
          >
            Direct import
          </button>
          <button
            type="button"
            className={choice === "hub" ? "on" : ""}
            onClick={() => setChoice("hub")}
          >
            Rotterdam hub
          </button>
        </fieldset>

        <label className="transfer-rationale">
          <span>What flips the route?</span>
          <textarea
            rows={4}
            value={rationale}
            onChange={(event) => setRationale(event.target.value)}
            placeholder="Name the mechanism, not just the answer. Which figure moved, and how did it change the comparison?"
          />
        </label>
        <div className="transfer-actions">
          <button
            type="button"
            className="mission-primary"
            disabled={busy}
            onClick={() => void submit()}
          >
            {busy ? "Asking the examiner…" : "Ask the examiner"}
          </button>
          <button type="button" onClick={() => reset()}>
            Clear
          </button>
        </div>
        {error ? <p className="mission-coach-error">{error}</p> : null}
      </div>

      {reply ? (
        <div className={`transfer-reply is-${reply.verdict}`} role="status" aria-live="polite">
          <div className="transfer-reply-head">
            <span>{VERDICT_LABEL[reply.verdict]}</span>
            <strong>
              Model: {reply.expectedRoute === "direct" ? "Direct import" : "Rotterdam hub"} ·
              break-even{" "}
              {reply.expectedBreakEven === null ? "not found" : mt(reply.expectedBreakEven)}
            </strong>
          </div>
          <p>{reply.summary}</p>
          {reply.strengths.length ? (
            <div>
              <h4>What holds</h4>
              <ul>
                {reply.strengths.map((strength) => (
                  <li key={strength}>{strength}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {reply.gaps.length ? (
            <div>
              <h4>What is missing</h4>
              <ul>
                {reply.gaps.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {reply.probe ? <p className="transfer-probe">{reply.probe}</p> : null}
          <p className="transfer-small">
            The route and break-even are workbook outputs; the explanation is assessed by the model
            against the supplied evidence. No point score is assigned.
          </p>
        </div>
      ) : null}
    </section>
  );
}

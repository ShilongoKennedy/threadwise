import { useState } from "react";
import { normalizeCohortCode, readCohortCode } from "../missions";

export function CohortSubmit({
  recordCode,
  initialCode,
}: {
  recordCode: string;
  initialCode?: string | null;
}) {
  const [code, setCode] = useState(initialCode ?? readCohortCode() ?? "");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const normalized = normalizeCohortCode(code);
    if (!normalized) {
      setStatus("Enter the 6–12 character classroom code from your instructor.");
      return;
    }
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch("/api/fairway/cohort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", code: normalized, record: recordCode }),
      });
      const data = (await response.json()) as {
        error?: string;
        duplicate?: boolean;
        count?: number | null;
      };
      if (!response.ok) {
        setStatus(data.error ?? "The classroom could not accept that record.");
        return;
      }
      setStatus(
        data.duplicate
          ? "This run is already in the classroom."
          : `Submitted to classroom ${normalized}. ${data.count === null ? "" : `${data.count} record${data.count === 1 ? "" : "s"} now in the room.`}`,
      );
    } catch {
      setStatus(
        "The classroom is unreachable just now. The learning-record code still works as the fallback.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cohort-submit">
      <div>
        <p className="kicker">Live classroom · optional</p>
        <h2>Submit this run to your classroom.</h2>
        <p>
          Paste the <strong>short classroom code</strong> your instructor shared. No account is
          needed. The instructor sees the anonymous decision log, diagnostic answers and transfer
          verdict. If you cannot use the live code, copy your long <code>FWR1.</code>{" "}
          learning-record code instead; the instructor can import that offline.
        </p>
      </div>
      <div className="cohort-submit-form">
        <label>
          <span>Classroom code</span>
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            placeholder="e.g. K7M2QP"
            maxLength={12}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <button
          type="button"
          className="mission-primary"
          disabled={busy}
          onClick={() => void submit()}
        >
          {busy ? "Submitting…" : "Submit to classroom"}
        </button>
        {status ? (
          <p className="cohort-submit-status" role="status">
            {status}
          </p>
        ) : null}
      </div>
    </section>
  );
}

import { useEffect, useMemo, useState } from "react";
import { SimHeader } from "../components/SimHeader";
import { eur, pct } from "../format";
import type { Inputs } from "../model";
import {
  FIRST_MISSION,
  LEARNING_RECORD_PREFIX,
  analyzeCohort,
  buildMissionState,
  checksForSeat,
  cohortStudentLink,
  decodeLearningRecord,
  encodeLearningRecord,
  makeLearningRecord,
  normalizeCohortCode,
  type LearningRecord,
  type MissionDecision,
  type MissionProgress,
  type MissionRole,
  type MissionTransferResult,
} from "../missions";

const STORAGE_KEY = "fairway:v1:cohort:records";
const LIVE_CODE_KEY = "fairway:v1:cohort:live-code";

interface CohortEntry {
  code: string;
  record: LearningRecord;
  demo?: boolean;
  live?: boolean;
}

interface LiveCohort {
  code: string;
  title: string;
  records: LearningRecord[];
}

const SEAT_LABEL: Record<MissionRole, string> = {
  producer: "Producer",
  buyer: "Buyer",
  intermediary: "Intermediary",
};

const VERDICT_LABEL: Record<MissionTransferResult["verdict"], string> = {
  sound: "Reasoning holds",
  partial: "Partly supported",
  unsupported: "Not supported",
};

function demoProgress(
  seat: MissionRole,
  decisions: MissionDecision[],
  checks: Record<string, string>,
  transfer: MissionTransferResult,
): MissionProgress {
  return {
    version: 1,
    missionId: FIRST_MISSION.id,
    specVersion: FIRST_MISSION.version,
    seat,
    phase: "debrief",
    decisions,
    checks,
    transfer,
    startedAt: 1,
    updatedAt: 1,
  };
}

function demoEntries(): CohortEntry[] {
  const buyer: MissionDecision[] = [
    {
      kind: "buyer",
      phase: "pilot",
      route: "hub",
      incoterm: "FOB Walvis Bay",
      payTerm: "Letter of Credit (LC)",
      rationale: "At 12 MT the direct box is half full.",
      at: 1,
    },
    {
      kind: "buyer",
      phase: "scale",
      route: "direct",
      incoterm: "FOB Walvis Bay",
      payTerm: "Letter of Credit (LC)",
      rationale: "At 44 MT the containers fill and the fixed overhead spreads.",
      at: 2,
    },
  ];
  const producer: MissionDecision[] = [
    {
      kind: "producer",
      phase: "pilot",
      incoterm: "FOB Walvis Bay",
      payTerm: "Letter of Credit (LC)",
      rationale: "Protect cash for the pilot.",
      at: 1,
    },
    {
      kind: "producer",
      phase: "scale",
      incoterm: "DDP Helsinki",
      payTerm: "Net 60",
      rationale: "At 44 MT the retailer can fill containers; DDP and Net 60 keep the account.",
      at: 2,
    },
  ];
  const intermediary: MissionDecision[] = [
    {
      kind: "intermediary",
      phase: "pilot",
      hubMargin: 0.12,
      rationale: "The buyer needs a cleared trial.",
      at: 1,
    },
    {
      kind: "intermediary",
      phase: "scale",
      hubMargin: 0.09,
      rationale: "The buyer can fill containers at 44 MT; try to hold some margin.",
      at: 2,
    },
  ];
  return [
    {
      code: "",
      demo: true,
      record: makeLearningRecord(
        demoProgress(
          "buyer",
          buyer,
          { "cost-44": "b", "cash-net60": "a", "role-buyer": "a" },
          {
            caseId: "shock-13",
            choice: "hub",
            choiceCorrect: true,
            expectedRoute: "hub",
            verdict: "sound",
            at: 2,
          },
        ),
      ),
    },
    {
      code: "",
      demo: true,
      record: makeLearningRecord(
        demoProgress(
          "producer",
          producer,
          { "cost-44": "b", "risk-cif": "a", "role-producer": "b" },
          {
            caseId: "shock-13",
            choice: "hub",
            choiceCorrect: true,
            expectedRoute: "hub",
            verdict: "partial",
            at: 2,
          },
        ),
      ),
    },
    {
      code: "",
      demo: true,
      record: makeLearningRecord(
        demoProgress(
          "intermediary",
          intermediary,
          { "cost-44": "b", "role-intermediary": "b" },
          {
            caseId: "shock-13",
            choice: "direct",
            choiceCorrect: false,
            expectedRoute: "hub",
            verdict: "unsupported",
            at: 2,
          },
        ),
      ),
    },
  ].map((entry) => ({ ...entry, code: encodeLearningRecord(entry.record) }));
}

function loadEntries(): CohortEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CohortEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry) => decodeLearningRecord(entry.code));
  } catch {
    return [];
  }
}

function persist(entries: CohortEntry[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // The room remains usable in memory when storage is unavailable.
  }
}

function csvEscape(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function finalDecision(record: LearningRecord): MissionDecision | undefined {
  return (
    record.decisions.find((decision) => decision.phase === "scale") ??
    record.decisions.find((decision) => decision.phase === "pilot")
  );
}

function SummaryCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="cohort-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      <em>{note}</em>
    </div>
  );
}

function Distribution({
  label,
  parts,
  total,
}: {
  label: string;
  parts: Array<{ label: string; count: number }>;
  total: number;
}) {
  return (
    <article className="cohort-dist">
      <h3>{label}</h3>
      {parts.map((part) => (
        <div key={part.label} className="cohort-bar-row">
          <span>{part.label}</span>
          <div className="cohort-bar">
            <i style={{ width: `${total ? (part.count / total) * 100 : 0}%` }} />
          </div>
          <b>{part.count}</b>
        </div>
      ))}
    </article>
  );
}

export function Cohort({ inputs }: { inputs: Inputs }) {
  const [entries, setEntries] = useState<CohortEntry[]>([]);
  const [raw, setRaw] = useState("");
  const [status, setStatus] = useState("");
  const [live, setLive] = useState<LiveCohort | null>(null);
  const [liveTitle, setLiveTitle] = useState("Fairway classroom");
  const [liveCodeInput, setLiveCodeInput] = useState("");
  const [liveStatus, setLiveStatus] = useState("");
  const [liveBusy, setLiveBusy] = useState(false);
  const [mode, setMode] = useState<"live" | "offline">("live");

  useEffect(() => {
    const loaded = loadEntries();
    setEntries(loaded);
    if (loaded.length) setMode("offline");
    const storedCode = window.localStorage.getItem(LIVE_CODE_KEY);
    if (storedCode) void loadLive(storedCode);
  }, []);

  const liveEntries = useMemo<CohortEntry[]>(
    () =>
      (live?.records ?? []).map((record) => ({
        code: encodeLearningRecord(record),
        record,
        live: true,
      })),
    [live],
  );
  const activeEntries = mode === "live" ? liveEntries : entries;
  const records = useMemo(() => activeEntries.map((entry) => entry.record), [activeEntries]);
  const summary = useMemo(() => analyzeCohort(records), [records]);
  const totalSeats = summary.total;
  const activeCount = activeEntries.length;

  function store(next: CohortEntry[], message: string) {
    setEntries(next);
    persist(next);
    setStatus(message);
  }

  function addRecords() {
    const trimmed = raw.trim().toUpperCase();
    if (live && trimmed === live.code) {
      setStatus(
        `That is the live classroom code (${live.code}), not a learning record. Switch to Live classroom and share the student link; students submit there themselves.`,
      );
      return;
    }
    const parts = raw
      .split(/\s+/)
      .map((part) => part.trim())
      .filter((part) => part.startsWith(LEARNING_RECORD_PREFIX));
    if (!parts.length) {
      setStatus(
        "This box only accepts long FWR1. learning-record codes. A short 6–12 character classroom code goes in the Live classroom tab, not here.",
      );
      return;
    }
    const existing = new Set(entries.map((entry) => entry.code));
    const additions: CohortEntry[] = [];
    for (const code of parts) {
      const record = decodeLearningRecord(code);
      if (record && !existing.has(code)) {
        existing.add(code);
        additions.push({ code, record });
      }
    }
    if (!additions.length) {
      setStatus("Those records are already in the room.");
      return;
    }
    setRaw("");
    setMode("offline");
    store(
      [...entries, ...additions],
      `Added ${additions.length} record${additions.length === 1 ? "" : "s"} to offline records.`,
    );
  }

  function loadDemo() {
    const existing = new Set(entries.map((entry) => entry.code));
    const additions = demoEntries().filter((entry) => !existing.has(entry.code));
    if (!additions.length) {
      setMode("offline");
      setStatus("The demo cohort is already loaded.");
      return;
    }
    setMode("offline");
    store(
      [...entries, ...additions],
      "Demo cohort loaded into Offline records. These three records are synthetic.",
    );
  }

  function remove(code: string) {
    store(
      entries.filter((entry) => entry.code !== code),
      "Offline record removed.",
    );
  }

  function clearRoom() {
    if (!entries.length) return;
    if (!window.confirm("Clear every locally imported record from this browser?")) return;
    store([], "Offline records cleared. The live classroom is still loaded.");
  }

  async function cohortRequest(body: unknown): Promise<Record<string, unknown>> {
    const response = await fetch("/api/fairway/cohort", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as Record<string, unknown> & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "The live classroom request failed.");
    return data;
  }

  async function createLive() {
    setLiveBusy(true);
    setLiveStatus("");
    try {
      const data = await cohortRequest({
        action: "create",
        title: liveTitle || "Fairway classroom",
      });
      const cohort = data.cohort as { code: string; title: string };
      setLive({ code: cohort.code, title: cohort.title, records: [] });
      setLiveTitle(cohort.title);
      setMode("live");
      window.localStorage.setItem(LIVE_CODE_KEY, cohort.code);
      setLiveStatus(`Live classroom ${cohort.code} created. Share the student link.`);
    } catch (error) {
      setLiveStatus(
        error instanceof Error ? error.message : "The live classroom could not be created.",
      );
    } finally {
      setLiveBusy(false);
    }
  }

  async function loadLive(explicit?: string) {
    const code = normalizeCohortCode(explicit ?? liveCodeInput);
    if (!code) {
      setLiveStatus("Enter a 6–12 character classroom code.");
      return;
    }
    setLiveBusy(true);
    setLiveStatus("");
    try {
      const data = await cohortRequest({ action: "load", code });
      const cohort = data.cohort as { code: string; title: string };
      const incoming = (data.records as Array<{ record: LearningRecord }>).map(
        (entry) => entry.record,
      );
      setLive({ code: cohort.code, title: cohort.title, records: incoming });
      setLiveCodeInput("");
      setMode("live");
      window.localStorage.setItem(LIVE_CODE_KEY, cohort.code);
      setLiveStatus(
        incoming.length
          ? `${incoming.length} submission${incoming.length === 1 ? "" : "s"} loaded from live classroom ${cohort.code}.`
          : "",
      );
    } catch (error) {
      setLiveStatus(
        error instanceof Error ? error.message : "The live classroom could not be loaded.",
      );
    } finally {
      setLiveBusy(false);
    }
  }

  function closeLive() {
    window.localStorage.removeItem(LIVE_CODE_KEY);
    setLive(null);
    setLiveStatus("");
    setMode(entries.length ? "offline" : "live");
  }

  async function copyText(value: string, message: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        setLiveStatus(message);
      } else {
        setLiveStatus(value);
      }
    } catch {
      setLiveStatus(value);
    }
  }

  function exportCsv() {
    const header = [
      "record_at",
      "seat",
      "pilot_route",
      "final_route",
      "incoterm",
      "pay_term",
      "hub_margin",
      "transfer_case",
      "transfer_choice",
      "transfer_verdict",
      "checks_correct",
      "checks_possible",
      "checks_answered",
      "rationale_words",
    ];
    const rows = activeEntries.map(({ record }) => {
      let pilotRoute = "";
      let finalRoute = "";
      try {
        const pilotState = buildMissionState(FIRST_MISSION, record.seat, record.decisions, {
          scope: "pilot",
          volume: FIRST_MISSION.pilotMt,
        });
        const finalState = buildMissionState(FIRST_MISSION, record.seat, record.decisions);
        pilotRoute = pilotState.route;
        finalRoute = finalState.route;
      } catch {
        // A malformed record should never take the room down.
      }
      const decision = finalDecision(record);
      const checks = checksForSeat(FIRST_MISSION, record.seat);
      let correct = 0;
      let answered = 0;
      for (const check of checks) {
        const answer = record.checks[check.id];
        if (answer) {
          answered += 1;
          if (answer === check.correct) correct += 1;
        }
      }
      return [
        new Date(record.at).toISOString(),
        record.seat,
        pilotRoute,
        finalRoute,
        decision && decision.kind !== "intermediary" ? decision.incoterm : "",
        decision && decision.kind !== "intermediary" ? decision.payTerm : "",
        decision?.kind === "intermediary" ? decision.hubMargin.toFixed(4) : "",
        record.transfer?.caseId ?? "",
        record.transfer?.choice ?? "",
        record.transfer?.verdict ?? "",
        correct,
        checks.length,
        answered,
        record.decisions.reduce((sum, item) => sum + item.rationale.trim().split(/\s+/).length, 0),
      ]
        .map(csvEscape)
        .join(",");
    });
    const blob = new Blob([[header.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "fairway-cohort.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const checkPercent = summary.checkRate.possible
    ? (summary.checkRate.correct / summary.checkRate.possible) * 100
    : 0;

  return (
    <div className="sim-page cohort-page">
      <SimHeader inputs={inputs} />
      <header className="cohort-top">
        <div>
          <p className="kicker">Instructor room · cohort</p>
          <h1>
            What the chairs did.
            <em>No names. No accounts.</em>
          </h1>
          <p>
            <strong>Live classroom</strong> is the normal path: share one short code or student
            link. <strong>Offline records</strong> is the fallback for long <code>FWR1.</code>{" "}
            records. Those are two different codes.
          </p>
        </div>
        <div className="cohort-top-actions">
          <button type="button" onClick={loadDemo}>
            Load demo
          </button>
          <button type="button" onClick={exportCsv} disabled={!activeCount}>
            Export CSV
          </button>
          <button type="button" onClick={clearRoom} disabled={!entries.length}>
            Clear offline
          </button>
        </div>
      </header>

      <div className="cohort-mode" role="tablist" aria-label="Cohort mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "live"}
          className={mode === "live" ? "on" : ""}
          onClick={() => setMode("live")}
        >
          <span>Live classroom</span>
          <em>
            {live
              ? `${live.records.length} submission${live.records.length === 1 ? "" : "s"}`
              : "Set up a class"}
          </em>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "offline"}
          className={mode === "offline" ? "on" : ""}
          onClick={() => setMode("offline")}
        >
          <span>Offline records</span>
          <em>
            {entries.length} long record{entries.length === 1 ? "" : "s"}
          </em>
        </button>
      </div>

      {mode === "live" ? (
        <section className="cohort-live">
          <div>
            <p className="kicker">Live classroom</p>
            <h2>Share one link. Collect every chair.</h2>
            <p>
              The short code is the classroom join code. Share the student link with the class. Each
              student opens it, plays Mission 01, and clicks <strong>Submit to classroom</strong> at
              the end. Submissions land here across browsers. No accounts, no names.
            </p>
          </div>
          <div className="cohort-live-form">
            {live ? (
              <>
                <div className="cohort-live-code">
                  <span>Active code</span>
                  <strong>{live.code}</strong>
                  <button
                    type="button"
                    onClick={() => void copyText(live.code, "Classroom code copied.")}
                  >
                    Copy code
                  </button>
                </div>
                <p className="cohort-live-meta">{live.title}</p>
                <label className="cohort-live-link">
                  <span>Student link</span>
                  <input readOnly value={cohortStudentLink(live.code)} />
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(cohortStudentLink(live.code), "Student link copied.")
                    }
                  >
                    Copy link
                  </button>
                </label>
                <div className="cohort-live-actions">
                  <button
                    type="button"
                    onClick={() => void loadLive(live.code)}
                    disabled={liveBusy}
                  >
                    {liveBusy ? "Refreshing…" : "Refresh submissions"}
                  </button>
                  <a
                    className="cohort-test-link"
                    href={cohortStudentLink(live.code)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Test as student ↗
                  </a>
                  <button type="button" onClick={closeLive}>
                    Close live view
                  </button>
                </div>
                <ol className="cohort-live-steps">
                  <li>
                    <b>1</b>
                    <span>Send the student link above.</span>
                  </li>
                  <li>
                    <b>2</b>
                    <span>Student finishes and clicks Submit to classroom.</span>
                  </li>
                  <li>
                    <b>3</b>
                    <span>Click Refresh submissions here.</span>
                  </li>
                </ol>
                {live.records.length === 0 ? (
                  <p className="cohort-live-empty">
                    No submissions yet. This is normal before students play. The short code{" "}
                    <strong>{live.code}</strong> is not pasted into Offline records.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <div className="cohort-live-create">
                  <label>
                    <span>Classroom title</span>
                    <input
                      value={liveTitle}
                      onChange={(event) => setLiveTitle(event.target.value)}
                      maxLength={80}
                      placeholder="Fairway classroom"
                    />
                  </label>
                  <button
                    type="button"
                    className="mission-primary"
                    disabled={liveBusy}
                    onClick={() => void createLive()}
                  >
                    {liveBusy ? "Creating…" : "Start live classroom"}
                  </button>
                </div>
                <div className="cohort-live-or">or</div>
                <label>
                  <span>Have a live code?</span>
                  <input
                    value={liveCodeInput}
                    onChange={(event) => setLiveCodeInput(event.target.value.toUpperCase())}
                    maxLength={12}
                    placeholder="e.g. K7M2QP"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <button type="button" disabled={liveBusy} onClick={() => void loadLive()}>
                  Join classroom
                </button>
              </>
            )}
            {liveStatus ? (
              <p className="cohort-status" role="status">
                {liveStatus}
              </p>
            ) : null}
          </div>
        </section>
      ) : (
        <section className="cohort-import">
          <div>
            <p className="kicker">Offline records</p>
            <h2>Paste a student's long record.</h2>
            <p>
              Use this only for the long <code>FWR1.</code> code a student gets from{" "}
              <strong>Copy learning record</strong> in their debrief. Do <strong>not</strong> paste
              the short classroom code here. The record carries the decision log, diagnostic answers
              and transfer verdict; no name, email or account id.
            </p>
          </div>
          <div className="cohort-import-form">
            <label>
              <span>Learning-record codes</span>
              <textarea
                rows={4}
                value={raw}
                onChange={(event) => setRaw(event.target.value)}
                placeholder={`${LEARNING_RECORD_PREFIX}...`}
              />
            </label>
            <div>
              <button type="button" className="mission-primary" onClick={addRecords}>
                Add records
              </button>
              <button type="button" onClick={loadDemo}>
                Load demo records
              </button>
            </div>
            {status ? (
              <p className="cohort-status" role="status">
                {status}
              </p>
            ) : null}
          </div>
        </section>
      )}

      {summary.total ? (
        <>
          <div className="cohort-stats">
            <SummaryCard
              label="Runs in room"
              value={`${summary.total}`}
              note={`${summary.seats.producer} producer · ${summary.seats.buyer} buyer · ${summary.seats.intermediary} intermediary`}
            />
            <SummaryCard
              label="Transfer verdicts"
              value={`${summary.transfer.sound} sound`}
              note={`${summary.transfer.partial} partial · ${summary.transfer.unsupported} unsupported · ${summary.transfer.missing} missing`}
            />
            <SummaryCard
              label="Diagnostic rate"
              value={`${Math.round(checkPercent)}%`}
              note={`${summary.checkRate.correct} correct of ${summary.checkRate.possible} possible`}
            />
            <SummaryCard
              label="Final hub margin"
              value={
                summary.hubMargins.avg === null
                  ? "—"
                  : `${Math.round(summary.hubMargins.avg * 10000) / 100}% avg`
              }
              note={
                summary.hubMargins.count
                  ? `${Math.round((summary.hubMargins.min ?? 0) * 10000) / 100}%–${Math.round((summary.hubMargins.max ?? 0) * 10000) / 100}% · ${summary.hubMargins.count} intermediary ${summary.hubMargins.count === 1 ? "run" : "runs"}`
                  : "No intermediary run yet"
              }
            />
          </div>

          <div className="cohort-grid">
            <Distribution
              label="Seat mix"
              total={totalSeats}
              parts={[
                { label: "Producer", count: summary.seats.producer },
                { label: "Buyer", count: summary.seats.buyer },
                { label: "Intermediary", count: summary.seats.intermediary },
              ]}
            />
            <Distribution
              label="Pilot route"
              total={summary.total}
              parts={[
                { label: "Direct", count: summary.pilotRoutes.direct },
                { label: "Hub", count: summary.pilotRoutes.hub },
              ]}
            />
            <Distribution
              label="Final route"
              total={summary.total}
              parts={[
                { label: "Direct", count: summary.finalRoutes.direct },
                { label: "Hub", count: summary.finalRoutes.hub },
              ]}
            />
          </div>

          <div className="cohort-grid">
            <Distribution
              label="Final Incoterm"
              total={summary.total}
              parts={Object.entries(summary.incoterms).map(([label, count]) => ({ label, count }))}
            />
            <Distribution
              label="Final payment term"
              total={summary.total}
              parts={Object.entries(summary.payTerms).map(([label, count]) => ({ label, count }))}
            />
            <article className="cohort-dist">
              <h3>Role results · average</h3>
              {summary.roles.map((role) => (
                <div key={role.seat} className="cohort-role-row">
                  <span>{SEAT_LABEL[role.seat]}</span>
                  <b>{role.count ? eur(role.avgProfit, 0) : "—"}</b>
                  <em>
                    {role.count
                      ? `${role.finalRoutes.direct} direct · ${role.finalRoutes.hub} hub`
                      : "No run"}
                  </em>
                </div>
              ))}
              <p className="cohort-small">
                The three seats earn different things: net receipts, gross margin and hub margin.
                Compare within a seat, not across seats.
              </p>
            </article>
          </div>

          <section className="cohort-misses">
            <div>
              <p className="kicker">Teaching next</p>
              <h2>The misses to bring to class.</h2>
              <p>
                These are the checks where the room most often chose another answer or left the idea
                unanswered. A wrong diagnostic is a teaching lead, not a grade.
              </p>
            </div>
            <div className="cohort-miss-list">
              {summary.commonMisses.length ? (
                summary.commonMisses.map((miss) => (
                  <article key={miss.id}>
                    <div>
                      <span>
                        {SEAT_LABEL[miss.seat]} · {miss.wrong} wrong · {miss.unanswered} unanswered
                      </span>
                      <strong>{miss.prompt}</strong>
                    </div>
                  </article>
                ))
              ) : (
                <p className="cohort-small">No misses recorded yet.</p>
              )}
            </div>
          </section>

          <section className="cohort-records">
            <div className="cohort-records-head">
              <div>
                <p className="kicker">Records</p>
                <h2>{mode === "live" ? "Live submissions." : "Offline runs."}</h2>
              </div>
              <p>
                {activeCount} record{activeCount === 1 ? "" : "s"} in this view.
              </p>
            </div>
            <div className="cohort-record-list">
              {activeEntries.map(({ code, record, demo, live: isLive }) => {
                const decision = finalDecision(record);
                const checks = checksForSeat(FIRST_MISSION, record.seat);
                const correct = checks.filter(
                  (check) => record.checks[check.id] === check.correct,
                ).length;
                return (
                  <article key={code}>
                    <div>
                      <span>
                        {SEAT_LABEL[record.seat]} · {demo ? "demo" : "student"} ·{" "}
                        {new Date(record.at).toLocaleDateString()}
                      </span>
                      <strong>
                        {decision?.kind === "buyer"
                          ? `${decision.route === "direct" ? "Direct" : "Hub"} · ${decision.incoterm}`
                          : decision?.kind === "producer"
                            ? `${decision.incoterm} · ${decision.payTerm}`
                            : decision?.kind === "intermediary"
                              ? `${pct(decision.hubMargin, 2)} hub margin`
                              : "No decision"}
                      </strong>
                    </div>
                    <div className="cohort-record-meta">
                      <em>
                        {correct} / {checks.length} diagnostics
                      </em>
                      {record.transfer ? (
                        <em className={`is-${record.transfer.verdict}`}>
                          {VERDICT_LABEL[record.transfer.verdict]}
                        </em>
                      ) : (
                        <em>No transfer</em>
                      )}
                      {isLive || mode === "live" ? null : (
                        <button type="button" onClick={() => remove(code)}>
                          Remove
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      ) : null}

      <p className="cohort-footnote">
        No student names, emails or account ids are stored. Offline records stay in this browser.
        Live classroom submissions are stored in <code>fairway_*</code> tables using the join code
        as the capability; that code is a classroom join code, not authentication. Do not paste the
        join code into Offline records.
      </p>
    </div>
  );
}

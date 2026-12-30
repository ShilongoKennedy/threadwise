import { eur, mt } from "../format";
import type { MissionRun } from "../missions";

function signedAmount(value: number): string {
  if (value === 0) return "—";
  return `${value > 0 ? "+" : ""}${eur(value, 0)}`;
}

export function LedgerPanel({ run }: { run: MissionRun }) {
  return (
    <section className="ledger-panel" aria-label="Cash and inventory ledger">
      <div className="evidence-head">
        <p className="kicker">Event-folded ledger</p>
        <h2>Cash, lots and the facility.</h2>
        <p>
          The run folds the workbook's seat totals over the cycle. The ledger is a teaching cash
          view, not a bank statement; the totals and cash cycle are locked to the workbook.
        </p>
      </div>

      <div className="ledger-stats">
        <div>
          <span>Cash balance</span>
          <strong>{eur(run.cashBalance, 0)}</strong>
        </div>
        <div>
          <span>Facility used</span>
          <strong>{eur(run.facilityUsed, 0)}</strong>
          <em>of {eur(run.facilityLimit, 0)}</em>
        </div>
        <div>
          <span>Headroom</span>
          <strong>{eur(run.facilityHeadroom, 0)}</strong>
        </div>
        <div>
          <span>Cost to date</span>
          <strong>{eur(run.costToDate, 0)}</strong>
        </div>
        <div>
          <span>Revenue to date</span>
          <strong>{eur(run.revenueToDate, 0)}</strong>
        </div>
      </div>

      <div className="ledger-table">
        {run.ledger.map((entry) => (
          <article key={entry.id} className={`${entry.category} ${entry.upcoming ? "upcoming" : ""}`}>
            <div>
              <span>Day {Math.round(entry.day)}</span>
              <strong>{entry.label}</strong>
            </div>
            <b>{signedAmount(entry.amount)}</b>
            <em>
              {entry.upcoming
                ? "upcoming"
                : `cash ${eur(entry.balance, 0)} · facility ${eur(entry.facilityUsed, 0)}`}
            </em>
          </article>
        ))}
      </div>

      <div className="ledger-lots">
        <p className="kicker">Container lots</p>
        <div>
          {run.lots.map((lot) => (
            <article key={lot.id}>
              <span>{lot.id}</span>
              <strong>
                {mt(lot.mt)} · {Math.round(lot.fillRate * 100)}% fill
              </strong>
              <em>
                {lot.status} · {lot.location} · age {Math.round(lot.ageDays)} days ·{" "}
                {Math.round(lot.shelfDays)} shelf days left
              </em>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

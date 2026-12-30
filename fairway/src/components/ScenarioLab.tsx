import { useMemo, useState } from "react";
import { eurKg, mt, pct } from "../format";
import { SHOCK_OPTIONS, compareShock, type MissionState, type ShockId } from "../missions";

const VOLUMES = [12, 44, 60];

function ScenarioCard({
  label,
  volume,
  direct,
  hub,
  breakEven,
  directShelf,
  hubShelf,
  directDays,
  hubDays,
  cap,
  hardStop,
  tone,
}: {
  label: string;
  volume: number;
  direct: number;
  hub: number;
  breakEven: number | null;
  directShelf: number;
  hubShelf: number;
  directDays: number;
  hubDays: number;
  cap: number | null;
  hardStop: boolean;
  tone: "base" | "branch";
}) {
  return (
    <article className={`scenario-card is-${tone}`}>
      <div className="scenario-card-head">
        <span>{label}</span>
        <strong>{mt(volume)}</strong>
      </div>
      {hardStop ? (
        <p className="scenario-blocked">
          Market access is blocked. The workbook cannot price a border that is not open.
        </p>
      ) : null}
      <dl>
        <div>
          <dt>Direct landed</dt>
          <dd>{eurKg(direct)}</dd>
        </div>
        <div>
          <dt>Hub landed</dt>
          <dd>{eurKg(hub)}</dd>
        </div>
        <div>
          <dt>Break-even</dt>
          <dd>{breakEven === null ? "not found" : mt(breakEven)}</dd>
        </div>
        <div>
          <dt>Shelf at arrival</dt>
          <dd>
            {Math.round(directShelf)} / {Math.round(hubShelf)} days
          </dd>
        </div>
        <div>
          <dt>Door to door</dt>
          <dd>
            {directDays.toFixed(1)} / {hubDays.toFixed(1)} days
          </dd>
        </div>
        <div>
          <dt>Hub margin cap</dt>
          <dd>{cap === null ? "—" : pct(cap, 2)}</dd>
        </div>
      </dl>
    </article>
  );
}

export function ScenarioLab({ state }: { state: MissionState }) {
  const [shockId, setShockId] = useState<ShockId>("port-delay");
  const [volume, setVolume] = useState(state.volume);
  const labState = useMemo<MissionState>(
    () => ({ ...state, inputs: { ...state.inputs, annualMt: volume }, volume }),
    [state, volume],
  );
  const comparison = useMemo(() => compareShock(labState, shockId), [labState, shockId]);
  const branch = comparison.branch;
  const baseline = comparison.baseline;
  const hardStop = branch.hardStop;

  return (
    <section className="scenario-lab">
      <div className="scenario-head">
        <p className="kicker">Shock lab · branch from your final run</p>
        <h2>What would break this decision?</h2>
        <p>
          Re-run the locked workbook at a different volume and one explicit shock. The budget is the
          same; only the teaching assumptions move. A market-access suspension is a hard stop, not a
          number, so it is flagged rather than priced.
        </p>
      </div>

      <div className="scenario-controls">
        <fieldset className="scenario-shocks">
          <legend>Shock</legend>
          {SHOCK_OPTIONS.map((shock) => (
            <button
              key={shock.id}
              type="button"
              className={shockId === shock.id ? "on" : ""}
              onClick={() => setShockId(shock.id)}
            >
              {shock.label}
            </button>
          ))}
        </fieldset>
        <fieldset className="scenario-volumes">
          <legend>Volume</legend>
          {VOLUMES.map((candidate) => (
            <button
              key={candidate}
              type="button"
              className={volume === candidate ? "on" : ""}
              onClick={() => setVolume(candidate)}
            >
              {candidate} MT
            </button>
          ))}
        </fieldset>
      </div>

      <p className="scenario-polarity">
        {!hardStop ? (
          <>
            <strong>{comparison.branchShock.label}.</strong> {comparison.branchShock.summary} The
            workbook comparison below is direct versus hub at the same volume.
          </>
        ) : (
          <>
            <strong>{comparison.branchShock.label}.</strong> {comparison.branchShock.summary}
          </>
        )}
      </p>

      <div className="scenario-compare">
        <ScenarioCard
          label="Baseline"
          volume={baseline.volume}
          direct={baseline.directLanded}
          hub={baseline.hubLanded}
          breakEven={baseline.breakEven}
          directShelf={baseline.directShelf}
          hubShelf={baseline.hubShelf}
          directDays={baseline.directDays}
          hubDays={baseline.hubDays}
          cap={baseline.hubMarginCap}
          hardStop={baseline.hardStop}
          tone="base"
        />
        <ScenarioCard
          label={comparison.branchShock.label}
          volume={branch.volume}
          direct={branch.directLanded}
          hub={branch.hubLanded}
          breakEven={branch.breakEven}
          directShelf={branch.directShelf}
          hubShelf={branch.hubShelf}
          directDays={branch.directDays}
          hubDays={branch.hubDays}
          cap={branch.hubMarginCap}
          hardStop={branch.hardStop}
          tone="branch"
        />
      </div>

      <p className="scenario-note">
        The shock controls sit above the workbook. They do not alter the locked Day 1 model or the
        mission result. If market access is suspended, the correct operating answer is to stop and
        re-plan access, not to optimise a landed-cost line.
      </p>
    </section>
  );
}

import { useEffect, useMemo, useState } from "react";
import { MissionVoyage } from "../components/MissionVoyage";
import { SimHeader } from "../components/SimHeader";
import { SimSeatCards } from "../components/SimSeatCards";
import { laneHref } from "../laneUrl";
import type { Inputs } from "../model";
import { eurKg, mt } from "../format";
import {
  FIRST_MISSION,
  beginMissionSeat,
  buildMissionState,
  clearChallenge,
  decodeChallenge,
  missionSavedFlags,
  normalizeCohortCode,
  writeChallenge,
  writeCohortCode,
  type MissionChallenge,
  type MissionRole,
} from "../missions";

export function Landing({ inputs }: { inputs: Inputs }) {
  const [saved, setSaved] = useState<Record<MissionRole, boolean>>({
    producer: false,
    buyer: false,
    intermediary: false,
  });
  const [challenge, setChallenge] = useState<MissionChallenge | null>(null);
  const [cohortCode, setCohortCode] = useState<string | null>(null);
  const hero = useMemo(
    () =>
      buildMissionState(FIRST_MISSION, "producer", [], {
        scope: "pilot",
        volume: FIRST_MISSION.pilotMt,
      }),
    [],
  );

  useEffect(() => {
    setSaved(missionSavedFlags());
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("challenge");
    if (raw) setChallenge(decodeChallenge(raw));
    setCohortCode(normalizeCohortCode(params.get("cohort")));
  }, []);

  function start(seat: MissionRole) {
    if (challenge && seat === challenge.toSeat) writeChallenge(challenge);
    else clearChallenge();
    writeCohortCode(cohortCode);
    beginMissionSeat(seat);
    window.location.hash = "/mission";
  }

  return (
    <div className="sim-page sim-landing">
      <SimHeader inputs={inputs} />
      <section className="landing-hero" aria-label="Choose a Fairway mission seat">
        <div className="landing-orbit">
          <MissionVoyage state={hero} progress={0.06} variant="landing" />
        </div>
        <div className="landing-wash" aria-hidden="true" />
        <div className="landing-content">
          <p className="kicker">Mission 01 · {FIRST_MISSION.minutes} minutes</p>
          <h1>
            Choose the chair.
            <em>The chain will find the pressure.</em>
          </h1>
          <p className="landing-lede">
            Namibia chilled beef to Helsinki through Rotterdam. Start with 12 MT. End with the
            decision that makes 44 MT work — or fail. No points. Evidence of mastery.
          </p>
          {cohortCode ? (
            <p className="landing-cohort-note">
              This run is linked to classroom <strong>{cohortCode}</strong>. Submit it from the
              debrief when you finish.
            </p>
          ) : null}
          {challenge ? (
            <aside className="landing-challenge">
              <p className="kicker">
                Seat exchange · from the {FIRST_MISSION.seats[challenge.fromSeat].label} chair
              </p>
              <strong>Take the {FIRST_MISSION.seats[challenge.toSeat].label} chair.</strong>
              <p>
                Same locked 12 MT to 44 MT lane. You will play the counterpart, then see both runs
                side by side in the debrief. No account needed.
              </p>
              <button type="button" onClick={() => start(challenge.toSeat)}>
                Accept the exchange
              </button>
            </aside>
          ) : null}
          <SimSeatCards saved={saved} onStart={start} />
          <div className="landing-bottom">
            <p>
              The locked workbook stays intact: Direct {eurKg(hero.sim.direct.landedPerSaleableKg)},
              Rotterdam hub {eurKg(hero.sim.hub.landedPerSaleableKg)}, break-even{" "}
              {hero.sim.breakEvenMt === null ? "—" : mt(hero.sim.breakEvenMt)}.
            </p>
            <a href={laneHref("/lane", inputs)}>Read the locked lane story →</a>
          </div>
        </div>
        <aside className="landing-status">
          <p className="kicker">Live status</p>
          <strong>{FIRST_MISSION.regulatory.headline}</strong>
          <span>Fresh-meat suspension in force. This is a teaching counterfactual.</span>
        </aside>
      </section>
    </div>
  );
}

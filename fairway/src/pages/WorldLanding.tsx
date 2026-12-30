import { useEffect, useMemo, useState } from "react";
import { SimHeader } from "../components/SimHeader";
import { WorldAtlas } from "../world/WorldAtlas";
import {
  CAREER_LEVELS,
  PATH_COPY,
  SEAT_COPY,
  WORLD_COMPANIES,
  createWorld,
  lanesForSeat,
} from "../world/data";
import { clearWorld, loadWorld, saveWorld } from "../world/engine";
import type { WorldLane, WorldPath, WorldSeat, WorldState } from "../world/types";
import type { Inputs } from "../model";

const SEATS: WorldSeat[] = ["supplier", "buyer", "middleman"];
const PATHS: WorldPath[] = ["founder", "employee"];

function money(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function WorldLanding({ inputs }: { inputs: Inputs }) {
  const [save, setSave] = useState<WorldState | null>(null);
  const [seat, setSeat] = useState<WorldSeat>("supplier");
  const [path, setPath] = useState<WorldPath>("founder");
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyId, setCompanyId] = useState("windhoek-protein");
  const [error, setError] = useState("");

  useEffect(() => {
    setSave(loadWorld());
  }, []);

  const companies = useMemo(
    () => WORLD_COMPANIES.filter((company) => company.seat === seat),
    [seat],
  );
  const lanes: WorldLane[] = useMemo(() => lanesForSeat(seat), [seat]);

  useEffect(() => {
    if (!companies.some((company) => company.id === companyId)) {
      setCompanyId(companies[0]?.id ?? "");
    }
  }, [companies, companyId]);

  function start() {
    const cleanName = name.trim() || "New operator";
    if (path === "employee" && !companyId) {
      setError("Choose a company to join.");
      return;
    }
    const world = createWorld({
      seat,
      path,
      name: cleanName,
      companyId,
      companyName: companyName.trim() || `${cleanName} Trading`,
    });
    saveWorld(world);
    setError("");
    window.location.hash = "/world";
  }

  function resume() {
    if (save) window.location.hash = "/world";
  }

  function abandon() {
    if (!save) return;
    if (
      !window.confirm(
        "Abandon this world and start a new one? The save in this browser will be removed.",
      )
    ) {
      return;
    }
    clearWorld();
    setSave(null);
  }

  return (
    <div className="sim-page world-landing">
      <SimHeader inputs={inputs} />
      <section className="world-landing-hero">
        <div className="world-landing-map">
          <WorldAtlas lanes={lanes} compact />
          <div className="world-landing-wash" aria-hidden="true" />
        </div>
        <div className="world-landing-copy">
          <p className="kicker">Fairway World · persistent trade career</p>
          <h1>
            The world is open.
            <em>Nothing is scripted.</em>
          </h1>
          <p className="world-landing-lede">
            Pick a chair, pick a way in, and run your own desk. The market, the other companies and
            the consequences are live. There is no mission to finish. There is only what you build.
          </p>
          <div className="world-landing-notes">
            <span>3 seats</span>
            <span>Founder or employee</span>
            <span>AI-run world</span>
            <span>Autosaves in this browser</span>
          </div>
        </div>
        {save ? (
          <aside className="world-continue">
            <p className="kicker">World in progress</p>
            <strong>{save.player.companyName}</strong>
            <span>
              Day {save.day} · {save.player.title} · {SEAT_COPY[save.seat].label}
            </span>
            <em>
              Firm {money(save.firm.cash)} · personal {money(save.player.personalCash)}
            </em>
            <div>
              <button type="button" className="world-cta" onClick={resume}>
                Continue the world
              </button>
              <button type="button" onClick={abandon}>
                Abandon
              </button>
            </div>
          </aside>
        ) : null}
      </section>

      <main className="world-start">
        <div className="world-start-head">
          <div>
            <p className="kicker">New world</p>
            <h2>Who are you, and where do you enter?</h2>
          </div>
          <p>
            A founder starts with a thin balance sheet and full control. An employee starts with a
            salary, a mandate and a ladder: Analyst, Associate, Manager, Director. The first deal is
            small in both.
          </p>
        </div>

        <section className="world-step" aria-labelledby="world-seat-title">
          <div className="world-step-head">
            <span>01</span>
            <h3 id="world-seat-title">Choose the chair</h3>
          </div>
          <div className="world-seat-grid">
            {SEATS.map((item) => (
              <button
                key={item}
                type="button"
                className={`world-seat-card ${seat === item ? "on" : ""}`}
                aria-pressed={seat === item}
                onClick={() => setSeat(item)}
              >
                <span className="world-seat-kicker">{SEAT_COPY[item].companyLabel}</span>
                <strong>{SEAT_COPY[item].label}</strong>
                <p>{SEAT_COPY[item].brief}</p>
                <em>{SEAT_COPY[item].power}</em>
              </button>
            ))}
          </div>
        </section>

        <section className="world-step" aria-labelledby="world-path-title">
          <div className="world-step-head">
            <span>02</span>
            <h3 id="world-path-title">Choose how you enter</h3>
          </div>
          <div className="world-path-grid">
            {PATHS.map((item) => (
              <button
                key={item}
                type="button"
                className={`world-path-card ${path === item ? "on" : ""}`}
                aria-pressed={path === item}
                onClick={() => setPath(item)}
              >
                <span>{PATH_COPY[item].short}</span>
                <strong>{PATH_COPY[item].label}</strong>
                <p>{PATH_COPY[item].brief}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="world-step" aria-labelledby="world-desk-title">
          <div className="world-step-head">
            <span>03</span>
            <h3 id="world-desk-title">Your desk</h3>
          </div>
          <div className="world-desk-grid">
            <label className="world-field">
              <span>Your name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={36}
                placeholder="e.g. Naledi Amutenya"
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            {path === "employee" ? (
              <div className="world-field world-company-field">
                <span>Join a company</span>
                <div className="world-company-list">
                  {companies.map((company) => (
                    <button
                      key={company.id}
                      type="button"
                      className={companyId === company.id ? "on" : ""}
                      aria-pressed={companyId === company.id}
                      onClick={() => setCompanyId(company.id)}
                    >
                      <strong>{company.name}</strong>
                      <span>{company.city}</span>
                      <em>{company.note}</em>
                    </button>
                  ))}
                </div>
                <p className="world-field-note">
                  Starts as Analyst · {money(CAREER_LEVELS[0].salaryWeekly)}/week ·{" "}
                  {money(CAREER_LEVELS[0].authority)} deal authority.
                </p>
              </div>
            ) : (
              <label className="world-field">
                <span>Your firm</span>
                <input
                  value={companyName}
                  onChange={(event) => setCompanyName(event.target.value)}
                  maxLength={48}
                  placeholder={`${name.trim() || "Your"} Trading`}
                  autoComplete="off"
                  spellCheck={false}
                />
                <p className="world-field-note">
                  Starts with a small balance sheet and no salary. You can lose your own money.
                </p>
              </label>
            )}
          </div>
        </section>

        <div className="world-start-actions">
          <button type="button" className="world-cta" onClick={start}>
            Enter the world
          </button>
          <a href="#/case">Play the guided Namibia–Finland case</a>
          {error ? (
            <p className="world-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}

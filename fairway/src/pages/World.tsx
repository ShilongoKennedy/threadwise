import { useEffect, useMemo, useState } from "react";
import { SimHeader } from "../components/SimHeader";
import { WorldAtlas } from "../world/WorldAtlas";
import {
  acceptOpportunity,
  applyWorldTurn,
  declineOpportunity,
  loadWorld,
  requestWorldTurn,
  saveWorld,
} from "../world/engine";
import { CAREER_LEVELS, SEAT_COPY } from "../world/data";
import type { WorldContract, WorldOpportunity, WorldState } from "../world/types";
import type { WorldRequest } from "../world/contract";
import type { Inputs } from "../model";

function money(value: number, decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(value);
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function nextLevel(state: WorldState) {
  return CAREER_LEVELS.find((level) => level.level > state.player.level);
}

function QuickAction({
  label,
  hint,
  onClick,
  disabled,
}: {
  label: string;
  hint: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="world-quick" onClick={onClick} disabled={disabled}>
      <strong>{label}</strong>
      <span>{hint}</span>
    </button>
  );
}

function OfferCard({
  offer,
  state,
  onAccept,
  onPass,
  busy,
}: {
  offer: WorldOpportunity;
  state: WorldState;
  onAccept: (id: string) => void;
  onPass: (id: string) => void;
  busy: boolean;
}) {
  const exposure = offer.buyPrice * offer.volumeMt * 1000;
  const proceeds = offer.sellPrice * offer.volumeMt * 1000;
  const gross = proceeds - exposure;
  const affordable = exposure <= state.player.authority && exposure <= state.firm.cash;
  return (
    <article className="world-offer-card">
      <div className="world-offer-head">
        <div>
          <span>{offer.counterparty}</span>
          <strong>{offer.title}</strong>
        </div>
        <em className={`world-risk is-${offer.risk}`}>{offer.risk}</em>
      </div>
      <dl className="world-offer-math">
        <div>
          <dt>Buy</dt>
          <dd>{money(offer.buyPrice, 2)}/kg</dd>
        </div>
        <div>
          <dt>Sell</dt>
          <dd>{money(offer.sellPrice, 2)}/kg</dd>
        </div>
        <div>
          <dt>Gross</dt>
          <dd className={gross >= 0 ? "is-up" : "is-down"}>{money(gross)}</dd>
        </div>
        <div>
          <dt>Cash need</dt>
          <dd className={affordable ? "" : "is-down"}>{money(exposure)}</dd>
        </div>
        <div>
          <dt>Terms</dt>
          <dd>{offer.settleDays} days</dd>
        </div>
      </dl>
      <p>{offer.note}</p>
      <div className="world-offer-foot">
        <span>
          {offer.volumeMt} MT · {pct((offer.sellPrice - offer.buyPrice) / offer.buyPrice)} spread
        </span>
        <div>
          <button type="button" onClick={() => onPass(offer.id)} disabled={busy}>
            Pass
          </button>
          <button
            type="button"
            className="world-cta"
            onClick={() => onAccept(offer.id)}
            disabled={busy || !affordable}
            title={
              affordable
                ? "Commit the trade"
                : "This needs more authority or cash than the desk can commit."
            }
          >
            Accept
          </button>
        </div>
      </div>
    </article>
  );
}

function ContractCard({ contract, state }: { contract: WorldContract; state: WorldState }) {
  const days = Math.max(0, contract.settleDay - state.day);
  return (
    <article className="world-contract-card">
      <div>
        <span>{contract.counterparty}</span>
        <strong>{contract.title}</strong>
      </div>
      <dl>
        <div>
          <dt>Settles</dt>
          <dd>{days === 0 ? "today" : `in ${days} days`}</dd>
        </div>
        <div>
          <dt>Receives</dt>
          <dd>{money(contract.cashIn)}</dd>
        </div>
        <div>
          <dt>Gross</dt>
          <dd>{money(contract.cashIn - contract.cashOut)}</dd>
        </div>
      </dl>
    </article>
  );
}

export function World({ inputs }: { inputs: Inputs }) {
  const [state, setState] = useState<WorldState | null>(null);
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(true);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const [action, setAction] = useState("");
  const [selectedLane, setSelectedLane] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadWorld();
    setState(loaded);
  }, []);

  const selected = useMemo(
    () => state?.lanes.find((lane) => lane.id === selectedLane) ?? null,
    [state, selectedLane],
  );

  function commit(next: WorldState) {
    setState(next);
    saveWorld(next);
  }

  async function act(mode: WorldRequest["mode"], prompt = "") {
    if (!state || busy) return;
    setBusy(true);
    setError("");
    setFlash("");
    const result = await requestWorldTurn(state, mode, prompt);
    const turn =
      mode === "advance"
        ? {
            ...result.turn,
            effects: { ...result.turn.effects, days: Math.max(1, result.turn.effects.days) },
          }
        : result.turn;
    const next = applyWorldTurn(
      state,
      turn,
      mode === "scan" ? "scan" : mode === "action" ? "action" : "pulse",
    );
    commit(next);
    setLive(result.live);
    setError(result.error ?? "");
    setAction("");
    setBusy(false);
  }

  function accept(opportunityId: string) {
    if (!state || busy) return;
    const result = acceptOpportunity(state, opportunityId);
    setFlash(result.message);
    if (result.ok) commit(result.state);
    setError(result.ok ? "" : result.message);
  }

  function pass(opportunityId: string) {
    if (!state || busy) return;
    setFlash("Offer passed.");
    commit(declineOpportunity(state, opportunityId));
  }

  function leave() {
    window.location.hash = "/";
  }

  if (!state) {
    return (
      <div className="sim-page world-page">
        <SimHeader inputs={inputs} />
        <section className="world-missing">
          <p className="kicker">No desk found</p>
          <h1>Start a world first.</h1>
          <p>The world is a persistent desk in this browser. Choose a chair and a way in.</p>
          <a className="world-cta" href="#/">
            Choose a seat
          </a>
        </section>
      </div>
    );
  }

  const level = CAREER_LEVELS.find((item) => item.level === state.player.level) ?? CAREER_LEVELS[0];
  const next = nextLevel(state);
  const trustPct = next
    ? Math.max(
        0,
        Math.min(
          100,
          ((state.player.trust - level.trustAt) / (next.trustAt - level.trustAt)) * 100,
        ),
      )
    : 100;
  const lane = selected;
  const openExposure = state.contracts.reduce((sum, contract) => sum + contract.cashOut, 0);

  return (
    <div className="sim-page world-page">
      <SimHeader inputs={inputs} />
      <header className="world-hud">
        <div className="world-hud-id">
          <p className="kicker">Fairway World · day {state.day}</p>
          <strong>{state.player.companyName}</strong>
          <span>
            {SEAT_COPY[state.seat].label} · {state.path === "founder" ? "Founder" : "Employee"} ·{" "}
            {state.player.name}
          </span>
        </div>
        <div className="world-hud-metrics">
          <div>
            <span>Firm cash</span>
            <strong>{money(state.firm.cash)}</strong>
          </div>
          <div>
            <span>Personal</span>
            <strong>{money(state.player.personalCash)}</strong>
          </div>
          <div>
            <span>Authority</span>
            <strong>{money(state.player.authority)}</strong>
          </div>
          <div>
            <span>Reputation</span>
            <strong>{state.player.reputation}</strong>
          </div>
          <div>
            <span>Trust</span>
            <strong>{state.path === "employee" ? state.player.trust : "—"}</strong>
          </div>
          <div>
            <span>Salary</span>
            <strong>
              {state.path === "employee" ? `${money(state.player.salaryWeekly)}/wk` : "—"}
            </strong>
          </div>
        </div>
        <div className="world-hud-actions">
          <span className={`world-live ${live ? "on" : "off"}`}>
            <i /> {live ? "live world" : "offline turn"}
          </span>
          <button type="button" onClick={leave}>
            Leave world
          </button>
        </div>
      </header>

      <main className="world-grid">
        <aside className="world-col world-col-left">
          <section className="world-card world-you">
            <p className="kicker">Your desk</p>
            <h2>{state.player.name}</h2>
            <p className="world-role">
              {state.player.title} · {SEAT_COPY[state.seat].label}
            </p>
            <p className="world-firm-name">{state.player.companyName}</p>
            {state.path === "employee" ? (
              <div className="world-trust">
                <div>
                  <span>Trust to {next?.title ?? "the top"}</span>
                  <b>
                    {state.player.trust} / {next?.trustAt ?? 100}
                  </b>
                </div>
                <i>
                  <em style={{ width: `${trustPct}%` }} />
                </i>
                <p>
                  {next
                    ? `Settle contracts and work the desk. At ${next.trustAt} trust you move up to ${next.title}.`
                    : "You are at the top of the desk. The title is Director; the mandate is yours."}
                </p>
              </div>
            ) : (
              <div className="world-founder-note">
                <p>You own this. Every euro of the firm's cash is your risk and your upside.</p>
              </div>
            )}
            <dl className="world-you-figures">
              <div>
                <dt>Firm cash</dt>
                <dd>{money(state.firm.cash)}</dd>
              </div>
              <div>
                <dt>Personal</dt>
                <dd>{money(state.player.personalCash)}</dd>
              </div>
              <div>
                <dt>Authority</dt>
                <dd>{money(state.player.authority)}</dd>
              </div>
              <div>
                <dt>Open exposure</dt>
                <dd>{money(openExposure)}</dd>
              </div>
            </dl>
          </section>

          <section className="world-card world-career">
            <p className="kicker">Career</p>
            <h2>{state.path === "employee" ? "The ladder." : "Your own firm."}</h2>
            {state.path === "employee" ? (
              <ol className="world-ladder">
                {CAREER_LEVELS.map((item) => (
                  <li
                    key={item.level}
                    className={
                      item.level === state.player.level
                        ? "on"
                        : item.level < state.player.level
                          ? "done"
                          : ""
                    }
                  >
                    <span>{item.title}</span>
                    <em>{money(item.salaryWeekly)}/wk</em>
                    <b>{money(item.authority)} authority</b>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="world-small">
                No ladder. Build the book, keep the cash, choose who you become. A founder can still
                hire, raise or walk away later.
              </p>
            )}
          </section>

          <section className="world-card world-log">
            <p className="kicker">Desk log</p>
            <div className="world-log-list">
              {state.log
                .slice(-8)
                .reverse()
                .map((item) => (
                  <article key={item.id} className={`is-${item.kind}`}>
                    <span>Day {item.day}</span>
                    <p>{item.text}</p>
                  </article>
                ))}
            </div>
          </section>
        </aside>

        <section className="world-col world-col-center">
          <section className="world-map-panel">
            <div className="world-map-head">
              <div>
                <p className="kicker">Live market map</p>
                <h2>The world does not wait.</h2>
              </div>
              <div className="world-lane-tabs">
                {state.lanes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={selectedLane === item.id ? "on" : ""}
                    onClick={() => setSelectedLane(selectedLane === item.id ? null : item.id)}
                  >
                    {item.commodity}
                  </button>
                ))}
              </div>
            </div>
            <WorldAtlas
              lanes={state.lanes}
              opportunities={state.opportunities}
              selectedLane={selectedLane}
              onLane={(id) => setSelectedLane(id)}
            />
            <div className="world-market-strip">
              {state.lanes.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={selectedLane === item.id ? "on" : ""}
                  onClick={() => setSelectedLane(item.id)}
                >
                  <span>{item.commodity}</span>
                  <strong>
                    {money(item.buy, 2)} → {money(item.sell, 2)}
                  </strong>
                  <em>
                    {item.originLabel} → {item.destinationLabel}
                  </em>
                </button>
              ))}
            </div>
            {lane ? (
              <div className="world-lane-detail">
                <p>{lane.note}</p>
                <span>
                  Current spread {money(lane.sell - lane.buy, 2)}/kg · buy {money(lane.buy, 2)} ·
                  sell {money(lane.sell, 2)}
                </span>
              </div>
            ) : null}
          </section>

          <section className="world-director">
            <div className="world-director-head">
              <div>
                <p className="kicker">The Director</p>
                <h2>{busy ? "The world is moving." : "The desk gets an answer."}</h2>
              </div>
              {state.lastTurn ? (
                <span>
                  {state.player.companyName} · day {state.day}
                </span>
              ) : null}
            </div>
            <p className="world-director-copy">
              {busy
                ? "The market is re-reading the board. Offers, people and prices are shifting."
                : state.lastTurn}
            </p>
            {error ? (
              <p className="world-status is-error" role="status">
                {error}
              </p>
            ) : null}
            {flash ? (
              <p className="world-status" role="status">
                {flash}
              </p>
            ) : null}
            <div className="world-quick-grid">
              <QuickAction
                label="Advance a day"
                hint="The world moves. Contracts settle on the way."
                onClick={() =>
                  void act(
                    "advance",
                    "Advance one day. Let the market, the contracts and the people move.",
                  )
                }
                disabled={busy}
              />
              <QuickAction
                label="Scan the lanes"
                hint="Ask the market for new offers."
                onClick={() =>
                  void act("scan", "Scan all lanes for live offers and read the room.")
                }
                disabled={busy}
              />
              {state.path === "employee" ? (
                <QuickAction
                  label="Work a shift"
                  hint="Build trust inside the company."
                  onClick={() =>
                    void act(
                      "work",
                      "Work a shift inside the company. What needs doing, and what does it earn?",
                    )
                  }
                  disabled={busy}
                />
              ) : null}
              <QuickAction
                label="Work the room"
                hint="Calls, follow-ups, reputation."
                onClick={() =>
                  void act("network", "Work the room: call counterparties, follow up, be useful.")
                }
                disabled={busy}
              />
            </div>
            <form
              className="world-action-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!action.trim() || busy) return;
                void act("action", action);
              }}
            >
              <label>
                <span>What do you do?</span>
                <textarea
                  rows={3}
                  value={action}
                  onChange={(event) => setAction(event.target.value)}
                  maxLength={1200}
                  placeholder="I call Helsinki Retail and offer 2 MT at €16.80/kg, CIF Helsinki, 30 days. Or: I want to spend a day with the port agent."
                />
              </label>
              <button type="submit" className="world-cta" disabled={busy || !action.trim()}>
                {busy ? "Acting…" : "Act"}
              </button>
            </form>
          </section>
        </section>

        <aside className="world-col world-col-right">
          <section className="world-card world-offers">
            <div className="world-card-head">
              <div>
                <p className="kicker">Open opportunities</p>
                <h2>{state.opportunities.length ? "Offers on the desk." : "No live offers."}</h2>
              </div>
              <span>{state.opportunities.length}</span>
            </div>
            <div className="world-offer-list">
              {state.opportunities.length ? (
                state.opportunities.map((offer) => (
                  <OfferCard
                    key={offer.id}
                    offer={offer}
                    state={state}
                    onAccept={accept}
                    onPass={pass}
                    busy={busy}
                  />
                ))
              ) : (
                <p className="world-small">
                  Advance the world or scan the lanes. The Director will bring the next opening.
                </p>
              )}
            </div>
          </section>

          <section className="world-card world-contracts">
            <div className="world-card-head">
              <div>
                <p className="kicker">In flight</p>
                <h2>{state.contracts.length ? "Cash is working." : "Nothing in flight."}</h2>
              </div>
              <span>{state.contracts.length}</span>
            </div>
            {state.contracts.length ? (
              <div className="world-contract-list">
                {state.contracts.map((contract) => (
                  <ContractCard key={contract.id} contract={contract} state={state} />
                ))}
              </div>
            ) : (
              <p className="world-small">
                Accept an offer to put cash to work. It settles after the terms run.
              </p>
            )}
          </section>

          <section className="world-card world-news">
            <div className="world-card-head">
              <div>
                <p className="kicker">World feed</p>
                <h2>What the market is saying.</h2>
              </div>
            </div>
            <div className="world-news-list">
              {state.news.slice(0, 8).map((item) => (
                <article key={item.id} className={`is-${item.tone}`}>
                  <span>Day {item.day}</span>
                  <strong>{item.headline}</strong>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
          </section>
        </aside>
      </main>
    </div>
  );
}

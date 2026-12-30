import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Intro } from "./components/Intro";
import { LiveFigure } from "./components/LiveFigure";
import { PAGES, PAGE_TITLE, SCENARIOS, type PageId } from "./content";
import { eur } from "./format";
import {
  BASELINE,
  isWorkbookLane,
  prepareLane,
  simulate,
  type Inputs,
  type RouteId,
  type Seat,
  type Simulation,
} from "./model";
import { hashPath, inputsFromHash, laneHref, serializeLane } from "./laneUrl";
import { haulAllowed, resolveHub } from "./lanes";
import { modeFor, productById } from "./products";
import { Home } from "./pages/Home";

const Cursor = lazy(() => import("./components/Cursor").then((mod) => ({ default: mod.Cursor })));
const Cohort = lazy(() => import("./pages/Cohort").then((mod) => ({ default: mod.Cohort })));
const Landing = lazy(() => import("./pages/Landing").then((mod) => ({ default: mod.Landing })));
const Mission = lazy(() => import("./pages/Mission").then((mod) => ({ default: mod.Mission })));
const World = lazy(() => import("./pages/World").then((mod) => ({ default: mod.World })));
const WorldLanding = lazy(() =>
  import("./pages/WorldLanding").then((mod) => ({ default: mod.WorldLanding })),
);
const Rooms = lazy(() => import("./pages/Rooms").then((mod) => ({ default: mod.Rooms })));

function pageFromHash(): PageId {
  const path = hashPath();
  return PAGES.find((page) => page.path === path)?.id ?? "home";
}

export default function App() {
  const [inputs, setInputs] = useState<Inputs>(() => {
    const next = inputsFromHash();
    return haulAllowed(next.origin, next.haul, next.destination)
      ? next
      : { ...next, haul: "ocean" };
  });
  const [route, setRoute] = useState<RouteId>("direct");
  const [seat, setSeat] = useState<Seat>("buyer");
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [page, setPage] = useState<PageId>(pageFromHash);
  const [planning, setPlanning] = useState<Simulation | null>(null);
  const [cursorOn, setCursorOn] = useState(false);
  const lane = useMemo(() => prepareLane(inputs), [inputs]);
  const workbook = isWorkbookLane(lane);
  const baseSim = useMemo(() => simulate(BASELINE), []);
  const sim =
    page === "mission" ||
    page === "home" ||
    page === "cohort" ||
    page === "case" ||
    page === "world"
      ? baseSim
      : !workbook && planning
        ? planning
        : simulate(workbook ? lane : BASELINE);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const wide = window.matchMedia("(min-width: 981px)");
    const sync = () => setCursorOn(fine.matches && wide.matches);
    sync();
    fine.addEventListener("change", sync);
    wide.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      wide.removeEventListener("change", sync);
    };
  }, []);
  useEffect(() => {
    if (workbook) return;
    let live = true;
    Promise.all([
      import("./atlasBrowser").then((mod) => mod.loadAtlas()),
      import("./modelPlanning"),
    ]).then(([, mod]) => {
      if (live) setPlanning(mod.simulatePlanning(lane));
    });
    return () => {
      live = false;
    };
  }, [workbook, lane]);

  useEffect(() => {
    const sync = () => {
      const apply = () => {
        setPage(pageFromHash());
        setInputs((prev) => inputsFromHash(prev));
        window.scrollTo({ top: 0 });
      };
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const doc = document as Document & { startViewTransition?: (update: () => void) => void };
      if (!reduce && doc.startViewTransition) doc.startViewTransition(() => flushSync(apply));
      else apply();
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    document.title = PAGE_TITLE[page];
  }, [page]);

  useEffect(() => {
    const path = PAGES.find((item) => item.id === page)?.path ?? "/";
    const next = `#${path}?${serializeLane(inputs)}`;
    if (window.location.hash !== next) {
      window.history.replaceState(null, "", next);
    }
  }, [inputs, page]);

  function patch(next: Partial<Inputs>) {
    setInputs((prev) => {
      const merged = { ...prev, ...next };
      const product = productById(merged.product);
      return {
        ...merged,
        mode: modeFor(product, merged.mode),
        haul: haulAllowed(merged.origin, merged.haul, merged.destination) ? merged.haul : "ocean",
        hub: resolveHub(merged.hub, merged.destination),
      };
    });
    setScenarioId(null);
  }

  function applyScenario(id: string) {
    const found = SCENARIOS.find((s) => s.id === id);
    if (!found) return;
    setInputs({
      ...found.inputs,
      origin: inputs.origin,
      destination: inputs.destination,
      product: inputs.product,
      mode: modeFor(productById(inputs.product), found.inputs.mode),
      haul: inputs.haul,
      hub: inputs.hub,
      dutyBasis: inputs.dutyBasis,
      container: inputs.container,
      insurance: inputs.insurance,
      lastMile: inputs.lastMile,
      congestion: inputs.congestion,
    });
    setScenarioId(id);
    setSeat("buyer");
  }

  const simulator =
    page === "home" ||
    page === "mission" ||
    page === "cohort" ||
    page === "world" ||
    page === "case";

  return (
    <div className={`shell ${simulator ? "shell-sim" : ""}`}>
      <Intro />
      {cursorOn ? (
        <Suspense fallback={null}>
          <Cursor />
        </Suspense>
      ) : null}
      <a className="skip" href="#main">
        {simulator ? "Skip to the simulator" : "Skip to the lane"}
      </a>
      {!simulator && (
        <header className="mast">
          <a className="brand" href={laneHref("/", inputs)}>
            <p>{sim.laneTitle}</p>
            <strong>Fairway</strong>
          </a>
          <nav aria-label="Site pages">
            {PAGES.filter((item) => item.id !== "home").map((item) => (
              <a
                key={item.id}
                href={laneHref(item.path, inputs)}
                className={page === item.id ? "on" : ""}
                aria-current={page === item.id ? "page" : undefined}
              >
                <em>{item.index}</em>
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mast-live">
            <span>Direct</span>
            <b>
              <LiveFigure value={sim.direct.landedPerSaleableKg} format={(n) => eur(n, 2)} />
            </b>
            <span>Hub</span>
            <b>
              <LiveFigure value={sim.hub.landedPerSaleableKg} format={(n) => eur(n, 2)} />
            </b>
          </div>
        </header>
      )}

      {!simulator && (
        <p className="ticker">
          A teaching desk, not a live customs quote. Namibia chilled beef to Helsinki by sea, via
          Rotterdam, stays locked to the Day 1 workbook.
        </p>
      )}

      <main id="main" key={page} className="room-stage">
        {page === "home" && (
          <Suspense fallback={<p className="boot-error">Opening the world.</p>}>
            <WorldLanding inputs={inputs} />
          </Suspense>
        )}
        {page === "case" && (
          <Suspense fallback={<p className="boot-error">Opening the guided case.</p>}>
            <Landing inputs={inputs} />
          </Suspense>
        )}
        {page === "world" && (
          <Suspense fallback={<p className="boot-error">Opening your desk.</p>}>
            <World inputs={inputs} />
          </Suspense>
        )}
        {page === "lane" && (
          <Home sim={sim} route={route} onRoute={setRoute} inputs={inputs} onChange={patch} />
        )}
        {page === "mission" && (
          <Suspense fallback={<p className="boot-error">Opening the mission.</p>}>
            <Mission inputs={inputs} />
          </Suspense>
        )}
        {page === "cohort" && (
          <Suspense fallback={<p className="boot-error">Opening the cohort room.</p>}>
            <Cohort inputs={inputs} />
          </Suspense>
        )}
        {page !== "home" &&
          page !== "case" &&
          page !== "world" &&
          page !== "mission" &&
          page !== "lane" &&
          page !== "cohort" && (
            <Suspense fallback={<p className="boot-error">Opening the next room.</p>}>
              <Rooms
                page={page}
                inputs={inputs}
                sim={sim}
                route={route}
                seat={seat}
                scenarioId={scenarioId}
                onRoute={setRoute}
                onSeat={setSeat}
                onPatch={patch}
                onReset={() => {
                  setInputs(BASELINE);
                  setScenarioId(null);
                  setRoute("direct");
                }}
                onScenario={applyScenario}
              />
            </Suspense>
          )}
      </main>

      {!simulator && (
        <footer className="foot">
          <div className="foot-mark">
            <p className="kicker">End of the lane</p>
            <strong>Fairway</strong>
            <p>Landed cost, lane by lane. Direct import, or buy through a hub.</p>
            <svg className="foot-lane" viewBox="0 0 280 36" aria-hidden="true">
              <path d="M4 26 C 48 24, 86 16, 128 14 C 176 12, 214 8, 276 6" />
              <circle cx="4" cy="26" r="2.4" />
              <circle cx="128" cy="14" r="2.4" />
              <circle cx="276" cy="6" r="2.4" />
            </svg>
          </div>
          <dl className="foot-credits">
            <div>
              <dt>Chart</dt>
              <dd>
                Natural Earth, 1:50 million. Sea lanes stay on water, including canals, straits, and
                river ports.
              </dd>
            </div>
            <div>
              <dt>Type</dt>
              <dd>
                Instrument Serif for the voice. IBM Plex Sans and IBM Plex Mono for the figures.
              </dd>
            </div>
            <div>
              <dt>Lock</dt>
              <dd>
                Namibia chilled beef to Helsinki by sea via Rotterdam stays at Direct €16.01/kg,
                Rotterdam hub €17.39/kg, break-even 12.1 MT.
              </dd>
            </div>
            <div>
              <dt>Desk</dt>
              <dd>
                LUT University, Master’s in Supply Management, Day 1 teaching case. A teaching desk,
                not a customs quote.
              </dd>
            </div>
          </dl>
        </footer>
      )}
    </div>
  );
}

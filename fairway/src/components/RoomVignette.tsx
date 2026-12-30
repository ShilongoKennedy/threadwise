import { useEffect, useRef, useState } from "react";
import { requestChart } from "../chartClient";
import type { PageId } from "../content";
import { destinationById, originById } from "../lanes";
import { incotermLabel, type RouteId, type Simulation } from "../model";

const CAPTION: Record<Exclude<PageId, "home">, string> = {
  economics: "The landed cost is counted along this lane.",
  incoterms: "Risk changes hands at a named place on this lane.",
  desk: "Buyer, exporter, and hub read the same lane from three seats.",
  lab: "A shock changes the kilos and the cash. The lane stays.",
  method: "This is the locked workbook lane. Other lanes are planning cases.",
  world: "The live world map and open desk sit in Fairway World.",
  case: "The guided Namibia–Finland case is kept as the reference layer.",
  mission: "The first mission loads here after the UI mount.",
  lane: "The locked lane story is kept as the reference layer.",
  cohort: "The cohort room reads anonymous learning-record codes.",
};

function topicLine(page: Exclude<PageId, "home">, sim: Simulation, route: RouteId) {
  const origin = originById(sim.inputs.origin);
  const dest = destinationById(sim.inputs.destination);
  if (page === "economics") {
    const landed =
      route === "direct" ? sim.direct.landedPerSaleableKg : sim.hub.landedPerSaleableKg;
    return `${route === "direct" ? "Direct" : `${sim.hubName} hub`} · €${landed.toFixed(2)}/kg`;
  }
  if (page === "incoterms") return incotermLabel(sim.inputs.incoterm, sim.inputs);
  if (page === "desk") return `${dest.city} buyer · ${origin.plant.name} · ${sim.hubName}`;
  if (page === "lab")
    return `${sim.inputs.annualMt} t · ${sim.cheaper === "direct" ? "Direct cheaper" : "Hub cheaper"}`;
  if (page === "world") return "Fairway World · live desk";
  if (page === "case") return "Guided case · locked workbook";
  if (page === "mission") return "First mission · 12 MT → 44 MT";
  if (page === "lane") return "Locked lane · editorial reference";
  if (page === "cohort") return "Cohort room · learning records";
  return sim.workbook ? "Day 1 workbook lock" : "Planning case";
}

export function RoomVignette({
  page,
  sim,
  route,
}: {
  page: Exclude<PageId, "home">;
  sim: Simulation;
  route: RouteId;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    requestChart({
      inputs: sim.inputs,
      route,
      width: 1200,
      height: 780,
      paintLanes: true,
      pad: 1.12,
    }).then((chart) => {
      const node = canvas.current;
      if (!live || !node || !chart.bitmap) return;
      node.width = chart.width;
      node.height = chart.height;
      const ctx = node.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(chart.bitmap, 0, 0);
      chart.bitmap.close();
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, [page, route, sim]);

  return (
    <figure className={`room-vignette room-vignette-${page} ${ready ? "is-ready" : ""}`}>
      <canvas ref={canvas} aria-label={`Lane vignette for ${sim.laneTitle}`} />
      <figcaption>
        <strong>{topicLine(page, sim, route)}</strong>
        <span>{CAPTION[page]}</span>
      </figcaption>
    </figure>
  );
}

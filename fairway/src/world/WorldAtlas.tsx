import { useEffect, useMemo, useState } from "react";
import { loadAtlas } from "../atlasBrowser";
import { fitChart, countryDrawings, graticule, type DrawnCountry } from "../geo";
import type { WorldLane, WorldOpportunity } from "./types";

const WIDTH = 1200;
const HEIGHT = 620;

interface Props {
  lanes: WorldLane[];
  opportunities?: WorldOpportunity[];
  selectedLane?: string | null;
  onLane?: (id: string) => void;
  compact?: boolean;
  theme?: "light" | "dark";
}

function lanePath(
  lane: WorldLane,
  project: (lon: number, lat: number) => { x: number; y: number },
): string {
  const points = lane.route.map((point) => project(point.lon, point.lat));
  if (points.length < 2) return "";
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const point = points[index];
    const mx = (previous.x + point.x) / 2;
    const my = (previous.y + point.y) / 2;
    const bend = index % 2 === 0 ? -18 : 18;
    d += ` Q${mx.toFixed(1)} ${(my + bend).toFixed(1)} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  }
  return d;
}

export function WorldAtlas({
  lanes,
  opportunities = [],
  selectedLane,
  onLane,
  compact = false,
  theme = "light",
}: Props) {
  const [drawn, setDrawn] = useState<{
    lands: DrawnCountry[];
    grid: string[];
    project: (lon: number, lat: number) => { x: number; y: number };
  } | null>(null);

  useEffect(() => {
    let live = true;
    loadAtlas()
      .then(() => {
        if (!live) return;
        const fitted = fitChart(
          [
            { lon: -170, lat: -58 },
            { lon: 172, lat: 74 },
          ],
          WIDTH,
          HEIGHT,
          0.16,
        );
        setDrawn({
          lands: countryDrawings(
            fitted.project,
            fitted.west,
            fitted.east,
            fitted.south,
            fitted.north,
          ),
          grid: graticule(fitted.project, fitted.west, fitted.east, fitted.south, fitted.north),
          project: fitted.project,
        });
      })
      .catch(() => {
        if (live) setDrawn(null);
      });
    return () => {
      live = false;
    };
  }, []);

  const nodes = useMemo(() => {
    const seen = new Map<
      string,
      { point: (typeof lanes)[number]["route"][number]; label: boolean }
    >();
    for (const lane of lanes) {
      lane.route.forEach((point, index) => {
        const key = `${point.lon.toFixed(2)}:${point.lat.toFixed(2)}`;
        const endpoint = index === 0 || index === lane.route.length - 1;
        const existing = seen.get(key);
        if (existing) existing.label = existing.label || endpoint;
        else seen.set(key, { point, label: endpoint });
      });
    }
    return [...seen.values()];
  }, [lanes]);

  return (
    <div className={`world-atlas is-${theme} ${compact ? "is-compact" : ""}`}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="World map with trade lanes"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id="world-sea" cx="50%" cy="46%" r="72%">
            <stop offset="0%" stopColor="#0c1b23" />
            <stop offset="70%" stopColor="#071117" />
            <stop offset="100%" stopColor="#050b10" />
          </radialGradient>
          <filter id="world-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <rect width={WIDTH} height={HEIGHT} className="world-sea-bg" fill="url(#world-sea)" />
        {drawn?.grid.map((d, index) => (
          <path
            key={`grid-${index}`}
            d={d}
            fill="none"
            stroke="rgba(245,242,235,0.055)"
            strokeWidth={0.7}
          />
        ))}
        {drawn?.lands.map((land) => (
          <path
            key={land.name}
            d={land.d}
            className="world-land"
            fill="#13232c"
            stroke="rgba(245,242,235,0.18)"
            strokeWidth={0.55}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {drawn
          ? lanes.map((lane) => {
              const selected = selectedLane === lane.id;
              const path = lanePath(lane, drawn.project);
              const destination = lane.route[lane.route.length - 1];
              const target = drawn.project(destination.lon, destination.lat);
              return (
                <g
                  key={lane.id}
                  className={`world-lane ${selected ? "is-selected" : ""}`}
                  onClick={() => onLane?.(lane.id)}
                  role={onLane ? "button" : undefined}
                  tabIndex={onLane ? 0 : undefined}
                >
                  <path d={path} className="world-lane-halo" />
                  <path d={path} className="world-lane-line" />
                  <circle
                    cx={target.x}
                    cy={target.y}
                    r={selected ? 5.5 : 3.8}
                    className="world-lane-end"
                  />
                </g>
              );
            })
          : null}
        {drawn
          ? nodes.map(({ point, label }) => {
              const projected = drawn.project(point.lon, point.lat);
              return (
                <g key={`${point.name}-${point.lon}`}>
                  <circle cx={projected.x} cy={projected.y} r={2.1} className="world-port" />
                  {label ? (
                    <text x={projected.x + 7} y={projected.y - 5} className="world-port-label">
                      {point.name}
                    </text>
                  ) : null}
                </g>
              );
            })
          : null}
        {drawn
          ? opportunities.slice(0, 6).map((offer) => {
              const lane = lanes.find((item) => item.id === offer.laneId);
              if (!lane) return null;
              const destination = lane.route[lane.route.length - 1];
              const projected = drawn.project(destination.lon, destination.lat);
              return (
                <g key={offer.id} filter="url(#world-glow)" className="world-offer">
                  <circle cx={projected.x} cy={projected.y} r={10} className="world-offer-ring" />
                  <circle cx={projected.x} cy={projected.y} r={3.2} className="world-offer-dot" />
                </g>
              );
            })
          : null}
      </svg>
      <div className="world-atlas-legend">
        <span>
          <i className="world-legend-lane" /> trade lane
        </span>
        <span>
          <i className="world-legend-offer" /> open offer
        </span>
        {!drawn ? <span className="world-atlas-loading">charting the world…</span> : null}
      </div>
    </div>
  );
}

import { lazy, Suspense, useEffect, useState } from "react";
import { canUseSpatial } from "../spatial/capability";
import type { Incoterm, RouteId, Simulation } from "../model";
import type { MissionOps } from "../spatial/ops";

const CorridorMap = lazy(() =>
  import("./CorridorMap").then((mod) => ({ default: mod.CorridorMap })),
);
const SpatialVoyage = lazy(() =>
  import("../spatial/SpatialVoyage").then((mod) => ({ default: mod.SpatialVoyage })),
);

interface Props {
  sim: Simulation;
  route: RouteId;
  onRoute: (route: RouteId) => void;
  incoterm: Incoterm;
  voyage: number;
  onVoyage: (place: (t: number) => void) => void;
  reduced: boolean;
  ops?: MissionOps;
}

export function VoyageStage({
  sim,
  route,
  onRoute,
  incoterm,
  voyage,
  onVoyage,
  reduced,
  ops,
}: Props) {
  const [spatial, setSpatial] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSpatial(!reduced && canUseSpatial());
  }, [reduced]);

  if (spatial && !failed) {
    return (
      <Suspense fallback={<div className="hero-map cinema poster" aria-hidden="true" />}>
        <SpatialVoyage
          sim={sim}
          route={route}
          voyage={voyage}
          onVoyage={onVoyage}
          onFallback={() => setFailed(true)}
          ops={ops}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<div className="hero-map cinema poster" aria-hidden="true" />}>
      <CorridorMap
        sim={sim}
        route={route}
        onRoute={onRoute}
        incoterm={incoterm}
        variant="cinema"
        voyage={voyage}
        onVoyage={onVoyage}
      />
    </Suspense>
  );
}

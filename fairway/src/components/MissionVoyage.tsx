import { useCallback, useEffect, useRef, useState } from "react";
import type { MissionState } from "../missions";
import type { MissionOps } from "../spatial/ops";
import { VoyageStage } from "./VoyageStage";

/**
 * The mission consequence view. It reuses Fairway's 3D lane and falls back to
 * the 2D chart when WebGL is unavailable. The wrapper key remounts the scene
 * when volume or contract terms change, because those levers change the cost
 * stack without changing the geographic lane.
 */
export function MissionVoyage({
  state,
  progress = 1,
  variant = "mission",
  ops,
}: {
  state: MissionState;
  progress?: number;
  variant?: "landing" | "mission";
  ops?: MissionOps;
}) {
  const [reduced, setReduced] = useState(false);
  const placeRef = useRef<((t: number) => void) | null>(null);
  const onRoute = useCallback(() => undefined, []);
  const onVoyage = useCallback(
    (place: (t: number) => void) => {
      placeRef.current = place;
      place(progress);
    },
    [progress],
  );

  useEffect(() => {
    placeRef.current?.(progress);
  }, [progress]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const sceneKey = [
    state.inputs.annualMt,
    state.inputs.incoterm,
    state.inputs.payTerm,
    state.inputs.hubMargin,
    state.inputs.delayRisk,
    state.inputs.fxShift,
    state.route,
  ].join("|");

  return (
    <div className={`mission-voyage is-${variant}`} key={sceneKey}>
      <VoyageStage
        sim={state.sim}
        route={state.route}
        onRoute={onRoute}
        incoterm={state.inputs.incoterm}
        voyage={progress}
        onVoyage={onVoyage}
        reduced={reduced}
        ops={ops}
      />
    </div>
  );
}

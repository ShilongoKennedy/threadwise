import { laneHref } from "../laneUrl";
import type { Inputs } from "../model";

export function SimHeader({ inputs }: { inputs: Inputs }) {
  return (
    <header className="sim-header">
      <a className="sim-brand" href="#/">
        <span>Trade-career world</span>
        <strong>Fairway</strong>
      </a>
      <nav aria-label="Simulator links">
        <a href="#/">World</a>
        <a href="#/case">Guided case</a>
        <a href="#/cohort">Cohort</a>
        <a href={laneHref("/lane", inputs)}>The lane</a>
        <a href={laneHref("/method", inputs)}>Method</a>
      </nav>
      <p>A living trade world, not a mission.</p>
    </header>
  );
}

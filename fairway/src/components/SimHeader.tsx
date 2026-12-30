import { laneHref } from "../laneUrl";
import type { Inputs } from "../model";

export function SimHeader({ inputs }: { inputs: Inputs }) {
  return (
    <header className="sim-header">
      <a className="sim-brand" href="#/">
        <span>Supply-chain simulator</span>
        <strong>Fairway</strong>
      </a>
      <nav aria-label="Simulator links">
        <a href="#/mission">Mission 01</a>
        <a href="#/cohort">Cohort</a>
        <a href={laneHref("/lane", inputs)}>The lane</a>
        <a href={laneHref("/method", inputs)}>Method</a>
      </nav>
      <p>A teaching desk, not a live customs quote.</p>
    </header>
  );
}

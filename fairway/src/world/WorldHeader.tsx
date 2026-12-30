import { laneHref } from "../laneUrl";
import type { Inputs } from "../model";

export function WorldHeader({ inputs }: { inputs: Inputs }) {
  return (
    <header className="world-header">
      <a className="world-brand" href="#/">
        <span>Trade career</span>
        <strong>Fairway</strong>
      </a>
      <nav aria-label="Fairway World">
        <a href="#/">World</a>
        <a href="#/case">Guided case</a>
        <a href="#/cohort">Cohort</a>
        <a href={laneHref("/lane", inputs)}>The lane</a>
        <a href={laneHref("/method", inputs)}>Method</a>
      </nav>
      <p>A trading career, not a course.</p>
    </header>
  );
}

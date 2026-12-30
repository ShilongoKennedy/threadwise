import {
  RUNTIME_ASSUMPTIONS,
  negotiationPolicyNote,
  type MissionFact,
  type MissionSource,
} from "../missions";

const PROVENANCE_LABEL: Record<MissionFact["provenance"], string> = {
  "workbook-locked": "Workbook",
  derived: "Derived",
  assumption: "Assumption",
  sourced: "Sourced",
  "not-modelled": "Not modelled",
};

export function EvidencePanel({
  facts,
  sources,
}: {
  facts: MissionFact[];
  sources: MissionSource[];
}) {
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  return (
    <section className="evidence-panel" aria-label="Evidence workbench">
      <div className="evidence-head">
        <p className="kicker">Evidence workbench</p>
        <h2>What this run knows.</h2>
        <p>
          Every figure here is either locked to the workbook, derived from it, or an explicit
          assumption. The AI is not allowed to add a figure that is not in this list.
        </p>
      </div>

      <div className="evidence-facts">
        {facts.map((fact) => (
          <article key={fact.id}>
            <div>
              <span>{fact.label}</span>
              <em>{PROVENANCE_LABEL[fact.provenance]}</em>
            </div>
            <strong>{fact.value}</strong>
            <p>
              {fact.sourceIds.map((id) => sourceById.get(id)?.title ?? id).join(" · ") ||
                "No external source"}
            </p>
          </article>
        ))}
      </div>

      <div className="evidence-assumptions">
        <p className="kicker">Where the workbook stops</p>
        <ul>
          {RUNTIME_ASSUMPTIONS.map((assumption) => (
            <li key={assumption}>{assumption}</li>
          ))}
          <li>{negotiationPolicyNote()}</li>
        </ul>
      </div>

      <details className="evidence-sources">
        <summary>Source pack ({sources.length})</summary>
        <ul>
          {sources.map((source) => (
            <li key={source.id}>
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.title}
              </a>
              <span>
                {source.publisher} · {source.asOf} · {source.status}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

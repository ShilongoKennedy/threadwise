import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CONCEPTS, type Track } from "@/lib/meridian/curriculum";

export const Route = createFileRoute("/meridian/concepts")({
  component: ConceptsPage,
});

const TRACKS: Track[] = ["Trade theory", "The global economy", "Political economy", "Research craft"];

function ConceptsPage() {
  const [slug, setSlug] = useState(CONCEPTS[0]!.slug);
  const concept = CONCEPTS.find((item) => item.slug === slug) ?? CONCEPTS[0]!;

  return (
    <main className="meridian-concepts">
      <header className="meridian-concepts__intro">
        <p className="meridian-kicker">The field, in order</p>
        <h1>Learn the conversation, not a list of definitions.</h1>
        <p>
          Twelve foundations for reading trade, economic models and political economy seriously. Each one gives you a mechanism, a case, a critique and a question to test yourself.
        </p>
      </header>

      <div className="meridian-concepts__grid">
        <nav className="meridian-concept-index" aria-label="Concepts">
          {TRACKS.map((track) => (
            <div key={track} className="meridian-track">
              <p>{track}</p>
              {CONCEPTS.filter((item) => item.track === track).map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => setSlug(item.slug)}
                  className={item.slug === slug ? "is-active" : ""}
                  aria-current={item.slug === slug ? "true" : undefined}
                >
                  {item.title}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <article className="meridian-concept-detail">
          <p className="meridian-kicker">{concept.track}</p>
          <h2>{concept.title}</h2>
          <p className="meridian-concept-question">{concept.question}</p>

          <div className="meridian-concept-copy">
            {concept.brief.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>

          {concept.model ? (
            <section>
              <h3>The model</h3>
              <p>{concept.model}</p>
            </section>
          ) : null}

          <section>
            <h3>Terms</h3>
            <dl className="meridian-terms">
              {concept.terms.map((term) => (
                <div key={term.term}>
                  <dt>{term.term}</dt>
                  <dd>{term.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>

          {concept.politics ? (
            <section>
              <h3>The political stake</h3>
              <p>{concept.politics}</p>
            </section>
          ) : null}

          {concept.misreading ? (
            <section>
              <h3>The common misreading</h3>
              <p>{concept.misreading}</p>
            </section>
          ) : null}

          <section className="meridian-concept-check">
            <h3>Test yourself</h3>
            <p>{concept.check}</p>
          </section>

          <section className="meridian-concept-source">
            <h3>Read next</h3>
            <p>{concept.source.author}, <em>{concept.source.title}</em> ({concept.source.year}).</p>
            <p>{concept.source.note}</p>
            <a href={concept.source.url} target="_blank" rel="noreferrer">Open the source <span aria-hidden="true">↗</span></a>
          </section>
        </article>
      </div>
    </main>
  );
}

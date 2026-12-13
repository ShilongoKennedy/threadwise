import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { conceptForDate } from "@/lib/meridian/curriculum";
import type { Feedback } from "@/lib/meridian/feedback";

export const Route = createFileRoute("/meridian/")({
  component: TodayPage,
});

const dateLabel = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date);

function TodayPage() {
  const [today] = useState(() => new Date());
  const concept = conceptForDate(today);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const check = async () => {
    if (busy || answer.trim().length < 40) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch("/api/meridian/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: concept.check,
          concept: `${concept.title}: ${concept.question}`,
          terms: concept.terms.map((item) => item.term),
          answer: answer.trim(),
        }),
      });
      const body = (await response.json()) as { feedback?: Feedback; error?: string };
      if (!response.ok || !body.feedback) throw new Error(body.error ?? "The tutor could not respond.");
      setFeedback(body.feedback);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The tutor could not respond.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="meridian-today">
      <aside className="meridian-rail">
        <p className="meridian-date">{dateLabel(today)}</p>
        <p className="meridian-rail__note">One question, one concept, twenty minutes.</p>
        <nav aria-label="Today’s path">
          <a href="#read">Read</a>
          <a href="#explain">Explain it back</a>
          <a href="#source">The source</a>
        </nav>
        <p className="meridian-rail__track">{concept.track}</p>
      </aside>

      <article className="meridian-reading">
        <div className="meridian-title-block">
          <p className="meridian-kicker">Today’s concept is {concept.title.toLowerCase()}.</p>
          <h1>{concept.question}</h1>
          <p className="meridian-deck">
            {concept.title}. Not a definition to memorise — a way of seeing why trade happens, who gains, and where the model stops.
          </p>
        </div>

        <section id="read" className="meridian-brief">
          {concept.brief.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </section>

        <section id="explain" className="meridian-explain">
          <h2>Explain it back.</h2>
          <p className="meridian-prompt">{concept.check}</p>
          <label className="meridian-field">
            <span>Your explanation</span>
            <textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              rows={7}
              placeholder="Write it as if you were teaching it to someone who has never studied trade."
            />
          </label>
          <div className="meridian-action-row">
            <button type="button" onClick={() => void check()} disabled={busy || answer.trim().length < 40}>
              {busy ? "Reading your explanation…" : "Check my explanation"}
            </button>
            <span>{answer.trim().length} characters</span>
          </div>
          {error ? <p className="meridian-error">{error}</p> : null}
          {feedback ? (
            <div className="meridian-feedback" aria-live="polite">
              <p className="meridian-feedback__rating">{feedback.rating}</p>
              <p>{feedback.noticed}</p>
              <p><strong>What is missing.</strong> {feedback.missed}</p>
              <p><strong>Correction.</strong> {feedback.correction}</p>
              <p><strong>Next question.</strong> {feedback.next}</p>
            </div>
          ) : null}
        </section>

        <section id="source" className="meridian-source">
          <h2>Read the source.</h2>
          <p className="meridian-source__citation">
            {concept.source.author}, <em>{concept.source.title}</em> ({concept.source.year}).
          </p>
          <p>{concept.source.note}</p>
          <a href={concept.source.url} target="_blank" rel="noreferrer">Open the source <span aria-hidden="true">↗</span></a>
        </section>

        <div className="meridian-next">
          <p>If this is clear, take the idea into the document desk.</p>
          <Link to="/meridian/read">Read a paper with it <span aria-hidden="true">→</span></Link>
        </div>
      </article>

      <aside className="meridian-margin">
        <h2>In the margin</h2>
        <dl>
          {concept.terms.map((item) => (
            <div key={item.term}>
              <dt>{item.term}</dt>
              <dd>{item.meaning}</dd>
            </div>
          ))}
        </dl>
        <p className="meridian-margin__note">
          Keep the distinction between a model and the world. A model isolates a mechanism; a case shows what the mechanism has to compete with.
        </p>
      </aside>
    </main>
  );
}

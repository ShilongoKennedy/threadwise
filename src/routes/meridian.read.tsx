import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ChangeEvent, type DragEvent } from "react";
import { extractPdfText, extractTextFile } from "@/lib/threadwise/extract-document";
import type { ReadingMap } from "@/lib/meridian/explain";

export const Route = createFileRoute("/meridian/read")({
  component: DocumentDesk,
});

function DocumentDesk() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [map, setMap] = useState<ReadingMap | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readFile = async (file: File) => {
    if (fileBusy || busy) return;
    setFileBusy(true);
    setError(null);
    try {
      const extracted = /\.pdf$/i.test(file.name) || file.type === "application/pdf"
        ? await extractPdfText(file)
        : await extractTextFile(file);
      setText(extracted);
      setFileName(file.name);
      setMap(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That file could not be read.");
    } finally {
      setFileBusy(false);
    }
  };

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void readFile(file);
    event.target.value = "";
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) void readFile(file);
  };

  const build = async () => {
    if (busy || text.trim().length < 80) return;
    setBusy(true);
    setError(null);
    setMap(null);
    try {
      const response = await fetch("/api/meridian/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      const body = (await response.json()) as { map?: ReadingMap; error?: string };
      if (!response.ok || !body.map) throw new Error(body.error ?? "The reading map could not be built.");
      setMap(body.map);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The reading map could not be built.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setText("");
    setMap(null);
    setFileName("");
    setError(null);
  };

  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .slice(0, 80);

  return (
    <main className={map ? "meridian-desk is-reading" : "meridian-desk"}>
      <header className="meridian-desk__intro">
        <p className="meridian-kicker">The document desk</p>
        <h1>{map ? "A text, read closely." : "Put a text on the desk."}</h1>
        {!map ? (
          <p className="meridian-desk__lede">
            Paste a paper, a book chapter, a policy report or a speech. The desk will explain what the text is doing, reconstruct its argument, name its assumptions, and ask you what it cannot show.
          </p>
        ) : (
          <p className="meridian-desk__lede">
            This is a reading map, not a substitute for the text. Check every claim against the passage it points to.
          </p>
        )}
      </header>

      {!map ? (
        <section className="meridian-desk__entry">
          <label className="meridian-field meridian-field--document">
            <span>{fileName || "The text"}</span>
            <textarea
              value={text}
              onChange={(event) => { setText(event.target.value); setFileName(""); }}
              onDrop={onDrop}
              onDragOver={(event) => event.preventDefault()}
              rows={12}
              placeholder="Paste the text here, or drop a PDF or text file onto this page."
            />
          </label>

          <div className="meridian-desk__controls">
            <label className="meridian-upload">
              {fileBusy ? "Reading the file…" : "Upload a PDF or text file"}
              <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" onChange={onFile} disabled={fileBusy || busy} />
            </label>
            <button type="button" onClick={() => void build()} disabled={busy || text.trim().length < 80}>
              {busy ? "Building the reading map…" : "Build the reading map"}
            </button>
            <span>{text.trim().length.toLocaleString()} / 14,000 characters</span>
          </div>
          {error ? <p className="meridian-error">{error}</p> : null}
          {busy ? (
            <div className="meridian-progress" aria-live="polite">
              <span />
              <p>Reading for argument, assumptions and evidence. This takes a moment.</p>
            </div>
          ) : null}
        </section>
      ) : (
        <div className="meridian-read-grid">
          <section className="meridian-source-text">
            <div className="meridian-source-text__head">
              <h2>{map.title}</h2>
              <button type="button" onClick={reset}>New text</button>
            </div>
            <p className="meridian-source-text__meta">{map.kind}{fileName ? ` · ${fileName}` : ""}</p>
            <div className="meridian-source-text__body">
              {paragraphs.map((paragraph, index) => (
                <p key={`${index}-${paragraph.slice(0, 20)}`}>
                  <span className="meridian-paragraph-number">{String(index + 1).padStart(2, "0")}</span>
                  {paragraph}
                </p>
              ))}
            </div>
          </section>

          <article className="meridian-reading-map">
            <section className="meridian-map-lede">
              <p className="meridian-kicker">Reading map</p>
              <h2>{map.one_line}</h2>
              <p>{map.explanation}</p>
            </section>

            <section className="meridian-map-section">
              <h2>The argument, step by step.</h2>
              <ol>
                {map.argument.map((step, index) => (
                  <li key={`${index}-${step.claim.slice(0, 16)}`}>
                    <p className="meridian-map-claim">{step.claim}</p>
                    <p><strong>Evidence.</strong> {step.evidence}</p>
                    <p><strong>The move.</strong> {step.move}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section className="meridian-map-section">
              <h2>Terms you need.</h2>
              <dl className="meridian-terms">
                {map.terms.map((term) => (
                  <div key={term.term}>
                    <dt>{term.term}</dt>
                    <dd>{term.plain} <span>{term.role}</span></dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="meridian-map-section meridian-map-section--two">
              <div>
                <h2>What it assumes.</h2>
                <ul>{map.assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
              <div>
                <h2>What it cannot show.</h2>
                <ul>{map.limits.map((item) => <li key={item}>{item}</li>)}</ul>
              </div>
            </section>

            <section className="meridian-map-section">
              <h2>The political stake.</h2>
              <p>{map.politics}</p>
            </section>

            {map.citations.length > 0 ? (
              <section className="meridian-map-section">
                <h2>Where it says it.</h2>
                <ul className="meridian-citations">
                  {map.citations.map((citation, index) => (
                    <li key={`${index}-${citation.quote.slice(0, 16)}`}>
                      <blockquote>“{citation.quote}”</blockquote>
                      <span>{citation.where}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="meridian-map-section">
              <h2>Test yourself.</h2>
              <ol className="meridian-questions">
                {map.questions.map((question) => (
                  <li key={question.question}>
                    <p>{question.question}</p>
                    <span>{question.why}</span>
                  </li>
                ))}
              </ol>
            </section>

            <div className="meridian-map-footer">
              <p>Keep the text open. The map is an aid to attention, not a replacement for reading.</p>
              <div>
                <button type="button" onClick={reset}>Try another text</button>
                <Link to="/meridian">Back to today</Link>
              </div>
            </div>
          </article>
        </div>
      )}
    </main>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ChangeEvent, type DragEvent } from "react";
import { extractPdfText, extractTextFile } from "@/lib/threadwise/extract-document";
import type { ReadingMap } from "@/lib/meridian/explain";

export const Route = createFileRoute("/exchange/read")({
  head: () => ({
    meta: [
      { title: "Exchange — the document desk" },
      { name: "robots", content: "noindex" },
      { name: "theme-color", content: "#173bff" },
    ],
  }),
  component: ExchangeRead,
});

function ExchangeRead() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [map, setMap] = useState<ReadingMap | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readFile = async (file: File) => {
    if (fileBusy || busy) return;
    setFileBusy(true); setError(null);
    try {
      const extracted = /\.pdf$/i.test(file.name) || file.type === "application/pdf"
        ? await extractPdfText(file)
        : await extractTextFile(file);
      setText(extracted); setFileName(file.name); setMap(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That file could not be read.");
    } finally { setFileBusy(false); }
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
    setBusy(true); setError(null); setMap(null);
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
    } finally { setBusy(false); }
  };

  const reset = () => { setText(""); setMap(null); setFileName(""); setError(null); };
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).slice(0, 80);

  return (
    <div className="xread-page">
      <main className="xread-main">
        <section className="xread-entry">
          <p className="xread-kicker">The document desk</p>
          <h1>{map ? map.title : "Put a text on the table."}</h1>
          {!map ? (
            <>
              <p className="xread-lede">A paper, a chapter, a policy report, a speech. The desk will explain what it is doing, what it argues, what it assumes and what it cannot show.</p>
              <label className="xread-field">
                <span>{fileName || "The text"}</span>
                <textarea
                  value={text}
                  onChange={(event) => { setText(event.target.value); setFileName(""); }}
                  onDrop={onDrop}
                  onDragOver={(event) => event.preventDefault()}
                  rows={12}
                  placeholder="Paste the text here, or drop a PDF or text file."
                />
              </label>
              <div className="xread-controls">
                <label className="xread-upload">
                  {fileBusy ? "Reading the file…" : "Upload a PDF or text file"}
                  <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" onChange={onFile} disabled={fileBusy || busy} />
                </label>
                <button type="button" onClick={() => void build()} disabled={busy || text.trim().length < 80}>
                  {busy ? "Building the reading map…" : "Build the reading map"}
                </button>
              </div>
              <p className="xread-count">{text.trim().length.toLocaleString()} / 14,000 characters</p>
              {error ? <p className="xread-error">{error}</p> : null}
              {busy ? <p className="xread-busy">Reading for argument, assumptions and evidence. This takes a moment.</p> : null}
            </>
          ) : (
            <>
              <p className="xread-meta">{map.kind}{fileName ? ` · ${fileName}` : ""}</p>
              <p className="xread-lede">{map.one_line}</p>
              <div className="xread-source">
                {paragraphs.map((paragraph, index) => (
                  <p key={`${index}-${paragraph.slice(0, 18)}`}>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    {paragraph}
                  </p>
                ))}
              </div>
              <button type="button" className="xread-new" onClick={reset}>Put down this text</button>
            </>
          )}
        </section>

        <section className={map ? "xread-map" : "xread-map xread-map--empty"}>
          {map ? (
            <>
              <section className="xread-map-lede">
                <p className="xread-map-kicker">The reading map</p>
                <h2>{map.one_line}</h2>
                <p>{map.explanation}</p>
              </section>

              <section className="xread-block">
                <h2>The argument, step by step.</h2>
                <ol>
                  {map.argument.map((step, index) => (
                    <li key={`${index}-${step.claim.slice(0, 14)}`}>
                      <strong>{step.claim}</strong>
                      <p>{step.evidence}</p>
                      <p className="xread-move">{step.move}</p>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="xread-block">
                <h2>Terms you need.</h2>
                <dl className="xread-terms">
                  {map.terms.map((term) => (
                    <div key={term.term}>
                      <dt>{term.term}</dt>
                      <dd>{term.plain}<span>{term.role}</span></dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="xread-block xread-block--two">
                <div>
                  <h2>What it assumes.</h2>
                  <ul>{map.assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
                <div>
                  <h2>What it cannot show.</h2>
                  <ul>{map.limits.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
              </section>

              <section className="xread-block">
                <h2>The political stake.</h2>
                <p>{map.politics}</p>
              </section>

              {map.citations.length > 0 ? (
                <section className="xread-block">
                  <h2>Where it says it.</h2>
                  <ul className="xread-citations">
                    {map.citations.map((citation, index) => (
                      <li key={`${index}-${citation.quote.slice(0, 14)}`}>
                        <blockquote>“{citation.quote}”</blockquote>
                        <span>{citation.where}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <section className="xread-block">
                <h2>Test yourself.</h2>
                <ol className="xread-questions">
                  {map.questions.map((question) => (
                    <li key={question.question}>
                      <p>{question.question}</p>
                      <span>{question.why}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <div className="xread-footer">
                <p>Keep the text open. A reading map is an aid to attention, not a substitute for reading.</p>
                <Link to="/exchange">Back to today <span aria-hidden="true">→</span></Link>
              </div>
            </>
          ) : (
            <div className="xread-empty">
              <p className="xread-map-kicker">How this desk reads</p>
              <h2>You bring the text. It brings the questions.</h2>
              <ol>
                <li><span>01</span> What is the author trying to make you believe?</li>
                <li><span>02</span> What evidence is offered, and what is merely asserted?</li>
                <li><span>03</span> What must be true for the argument to work?</li>
                <li><span>04</span> What would an examiner ask next?</li>
              </ol>
              <p className="xread-empty__note">No generic summary. Every claim in the map should point back to the text.</p>
            </div>
          )}
        </section>
      </main>

    </div>
  );
}

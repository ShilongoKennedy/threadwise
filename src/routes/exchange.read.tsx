import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type ChangeEvent, type DragEvent } from "react";
import { extractPdfText, extractTextFile } from "@/lib/threadwise/extract-document";
import type { ReadingGuide } from "@/lib/exchange/guide";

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
  const [guide, setGuide] = useState<ReadingGuide | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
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
    try {
      const response = await fetch("/api/exchange/guide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      const body = (await response.json()) as { guide?: ReadingGuide; error?: string };
      if (!response.ok || !body.guide) throw new Error(body.error ?? "The guided reading could not be built.");
      setGuide(body.guide);
      setIndex(0);
      setAnswer("");
      setAnswers([]);
      setRevealed(false);
      setDone(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The guided reading could not be built.");
    } finally {
      setBusy(false);
    }
  };

  const reveal = () => {
    const clean = answer.trim();
    if (clean.length < 20 || !guide) return;
    setAnswers((current) => {
      const next = [...current];
      next[index] = clean;
      return next;
    });
    setRevealed(true);
  };

  const next = () => {
    if (!guide) return;
    if (index === guide.passages.length - 1) {
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setIndex((current) => current + 1);
    setAnswer(answers[index + 1] ?? "");
    setRevealed(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const reset = () => {
    setText("");
    setFileName("");
    setGuide(null);
    setIndex(0);
    setAnswer("");
    setAnswers([]);
    setRevealed(false);
    setDone(false);
    setError(null);
  };

  const fullText = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).slice(0, 60);

  return (
    <div className="xguide-page">
      {!guide ? (
        <main className="xguide-entry">
          <section className="xguide-entry__copy">
            <p className="xguide-kicker">The document desk</p>
            <h1>Read a text one move at a time.</h1>
            <p className="xguide-lede">A paper, a chapter, a policy report, a speech. The desk finds the passages that carry the argument and teaches you how to read each one.</p>
            <p className="xguide-note">No 12,000-character wall. Four to six passages, one question at a time, then the argument assembled.</p>
          </section>

          <section className="xguide-entry__form">
            <label className="xguide-field">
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
            <div className="xguide-controls">
              <label className="xguide-upload">
                {fileBusy ? "Reading the file…" : "Upload a PDF or text file"}
                <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain" onChange={onFile} disabled={fileBusy || busy} />
              </label>
              <button type="button" onClick={() => void build()} disabled={busy || text.trim().length < 80}>
                {busy ? "Choosing the passages…" : "Build the guided reading"}
              </button>
            </div>
            <p className="xguide-count">{text.trim().length.toLocaleString()} / 14,000 characters</p>
            {error ? <p className="xguide-error">{error}</p> : null}
            {busy ? <p className="xguide-busy">Finding the passages that carry the argument. This takes a moment.</p> : null}
          </section>

          <aside className="xguide-entry__promise">
            <p className="xguide-kicker">How this desk reads</p>
            <ol>
              <li><span>01</span> One passage at a time, not the whole PDF.</li>
              <li><span>02</span> Predict what the author is doing before you are told.</li>
              <li><span>03</span> The move is revealed, then connected to a concept.</li>
              <li><span>04</span> The argument map is built from the passages you read.</li>
            </ol>
            <p>Keep the original open. The desk is an aid to attention, not a substitute for reading.</p>
          </aside>
        </main>
      ) : done ? (
        <main className="xguide-complete">
          <p className="xguide-kicker">The argument you built</p>
          <h1>{guide.synthesis.one_line}</h1>
          <p className="xguide-complete__overview">{guide.overview}</p>
          <div className="xguide-synthesis">
            <p className="xguide-kicker">The map</p>
            <ol>
              {guide.synthesis.map((item) => (
                <li key={item.label}>
                  <span>{item.label}</span>
                  <p>{item.claim}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="xguide-answers">
            <p className="xguide-kicker">Your reading</p>
            {guide.passages.map((passage, i) => (
              <div key={passage.label}>
                <h2>{passage.label}</h2>
                <p className="xguide-answers__question">{passage.question}</p>
                <p>{answers[i]}</p>
              </div>
            ))}
          </div>
          <p className="xguide-carry">{guide.synthesis.carry}</p>
          <div className="xguide-complete__actions">
            <button type="button" onClick={reset}>Read another text</button>
            <Link to="/exchange">Back to today <span aria-hidden="true">→</span></Link>
          </div>
        </main>
      ) : (
        <main className="xguide-reading">
          <aside className="xguide-rail">
            <p className="xguide-kicker">Close reading</p>
            <h1>{guide.title}</h1>
            <p className="xguide-kind">{guide.kind}</p>
            <ol className="xguide-passage-list">
              {guide.passages.map((passage, i) => (
                <li key={passage.label} className={i === index ? "is-current" : i < index ? "is-done" : ""}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <span>{passage.label}</span>
                </li>
              ))}
            </ol>
            {fullText.length > 0 ? (
              <details className="xguide-original">
                <summary>Show the original text</summary>
                <div>{fullText.map((paragraph, i) => <p key={`${i}-${paragraph.slice(0, 16)}`}>{paragraph}</p>)}</div>
              </details>
            ) : null}
          </aside>

          <article className="xguide-passage">
            <p className="xguide-progress">Passage {index + 1} of {guide.passages.length} · {guide.passages[index]!.page || "document"}</p>
            <blockquote>{guide.passages[index]!.excerpt}</blockquote>
            <p className="xguide-passage__label">{guide.passages[index]!.label}</p>

            <section className="xguide-question">
              <p className="xguide-kicker">Before the explanation</p>
              <h2>{guide.passages[index]!.question}</h2>
              <label className="xguide-field">
                <span>Your reading</span>
                <textarea
                  rows={4}
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="What is the author doing here? Make a claim, not a summary."
                />
              </label>
              {!revealed ? (
                <button type="button" className="xguide-primary" onClick={reveal} disabled={answer.trim().length < 20}>
                  Reveal the move
                </button>
              ) : null}
            </section>

            {revealed ? (
              <section className="xguide-reveal" aria-live="polite">
                <div>
                  <p className="xguide-kicker">The move</p>
                  <p>{guide.passages[index]!.move}</p>
                </div>
                <div>
                  <p className="xguide-kicker">What to notice</p>
                  <p>{guide.passages[index]!.reveal}</p>
                </div>
                <p className="xguide-concept">Connects to: {guide.passages[index]!.concept}</p>
                <button type="button" className="xguide-primary" onClick={next}>
                  {index === guide.passages.length - 1 ? "Assemble the argument" : "Next passage"}
                </button>
              </section>
            ) : null}
          </article>
        </main>
      )}
    </div>
  );
}

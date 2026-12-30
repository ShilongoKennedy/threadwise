import { useEffect, useRef, useState } from "react";

function shouldSkipIntro() {
  if (typeof window === "undefined") return true;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    sessionStorage.getItem("fairway-intro") === "1"
  );
}

export function Intro() {
  const node = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(() => shouldSkipIntro());

  useEffect(() => {
    if (shouldSkipIntro()) return;
    const root = node.current;
    if (!root) return;
    const started = performance.now();
    let lifted = false;
    let goneTimer = 0;
    let releaseTimer = 0;
    const lift = () => {
      if (lifted) return;
      lifted = true;
      root.classList.add("is-lift");
      goneTimer = window.setTimeout(() => {
        sessionStorage.setItem("fairway-intro", "1");
        root.classList.add("is-spent");
        root.setAttribute("aria-hidden", "true");
        const release = () => setGone(true);
        releaseTimer = window.setTimeout(release, 480);
      }, 720);
    };
    const onReady = () => {
      const wait = Math.max(0, 980 - (performance.now() - started));
      window.setTimeout(lift, wait);
    };
    window.addEventListener("fairway-chart-ready", onReady);
    const cap = window.setTimeout(lift, 1680);
    return () => {
      window.removeEventListener("fairway-chart-ready", onReady);
      window.clearTimeout(cap);
      window.clearTimeout(goneTimer);
      window.clearTimeout(releaseTimer);
    };
  }, []);

  if (gone) return null;

  return (
    <div ref={node} className="intro" role="status" aria-live="polite">
      <svg className="intro-chart" viewBox="0 0 640 280" aria-hidden="true">
        <path
          className="intro-coast"
          d="M40 250 C 90 210, 70 150, 120 120 C 160 96, 150 40, 210 28"
        />
        <path
          className="intro-lane"
          pathLength={1}
          d="M86 214 C 150 206, 214 168, 286 132 C 360 96, 448 78, 548 52"
        />
        <circle className="intro-port" cx="86" cy="214" r="4.5" />
        <circle className="intro-port" cx="286" cy="132" r="4.5" />
        <circle className="intro-port late" cx="548" cy="52" r="4.5" />
      </svg>
      <p className="intro-kicker">World desk</p>
      <strong>Fairway</strong>
      <span>Opening the world</span>
    </div>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { Feedback } from "@/lib/meridian/feedback";

export const Route = createFileRoute("/exchange/")({
  component: ExchangeToday,
});

type Phase = "intro" | "predict" | "move" | "explain" | "source";

const STEP: Record<Phase, string> = {
  intro: "Step 1 of 4",
  predict: "Step 2 of 4",
  move: "Step 3 of 4",
  explain: "Step 4 of 4",
  source: "The source",
};

function ExchangeToday() {
  const mountRef = useRef<HTMLDivElement>(null);
  const distanceRef = useRef(0.35);
  const [distance, setDistance] = useState(0.35);
  const [phase, setPhase] = useState<Phase>("intro");
  const [prediction, setPrediction] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trade = Math.round(100 / (1 + distance * 2.15));

  useEffect(() => {
    distanceRef.current = distance;
  }, [distance]);

  useEffect(() => {
    let alive = true;
    let frame = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let cleanup: (() => void) | null = null;
    const mount = mountRef.current;
    if (!mount) return;

    const view = { yaw: 0.18, pitch: 0.1, dragging: false, x: 0, y: 0 };
    const down = (event: PointerEvent) => {
      if ((event.target as HTMLElement).closest("button, a, input")) return;
      view.dragging = true; view.x = event.clientX; view.y = event.clientY;
      mount.setPointerCapture?.(event.pointerId);
    };
    const move = (event: PointerEvent) => {
      if (!view.dragging) return;
      view.yaw -= (event.clientX - view.x) * 0.004;
      view.pitch = Math.max(-0.35, Math.min(0.55, view.pitch + (event.clientY - view.y) * 0.003));
      view.x = event.clientX; view.y = event.clientY;
    };
    const up = () => { view.dragging = false; };
    mount.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);

    const boot = async () => {
      try {
        const THREE = await import("three");
        if (!alive) return;
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x173bff);
        scene.fog = new THREE.Fog(0x173bff, 10, 20);
        const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 70);
        camera.position.set(0, 2.4, 11.1);
        camera.lookAt(0, -0.2, 0);
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x173bff, 1);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        mount.appendChild(renderer.domElement);

        scene.add(new THREE.HemisphereLight(0xf4f7ff, 0x06144f, 2.1));
        const key = new THREE.DirectionalLight(0xfff5de, 3.2);
        key.position.set(-4, 7, 5);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xb8c6ff, 1.6);
        rim.position.set(5, 3, -5);
        scene.add(rim);

        const chalk = new THREE.MeshStandardMaterial({ color: 0xf1f3ef, roughness: 0.84, metalness: 0.02, flatShading: true });
        const red = new THREE.MeshStandardMaterial({ color: 0xe84331, roughness: 0.68, metalness: 0.04, flatShading: true });
        const deep = new THREE.MeshStandardMaterial({ color: 0x0a1d8e, roughness: 0.82, metalness: 0.04, flatShading: true });
        const glow = new THREE.MeshBasicMaterial({ color: 0xf1f3ef });

        const root = new THREE.Group();
        root.position.y = -0.7;
        scene.add(root);

        const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.28, 64), deep);
        base.position.y = -0.04;
        base.receiveShadow = true;
        root.add(base);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(4.02, 0.018, 8, 96), new THREE.MeshBasicMaterial({ color: 0x7f90ff }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.12;
        root.add(ring);

        const island = (side: -1 | 1) => {
          const group = new THREE.Group();
          const land = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.32, 0.3, 7), chalk);
          land.position.y = 0.2;
          group.add(land);
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.42), red);
          shelf.position.set(-0.34, 0.6, 0.1);
          group.add(shelf);
          const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.7, 8), chalk);
          silo.position.set(0.38, 0.6, -0.2);
          group.add(silo);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 8), deep);
          cap.position.set(0.38, 1.02, -0.2);
          group.add(cap);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6), glow);
          post.position.set(0.65, 0.85, 0.35);
          group.add(post);
          group.position.z = side * 0.12;
          return group;
        };

        const a = island(-1);
        const b = island(1);
        a.scale.setScalar(0.84);
        b.scale.setScalar(0.84);
        root.add(a, b);

        const route = new THREE.Group();
        root.add(route);
        let line: import("three").Mesh | null = null;
        const cargo: import("three").Mesh[] = [];
        for (let i = 0; i < 12; i += 1) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.18), i % 3 === 0 ? red : chalk);
          box.userData.offset = i / 12;
          cargo.push(box);
          root.add(box);
        }

        const rebuild = (d: number) => {
          if (!alive) return;
          const gap = 1.55 + d * 1.85;
          a.position.x = -gap;
          b.position.x = gap;
          const points = [
            new THREE.Vector3(-gap, 0.42, 0.05),
            new THREE.Vector3(-gap * 0.55, 0.92 + d * 0.15, 0.4),
            new THREE.Vector3(0, 1.12, 0.55),
            new THREE.Vector3(gap * 0.55, 0.92 + d * 0.15, 0.4),
            new THREE.Vector3(gap, 0.42, 0.05),
          ];
          const curve = new THREE.CatmullRomCurve3(points);
          if (line) { route.remove(line); line.geometry.dispose(); (line.material as import("three").Material).dispose(); }
          line = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.014, 8, false), new THREE.MeshBasicMaterial({ color: 0xf1f3ef }));
          route.add(line);
          cargo.forEach((box, index) => {
            const t = (((box.userData.offset as number) + performance.now() * 0.000012) % 1);
            const position = curve.getPointAt(t);
            box.position.copy(position);
            box.visible = d < 0.82;
            box.rotation.y = t * Math.PI * 2 + index;
          });
          route.userData.curve = curve;
        };
        rebuild(distanceRef.current);

        const resize = () => {
          if (!renderer) return;
          const rect = mount.getBoundingClientRect();
          camera.aspect = Math.max(1, rect.width) / Math.max(1, rect.height);
          camera.updateProjectionMatrix();
          renderer.setSize(rect.width, rect.height, false);
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(mount);

        let lastDistance = distanceRef.current;
        const animate = () => {
          if (!alive || !renderer) return;
          if (Math.abs(distanceRef.current - lastDistance) > 0.002) {
            lastDistance = distanceRef.current;
            rebuild(lastDistance);
          }
          const target = new THREE.Vector3(0, 0.1, 0);
          const radius = 11.1;
          camera.position.x += (Math.sin(view.yaw) * radius - camera.position.x) * 0.04;
          camera.position.z += (Math.cos(view.yaw) * radius - camera.position.z) * 0.04;
          camera.position.y += (2.5 + view.pitch * 4 - camera.position.y) * 0.04;
          camera.lookAt(target);
          if (!view.dragging) view.yaw += 0.0008;
          cargo.forEach((box) => {
            const curve = route.userData.curve as import("three").CatmullRomCurve3 | undefined;
            if (!curve) return;
            const next = (((box.userData.offset as number) + performance.now() * 0.000012) % 1);
            box.position.copy(curve.getPointAt(next));
          });
          renderer.render(scene, camera);
          frame = window.requestAnimationFrame(animate);
        };
        animate();
        setReady(true);

        cleanup = () => {
          ro.disconnect();
          scene.traverse((object) => {
            if (object instanceof THREE.Mesh) {
              object.geometry.dispose();
              const materials = Array.isArray(object.material) ? object.material : [object.material];
              materials.forEach((material) => material.dispose());
            }
          });
          renderer?.dispose();
          if (renderer?.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
          renderer = null;
        };
      } catch {
        setFailed(true);
      }
    };
    void boot();

    return () => {
      alive = false;
      window.cancelAnimationFrame(frame);
      mount.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      cleanup?.();
    };
  }, []);

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [sliderTouched, setSliderTouched] = useState(false);

  const assess = async () => {
    if (busy || answer.trim().length < 40) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetch("/api/meridian/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "Why does trade usually fall as distance increases, and what does that relationship miss?",
          concept: "The gravity model of trade",
          terms: ["trade costs", "distance", "multilateral resistance", "gravity equation"],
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
      <main className="exchange-main">
        <section className="exchange-copy">
          <p className="exchange-step">{STEP[phase]}</p>

          {phase === "intro" ? (
            <>
              <h1>Why does distance still matter?</h1>
              <p className="exchange-lede">
                Two economies. One route. The model says trade should fall as they move apart — but distance is not one thing.
              </p>
              <p className="exchange-body">
                This is a 30–40 minute room, not a chapter. You will predict, move the world, explain what changed, and read the source that makes the model credible.
              </p>
              <button type="button" className="exchange-primary" onClick={() => setPhase("predict")}>Enter the scene</button>
            </>
          ) : null}

          {phase === "predict" ? (
            <>
              <h1>Before I show you the number.</h1>
              <p className="exchange-lede">As the two economies move apart, what happens to the flow between them?</p>
              <div className="exchange-choices" role="group" aria-label="Prediction">
                {[
                  { key: "smooth", text: "It falls smoothly, roughly with distance." },
                  { key: "same", text: "It stays about the same; size matters more." },
                  { key: "volatile", text: "It becomes more volatile, not just smaller." },
                ].map((choice) => (
                  <button key={choice.key} type="button" onClick={() => { setPrediction(choice.key); setPhase("move"); }}>
                    {choice.text}
                  </button>
                ))}
              </div>
              <p className="exchange-note">There is no penalty for being wrong. The point is to notice what you already assume.</p>
            </>
          ) : null}

          {phase === "move" ? (
            <>
              <h1>Move the economies apart.</h1>
              <p className="exchange-lede">
                Drag the distance control. Watch the route, the cargo and the trade index.
              </p>
              <label className="exchange-slider">
                <span>Distance</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={distance}
                  onChange={(event) => { setDistance(Number(event.target.value)); setSliderTouched(true); }}
                />
              </label>
              <div className="exchange-readout">
                <span>Trade index</span>
                <strong>{trade}</strong>
                <span>/ 100</span>
              </div>
              <p className="exchange-body">
                {sliderTouched
                  ? "The line thins, but the trade cost is not just kilometres. It is freight, time, information, border friction and the absence of a relationship."
                  : "The scene starts close. Move it and the route changes."}
              </p>
              <button type="button" className="exchange-primary" onClick={() => setPhase("explain")}>Explain what changed</button>
            </>
          ) : null}

          {phase === "explain" ? (
            <>
              <h1>What changed — and what did not?</h1>
              <p className="exchange-lede">
                Explain the relationship in your own words. The tutor will tell you what is clear, what is missing and what to ask next.
              </p>
              <label className="exchange-field">
                <span>Your explanation</span>
                <textarea
                  rows={6}
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Why does trade fall with distance? What is distance standing in for?"
                />
              </label>
              <div className="exchange-action-row">
                <button type="button" className="exchange-primary" onClick={() => void assess()} disabled={busy || answer.trim().length < 40}>
                  {busy ? "Reading your answer…" : "Check my explanation"}
                </button>
                <span>{answer.trim().length} characters</span>
              </div>
              {error ? <p className="exchange-error">{error}</p> : null}
              {feedback ? (
                <div className="exchange-feedback" aria-live="polite">
                  <p className="exchange-feedback__rating">{feedback.rating}</p>
                  <p>{feedback.noticed}</p>
                  <p><strong>What is missing.</strong> {feedback.missed}</p>
                  <p><strong>Correction.</strong> {feedback.correction}</p>
                  <p><strong>Next question.</strong> {feedback.next}</p>
                  <button type="button" className="exchange-secondary" onClick={() => setPhase("source")}>Go to the source</button>
                </div>
              ) : null}
            </>
          ) : null}

          {phase === "source" ? (
            <>
              <h1>The model is a lens, not a law.</h1>
              <p className="exchange-lede">
                The gravity model is one of the most stable empirical regularities in economics. Its coefficients are also reduced forms: they bundle things we care about.
              </p>
              <p className="exchange-body">
                Read Tinbergen (1962) for the original formulation, then Anderson and van Wincoop (2003) for why bilateral distance cannot be interpreted without the rest of the world. Ask what the model cannot see: firms, relationships, standards, power.
              </p>
              <div className="exchange-source-links">
                <a href="https://openalex.org/works?search=Tinbergen%20Shaping%20the%20World%20Economy" target="_blank" rel="noreferrer">Tinbergen, 1962 <span aria-hidden="true">↗</span></a>
                <a href="https://openalex.org/works?search=Anderson%20van%20Wincoop%20gravity%20multilateral%20resistance" target="_blank" rel="noreferrer">Anderson &amp; van Wincoop, 2003 <span aria-hidden="true">↗</span></a>
              </div>
              <div className="exchange-next">
                <p>Take the idea into a text you actually care about.</p>
                <Link to="/exchange/read">Open the document desk <span aria-hidden="true">→</span></Link>
              </div>
              <button type="button" className="exchange-secondary" onClick={() => { setPhase("intro"); setAnswer(""); setFeedback(null); setSliderTouched(false); }}>Start again</button>
            </>
          ) : null}

          {prediction ? (
            <p className="exchange-prediction">
              You predicted: {prediction === "smooth" ? "a smooth fall" : prediction === "same" ? "no real change" : "more volatility, not just less trade"}.
            </p>
          ) : null}
        </section>

        <section className="exchange-stage" aria-label="3D trade table">
          <div ref={mountRef} className="exchange-canvas" />
          {!ready && !failed ? <p className="exchange-loading">Building the table…</p> : null}
          {failed ? <p className="exchange-loading">The 3D table is unavailable in this browser.</p> : null}
          <div className="exchange-stage__caption">
            <span>A</span>
            <span>route</span>
            <span>B</span>
          </div>
        </section>
      </main>

  );
}

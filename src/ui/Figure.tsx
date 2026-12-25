import { useEffect, useRef, useState } from "react";

type Stage = typeof import("../lib/stage");
let loading: Promise<Stage> | undefined;
/** The 3D code is large, so it only loads when someone opens an exercise. */
const load = () => (loading ??= import("../lib/stage").catch((e) => { loading = undefined; throw e; }));

/** Our own 3D animation of how the exercise moves, with the main muscle in color. Tap it to pause. */
export function Figure({ move, name, muscle }: { move?: string; name: string; muscle: string }) {
  const holder = useRef<HTMLButtonElement>(null);
  // It plays by itself, also with Reduce Motion on: someone opened it to see the movement, and a tap stops it.
  const [playing, setPlaying] = useState(true);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(playing);
  useEffect(() => { running.current = playing; }, [playing]);

  useEffect(() => {
    if (!move) return;
    let gone = false, stop = () => {};
    setReady(false); setFailed(false);
    load().then(({ buildStage, buildRenderer }) => {
      const box = holder.current;
      if (gone || !box) return;
      const stage = buildStage(move, muscle);
      if (!stage) { setFailed(true); return; }
      const canvas = document.createElement("canvas");
      let renderer: ReturnType<typeof buildRenderer>;
      try { renderer = buildRenderer(canvas); } catch { stage.dispose(); setFailed(true); return; }
      box.prepend(canvas);
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

      let time = 0, last = 0, frame = 0, seen = true, aspect = 1;
      const draw = () => { stage.show(time, aspect); renderer.render(stage.world, stage.camera); };
      const fit = () => {
        const { clientWidth: w, clientHeight: h } = box;
        if (!w || !h) return;
        aspect = w / h; renderer.setSize(w, h, false); draw();
      };
      // Thirty pictures a second look smooth here and are easier on the battery.
      const step = (now: number) => {
        frame = requestAnimationFrame(step);
        if (now - last < 30) return;
        if (running.current && seen) { time += Math.min((now - last) / 1000, 0.1); draw(); }
        last = now;
      };
      const size = new ResizeObserver(fit), sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
      size.observe(box); sight.observe(box);
      fit();
      frame = requestAnimationFrame(step);
      setReady(true);
      stop = () => { cancelAnimationFrame(frame); size.disconnect(); sight.disconnect(); stage.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); };
    }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; stop(); };
  }, [move, muscle]);

  if (!move || failed) return null;
  return (
    <button ref={holder} type="button" className="figure" aria-label={`${playing ? "Pause" : "Play"} the ${name} animation`} onClick={() => setPlaying((p) => !p)}>
      {(!ready || !playing) && <span>{ready ? "Play" : "Loading"}</span>}
    </button>
  );
}

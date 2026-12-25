import { useEffect, useMemo, useState } from "react";
import { type Body, bodyOf, go, angleTo, type Limb, type Move, poseAt, type Prop, type Pt, SIZE, type Spot } from "../lib/figure";
import { moveOf } from "../data/moves";

const PARTS: Record<string, "torso" | "shoulder" | "upper" | "lower" | "thigh" | "shin" | "hip"> = {
  Chest: "torso", Back: "torso", "Lower Back": "torso", Core: "torso", Traps: "shoulder", Shoulders: "shoulder", "Rear Delts": "shoulder",
  Biceps: "upper", Triceps: "upper", Forearms: "lower", Quads: "thigh", Hamstrings: "thigh", Adductors: "thigh", Glutes: "hip", Abductors: "hip", Hips: "hip",
  Calves: "shin", "Anterior Tibialis": "shin",
};

/** Our own drawing of how the exercise moves, with the main muscle in color. */
export function Figure({ move: code, name, muscle }: { move?: string; name: string; muscle: string }) {
  const move = useMemo(() => moveOf(code), [code]);
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [time, setTime] = useState(0.2);
  useEffect(() => {
    if (!playing || !move) return;
    let id = 0;
    let last: number | null = null;
    const step = (now: number) => { const by = last === null ? 0 : (now - last) / 1000; last = now; setTime((t) => t + Math.min(by, 0.1)); id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [playing, move]);
  if (!move) return null;
  return (
    <button type="button" className="figure" aria-label={`${playing ? "Pause" : "Play"} the ${name} animation`} onClick={() => setPlaying((p) => !p)}>
      <Drawing move={move} time={time} part={PARTS[muscle]} />
      {!playing && <span>Play</span>}
    </button>
  );
}

const line = (a: Pt, b: Pt) => ({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });

const along = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** The outline of a limb that is `ra` thick at `a` and `rb` thick at `b`, rounded at both ends. */
function taper(a: Pt, b: Pt, ra: number, rb: number): string {
  const way = angleTo(a, b);
  const [p, q, r, s] = [go(a, way + 90, ra), go(b, way + 90, rb), go(b, way - 90, rb), go(a, way - 90, ra)];
  return `M${p} L${q} A${rb} ${rb} 0 0 1 ${r} L${s} A${ra} ${ra} 0 0 1 ${p} Z`;
}

/** Hair on the top and back of the head, which shows where the person is facing. */
function hair({ head }: Body, up: number, view: Move["view"]): string {
  const r = SIZE.head + 0.8;
  if (view === "above") return `M${go(head, 0, r)} A${r} ${r} 0 1 1 ${go(head, 0.1, r)} Z`;
  const [a, b] = view === "side" ? [go(head, up - 38, r), go(head, up + 128, r)] : [go(head, up - 78, r), go(head, up + 78, r)];
  const middle = view === "side" ? go(head, up + 40, 1) : go(head, up, 4);
  return `M${a} A${r} ${r} 0 0 0 ${b} Q${middle} ${a} Z`;
}

/** The part of the drawing to show: everything that moves, as large as it fits. */
function windowOf(move: Move): string {
  const points = move.frames.flatMap((f) => { const { head, hip, near, far } = bodyOf(move, f); return [head, hip, ...[near, far].flatMap(({ arm, leg }) => [arm.joint, arm.end, leg.joint, leg.end])]; });
  const xs = points.map((p) => p[0]);
  const top = Math.min(...points.map((p) => p[1])) - 18;
  const flat = move.view === "above" || move.view === "end";
  const height = Math.max(120, (flat ? 150 : SIZE.floor + 8) - top);
  const width = Math.max(height * 1.15, Math.max(...xs) - Math.min(...xs) + 44);
  const middle = (Math.max(...xs) + Math.min(...xs)) / 2;
  return `${middle - width / 2} ${(flat ? 150 : SIZE.floor + 8) - height} ${width} ${height}`;
}

export function Drawing({ move, time, part }: { move: Move; time: number; part?: string }) {
  const view = useMemo(() => windowOf(move), [move]);
  const pose = poseAt(move, time);
  const body = bodyOf(move, pose);
  const on = (p: string, otherwise: string) => (p === part ? "on" : otherwise);
  const arm = (l: Limb) => (
    <>
      <path d={taper(l.joint, l.end, 4.6, 3)} className={on("lower", "skin")} />
      <circle cx={l.end[0]} cy={l.end[1]} r={3.8} className="skin" />
      <path d={taper(l.root, l.joint, 6.4, 4.8)} className={on("upper", "skin")} />
      <path d={taper(l.root, along(l.root, l.joint, 0.4), 7, 6.6)} className={on("shoulder", on("upper", "shirt"))} />
    </>
  );
  const leg = (l: Limb) => (
    <>
      {l.tip && <path d={taper(l.end, l.tip, 4.8, 3.4)} className="shoe" />}
      <path d={taper(l.joint, l.end, 6.6, 3.6)} className={on("shin", "skin")} />
      <path d={taper(l.root, l.joint, 9.6, 6.4)} className={on("thigh", "skin")} />
      {part !== "thigh" && <path d={taper(l.root, along(l.root, l.joint, 0.55), 10.2, 8.6)} className="shorts" />}
    </>
  );
  const flat = move.view === "side";
  const { near, far } = body;
  const seen = move.view === "above" || move.view === "end";
  const behind = move.props.filter((p) => ["pad", "post", "box", "wedge", "sled", "platform", "back"].includes(p.is));
  const front = move.props.filter((p) => !behind.includes(p));
  return (
    <svg viewBox={view} aria-hidden="true">
      {!seen && <line x1={-200} x2={440} y1={SIZE.floor + 3} y2={SIZE.floor + 3} className="ground" />}
      {behind.map((p, i) => <Thing key={i} prop={p} body={body} wrist={pose.wrist} />)}
      <g>
        <g className={flat ? "limb far" : "limb"}>{(move.view === "side" || move.view === "front" || move.frames[0].leg) && leg(far.leg)}{flat && arm(far.arm)}</g>
        <g className="limb">
          {!flat && (move.view === "front" || move.frames[0].leg) && leg(near.leg)}
          {move.view === "end" ? <ellipse cx={body.neck[0]} cy={body.neck[1] + 4} rx={22} ry={12} className={on("torso", "shirt")} />
            : flat ? <><path d={taper(body.neck, body.head, 5, 5)} className="skin" /><path d={taper(along(body.neck, body.hip, 0.18), body.hip, 11.5, 9)} className={on("torso", "shirt")} /></>
              : <>{!seen && <path d={taper(body.neck, body.head, 5, 5)} className="skin" />}<path d={`M${near.arm.root} L${far.arm.root} L${far.leg.root} L${near.leg.root} Z`} className={`wide ${on("torso", "shirt")}`} /></>}
          {part === "hip" && <circle cx={body.hip[0]} cy={body.hip[1]} r={10} className="on" />}
          {flat && leg(near.leg)}
          <circle cx={body.head[0]} cy={body.head[1]} r={SIZE.head} className="skin" />
          <path d={hair(body, flat ? pose.neck ?? pose.torso : 90, move.view)} className="hair" />
          {!flat && arm(far.arm)}
          {arm(near.arm)}
          {part === "shoulder" && (flat ? [near] : [near, far]).map((s, i) => <circle key={i} cx={s.arm.root[0]} cy={s.arm.root[1]} r={7} className="on" />)}
        </g>
        {front.map((p, i) => <Thing key={i} prop={p} body={body} wrist={pose.wrist} both={!flat} />)}
      </g>
    </svg>
  );
}

function Thing({ prop: p, body, wrist, both }: { prop: Prop; body: Body; wrist?: number; both?: boolean }) {
  const spot = (at: Spot | undefined, s: "near" | "far" = "near"): Pt => {
    const { arm, leg } = body[s];
    switch (at) {
      case "neck": { const a = angleTo(body.hip, body.neck); return go(go(body.neck, a, -2), a + 90, 9); }
      case "chest": { const a = angleTo(body.hip, body.neck); return go(go(body.neck, a, -3), a - 90, 11); }
      case "hip": { const a = angleTo(body.hip, body.neck); return go(body.hip, a - 90, 14); }
      case "lap": { const a = angleTo(body.hip, body.neck); return go(body.hip, a - 90, 18); }
      case "middle": { const [a, b] = [arm.end, body.far.arm.end]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
      case "toe": return leg.tip ?? leg.end;
      case "ankle": return leg.end;
      case "knee": return leg.joint;
      case "elbow": return arm.joint;
      default: return wrist === undefined ? arm.end : go(arm.end, wrist, 9);
    }
  };
  switch (p.is) {
    case "pad": return <line {...line(p.from, p.to)} className="pad" />;
    case "post": return <line {...line(p.from, p.to)} className="post" />;
    case "box": return <rect x={p.at[0]} y={p.at[1]} width={p.w} height={p.h} rx={3} className="solid" />;
    case "wedge": return <path d={`M${p.at[0]} ${p.at[1]} l0 -8 l18 8 z`} className="solid" />;
    case "platform": { const c = go(spot(p.at ?? "ankle"), p.angle, p.at ? 3 : 7); return <line {...line(go(c, p.angle + 90, p.at ? 34 : 24), go(c, p.angle - 90, p.at ? 4 : 18))} className="pad" />; }
    case "back": { const a = angleTo(body.hip, body.neck); return <line {...line(go(body.hip, a + 90, 15), go(go(body.neck, a, 4), a + 90, 15))} className="pad" />; }
    case "frontPad": return <rect x={body.neck[0] - 11} y={body.neck[1] + 6} width={22} height={body.hip[1] - body.neck[1] + 4} rx={6} className="solid" />;
    case "stretch": return <line {...line(body.near.arm.end, body.far.arm.end)} className="band" />;
    case "sled": { const [x] = spot("hand"); return <g className="solid"><rect x={x - 3} y={SIZE.floor - 6} width={52} height={6} /><rect x={x - 1} y={spot("hand")[1] - 12} width={5} height={SIZE.floor - spot("hand")[1] + 8} /><rect x={x + 16} y={SIZE.floor - 24} width={24} height={18} rx={3} /></g>; }
    case "cable": case "band": case "lever": {
      const ends = p.side || p.at === "middle" || !both ? [spot(p.at, p.side)] : [spot(p.at), spot(p.at, "far")];
      return <>{ends.map((e, i) => {
        const from: Pt = both && !p.side && i === 1 ? [240 - p.from[0], p.from[1]] : p.from;
        return <g key={i}><line {...line(from, e)} className={p.is} />{p.is !== "band" && <circle cx={from[0]} cy={from[1]} r={5} className="post" />}</g>;
      })}</>;
    }
    case "wideBar": {
      const [n, f] = p.at === "neck" ? [body.near.arm.root, body.far.arm.root] : [spot("hand"), spot("hand", "far")];
      const y = (n[1] + f[1]) / 2 + (p.at === "neck" ? -3 : 0);
      const x = (n[0] + f[0]) / 2;
      return <><line x1={x - p.half} x2={x + p.half} y1={y} y2={y} className="rod" />{p.plates !== false && [-1, 1].map((d) => <rect key={d} x={x + d * (p.half - 6) - 3} y={y - 13} width={6} height={26} rx={2} className="iron" />)}</>;
    }
    case "pads": return <>{[spot(p.at, p.side), ...(both && !p.side ? [spot(p.at, "far")] : [])].map((e, i) => <circle key={i} cx={e[0]} cy={e[1]} r={8} className="roller" />)}</>;
    default: {
      const spots = both && !p.side && (!p.at || p.at === "hand") ? [spot("hand"), spot("hand", "far")] : [spot(p.at)];
      const lower = angleTo(body.near.arm.joint, body.near.arm.end);
      return <>{spots.map(([x, y], i) => {
        if (p.is === "bar") return <g key={i}><circle cx={x} cy={y} r={p.r ?? 14} className="plate" /><circle cx={x} cy={y} r={3} className="iron" /></g>;
        if (p.is === "ez") return <g key={i}><circle cx={x} cy={y} r={p.r ?? 10} className="plate" /><circle cx={x} cy={y} r={3} className="iron" /></g>;
        if (p.is === "db") return both ? <g key={i} className="iron"><rect x={x - 9} y={y - 2} width={18} height={4} /><rect x={x - 11} y={y - 6} width={5} height={12} rx={1.5} /><rect x={x + 6} y={y - 6} width={5} height={12} rx={1.5} /></g> : <circle key={i} cx={x} cy={y} r={7} className="iron" />;
        if (p.is === "hammer") return <g key={i} className="iron" transform={`translate(${x} ${y}) rotate(${both ? 90 : 90 - lower})`}><rect x={-9} y={-2} width={18} height={4} /><rect x={-11} y={-6} width={5} height={12} rx={1.5} /><rect x={6} y={-6} width={5} height={12} rx={1.5} /></g>;
        if (p.is === "kettlebell") return <g key={i}><circle cx={x} cy={y + 10} r={9} className="iron" /><path d={`M${x - 5} ${y + 5} q5 -10 10 0`} className="rod" /></g>;
        if (p.is === "ball") return <circle key={i} cx={x} cy={y} r={11} className="iron" />;
        if (p.is === "wheel") return <circle key={i} cx={x} cy={y} r={10} className="plate" />;
        return <circle key={i} cx={x} cy={y} r={4} className="iron" />;
      })}</>;
    }
  }
}

import { type PointerEvent, useState } from "react";
import { nice } from "./bits";

export interface Point { day: string; value: number }
const W = 340, H = 170, LEFT = 40, RIGHT = 10, TOP = 12, BOTTOM = 24;

/** Round steps, so the axis reads 180, 182, 184 and not 180.3, 181.9. */
function ticks(min: number, max: number): number[] {
  const raw = Math.max((max - min) / 3, 0.5);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v < max + step; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

export function Chart({ points, label, unit }: { points: Point[]; label: string; unit: string }) {
  const [at, setAt] = useState<number | null>(null);
  if (points.length === 0) return <p className="muted">Nothing in this range.</p>;
  const values = points.map((p) => p.value);
  const marks = ticks(Math.min(...values), Math.max(...values));
  const [lo, hi] = [marks[0], marks[marks.length - 1]];
  const t = points.map((p) => Date.parse(p.day));
  const span = t[t.length - 1] - t[0];
  const x = (i: number) => LEFT + (span ? (t[i] - t[0]) / span : 0.5) * (W - LEFT - RIGHT);
  const y = (v: number) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOTTOM);
  const nearest = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setAt(points.reduce((bestAt, _, i) => (Math.abs(x(i) - px) < Math.abs(x(bestAt) - px) ? i : bestAt), 0));
  };
  const i = at !== null && at < points.length ? at : points.length - 1;
  return (
    <figure className="chart">
      <figcaption>{nice(points[i].day)}: <b>{points[i].value} {unit}</b></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}, from ${points[0].value} to ${points[points.length - 1].value} ${unit}`}
        onPointerMove={nearest} onPointerDown={nearest} onPointerLeave={() => setAt(null)}>
        {marks.map((m) => <g key={m}><line className="grid" x1={LEFT} x2={W - RIGHT} y1={y(m)} y2={y(m)} /><text x={LEFT - 6} y={y(m) + 4} textAnchor="end">{m}</text></g>)}
        {span > 0 && <><text x={LEFT} y={H - 6}>{nice(points[0].day, { month: "short", day: "numeric" })}</text>
          <text x={W - RIGHT} y={H - 6} textAnchor="end">{nice(points[points.length - 1].day, { month: "short", day: "numeric" })}</text></>}
        <polyline points={points.map((p, n) => `${x(n)},${y(p.value)}`).join(" ")} />
        <circle cx={x(i)} cy={y(points[i].value)} r="5" />
      </svg>
    </figure>
  );
}

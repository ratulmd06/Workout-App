import type { ReactNode } from "react";
import { exerciseInfo } from "../data/exercises";
import type { Day } from "../data/programs";
import { Icon } from "./bits";

/** Stills of our own 3D figure, made by tools/pictures: "<movement>.<main muscle>.webp", with ".tall" for upright ones. */
const FILES = import.meta.glob<string>("../pictures/*.webp", { eager: true, query: "?url", import: "default" });
const PICTURES = new Map(Object.entries(FILES).map(([path, url]) => {
  const [move, muscle, tall] = path.split("/").at(-1)!.split(".");
  return [`${move}.${muscle}`, { url, tall: tall === "tall" }];
}));
/** Same as in tools/pictures/make.mjs. */
const slug = (t: string) => t.toLowerCase().replace(/ -(?=\d)/g, "-minus-").replace(/[^a-z0-9]+/g, "-");

function pictureOf(exerciseId: string) {
  const { move, primary } = exerciseInfo(exerciseId);
  if (!move) return undefined;
  // Someone may give a movement another main muscle. Then any picture of the movement will do.
  return PICTURES.get(`${slug(move)}.${slug(primary)}`) ?? [...PICTURES].find(([key]) => key.startsWith(`${slug(move)}.`))?.[1];
}

/** A number that is always the same for a text, to vary covers without storing a choice. */
const hash = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 6);

const BIG = ["Chest", "Back", "Quads", "Hamstrings", "Glutes", "Shoulders", "Biceps", "Triceps"];
/** Lifts for a big muscle with a weight in hand make the best covers. Long cables leave the figure small. */
const bold = (id: string) => { const { primary, equipment } = exerciseInfo(id); return BIG.includes(primary) && !["Cable", "Band"].includes(equipment); };
/** The exercise that stands for a workout: one for the muscle it trains most. */
export function cover(day: Day): string | undefined {
  const all = day.exercises.map((e) => e.exerciseId).filter(pictureOf);
  const ids = all.some(bold) ? all.filter(bold) : all;
  const count = (id: string) => ids.filter((x) => exerciseInfo(x).primary === exerciseInfo(id).primary).length;
  const most = Math.max(...ids.map(count));
  const some = ids.filter((id) => count(id) === most);
  return some[hash(day.title) % some.length];
}
/** The exercise that stands for a program: the cover of one of its workouts. */
export function programCover(name: string, days: Day[]): string | undefined {
  const covers = days.map(cover).filter((id) => id !== undefined);
  return covers[hash(name) % covers.length];
}

/** A picture with a glow in the color of the level. `whole` never cuts off the feet. */
export function Picture({ exercise, level, whole, className = "", children }: { exercise: string | undefined; level?: string; whole?: boolean; className?: string; children?: ReactNode }) {
  const found = exercise === undefined ? undefined : pictureOf(exercise);
  return (
    <span className={`picture ${found?.tall && !whole ? "tall" : ""} ${className}`} data-level={level}>
      {found ? <img src={found.url} alt="" loading="lazy" decoding="async" /> : <Icon name="lift" />}
      {children}
    </span>
  );
}

const LEVELS = ["Beginner", "Intermediate", "Advanced"];
/** Beginner green, Intermediate yellow, Advanced purple, with one to three bars so it doesn't rest on color alone. */
export const Level = ({ name }: { name: string | undefined }) => name ? (
  <span className="level" data-level={name}>
    <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true">{LEVELS.map((l, i) => <rect key={l} x={i * 5} y={8 - i * 4} width="4" height={4 + i * 4} rx="1" opacity={i <= LEVELS.indexOf(name) ? 1 : 0.27} />)}</svg>{name}
  </span>
) : null;

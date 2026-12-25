import { type ReactNode, useEffect, useRef } from "react";
import { exerciseName } from "../data/exercises";
import { isTimed, type PlannedExercise, targetText } from "../data/programs";
import { Picture } from "./Picture";

export function Sheet({ title, side, onClose, children }: { title: string; /** Slides in from the right, for menus. */ side?: boolean; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className={side ? "panel side" : "panel"} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header><h2>{title}</h2><button className="link" onClick={onClose}>Close</button></header>
      {children}
    </dialog>
  );
}

/** How to do an exercise: one step a line, with the part before the colon as its label. */
export function Steps({ text }: { text: string }) {
  return (
    <div className="steps">
      {text.split("\n").filter((line) => line.trim()).map((line, i) => {
        const [, label, rest] = /^([^:.]{2,40}): (.+)$/.exec(line) ?? [];
        return label ? <p key={i}><b>{label}</b>{" "}{rest}</p> : <p key={i}>{line}</p>;
      })}
    </div>
  );
}

export function Choice<T extends string>({ label, options, value, onChange }:
  { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([v, text]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

/** Reads a typed number. Empty or nonsense gives null. Accepts a decimal comma. */
export function num(text: string): number | null {
  const n = Number(text.trim().replace(",", "."));
  return text.trim() !== "" && Number.isFinite(n) ? n : null;
}
export const nice = (day: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, options);

export function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** The target for every set, with the tempo under it. */
export const Targets = ({ reps, tempo }: { reps: string[]; tempo?: string }) => (
  <div className="targets">
    <p>{reps.every(isTimed) ? "Time" : "Reps"}: {reps.map((r, i) => <span key={i}>{r}{" "}</span>)}</p>
    {tempo && <p className="muted">Tempo: {tempo.replaceAll("-", "/")}</p>}
  </div>
);
/** Exercises by series: A on its own, B1 and B2 as a superset. */
export function ExerciseList({ exercises, level, onInfo }: { exercises: PlannedExercise[]; level?: string; onInfo?: (id: string) => void }) {
  const groups: PlannedExercise[][] = [];
  for (const e of exercises) {
    const last = groups.at(-1);
    if (last && last[0].series[0] === e.series[0]) last.push(e); else groups.push([e]);
  }
  return (
    <div className="lifts">
      {groups.map((group, g) => (
        <section key={g}>
          <p className="split series"><span>{group.map((e) => e.series).join("/")} series</span>{group.length > 1 && <em>{["Superset", "Tri-set"][group.length - 2] ?? "Giant set"}</em>}</p>
          <ul>{group.map((e, i) => (
            <li key={i}>
              <Picture exercise={e.exerciseId} level={level} />
              <div><h3>{group.length > 1 && <b>{e.series} </b>}{exerciseName(e.exerciseId)}</h3><Targets reps={e.sets.map((x) => targetText(x))} tempo={e.tempo} /></div>
              {onInfo && <button className="more" aria-label={`About ${exerciseName(e.exerciseId)}`} onClick={() => onInfo(e.exerciseId)}>⋯</button>}
            </li>
          ))}</ul>
        </section>
      ))}
    </div>
  );
}

const PATHS = {
  star: "M12 4l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z",
  menu: "M4 7h16M8 12h12M4 17h16", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", restart: "M4 5v5h5M4.6 10a8 8 0 1 1-.4 4", check: "M5 12.5l4.5 4.5L19 7.5",
  lift: "M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12", date: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4", clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2",
  sliders: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
};
export const Icon = ({ name }: { name: keyof typeof PATHS | "moon" }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{name === "moon"
    ? <path d="M20 14.5A8.5 8.5 0 1 1 10.5 4a7 7 0 0 0 9.5 10.5z" fill="currentColor" stroke="none" />
    : <path d={PATHS[name]} />}</svg>
);

export const Chips = ({ items }: { items: string[] }) => <ul className="chips">{items.map((m) => <li key={m}>{m}</li>)}</ul>;
export const Stats = ({ items }: { items: [string | number, string][] }) => (
  <dl className="stats">{items.map(([value, name]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
);

/** A question in the middle of the screen. */
export function Ask({ title, text, yes, onYes, onClose }: { title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="ask" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2>{title}</h2><p className="muted">{text}</p>
      <div className="pair"><button onClick={onClose}>Cancel</button><button className="primary" onClick={onYes}>{yes}</button></div>
    </dialog>
  );
}

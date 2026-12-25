import { type ReactNode, useEffect, useRef } from "react";
import { exerciseName } from "../data/exercises";
import { isTimed, type PlannedExercise, targetText } from "../data/programs";
import { groupSeries } from "../lib/series";
import { Picture } from "./Picture";

export function Sheet({ title, side, short, onClose, children }: { title: string; /** Only as tall as what is in it. */ short?: boolean; /** Slides in from the right, for menus. */ side?: boolean; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className={`panel ${side ? "side" : ""} ${short ? "short" : ""}`} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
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
/** The picture of an exercise. Tapping it shows how to do it. */
export const HowTo = ({ id, level, onOpen }: { id: string; level?: string; onOpen: () => void }) => (
  <button className="howto" aria-label={`How to do ${exerciseName(id)}`} onClick={onOpen}><Picture exercise={id} level={level}><i aria-hidden="true" /></Picture></button>
);
/** Exercises by series: A on its own, B1 and B2 as a superset. */
export function ExerciseList({ exercises, level, onInfo, onMenu }: { exercises: PlannedExercise[]; level?: string; onInfo: (id: string) => void; /** The three dots, with the place of the exercise in the list. */ onMenu?: (index: number) => void }) {
  const groups = groupSeries(exercises);
  return (
    <div className="lifts">
      {groups.map((group, g) => (
        <section key={g}>
          <p className="split series"><span>{group.map((e) => e.series).join("/")} series</span>{group.length > 1 && <em>{["Superset", "Tri-set"][group.length - 2] ?? "Giant set"}</em>}</p>
          <ul>{group.map((e, i) => (
            <li key={i}>
              <HowTo id={e.exerciseId} level={level} onOpen={() => onInfo(e.exerciseId)} />
              <div><h3>{group.length > 1 && <b>{e.series} </b>}{exerciseName(e.exerciseId)}</h3><Targets reps={e.sets.map((x) => targetText(x))} tempo={e.tempo} />{e.note && <p className="muted">Note: {e.note}</p>}</div>
              {onMenu && <button className="more" aria-label={`Options for ${exerciseName(e.exerciseId)}`} onClick={() => onMenu(exercises.indexOf(e))}>⋯</button>}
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
  order: "M8 5v14M4.5 8.500L8 5l3.5 3.500M16 19V5M12.5 15.500L16 19l3.5-3.5", swap: "M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4", info: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 11v5M12 8h.01", note: "M5 4h14v11l-5 5H5zM14 20v-5h5M8.5 9h7M8.5 13h3",
  down: "M6 9.5l6 6 6-6", person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0", weight: "M7 9h10l2.5 10h-15zM12 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", shield: "M12 3.5l7 2.5v5.5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM12 11.5v4M12 8.5h.01", bin: "M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5", medal: "M12 13a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM9 12l-2 8 5-2.5 5 2.5-2-8", ruler: "M4 9h16v6H4zM8 9v3M12 9v3M16 9v3", bell: "M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.500h4", cloud: "M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18z", save: "M12 4v11M7.5 10.500L12 15l4.5-4.500M5 19h14", load: "M12 15V4M7.5 8.500L12 4l4.5 4.500M5 19h14", out: "M14 5H5v14h9M10 12h10M16.5 8.500L20 12l-3.5 3.5",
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
export function Ask({ title, text, yes, danger, onYes, onClose }: { title: string; text: string; yes: string; danger?: boolean; onYes: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="ask" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2>{title}</h2><p className="muted">{text}</p>
      <div className="pair"><button onClick={onClose}>Cancel</button><button className={danger ? "primary danger" : "primary"} onClick={onYes}>{yes}</button></div>
    </dialog>
  );
}

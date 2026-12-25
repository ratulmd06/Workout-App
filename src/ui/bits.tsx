import { type ReactNode, useEffect, useRef } from "react";
import { exerciseName } from "../data/exercises";
import { type PlannedExercise, repsText } from "../data/programs";

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="panel" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <header><h2>{title}</h2><button className="link" onClick={onClose}>Close</button></header>
      {children}
    </dialog>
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
    <p>Reps: {reps.map((r, i) => <span key={i}>{r}{" "}</span>)}</p>
    {tempo && <p className="muted">Tempo: {tempo.replaceAll("-", "/")}</p>}
  </div>
);
export const ExerciseList = ({ exercises }: { exercises: PlannedExercise[] }) => (
  <ol className="lifts">
    {exercises.map((e, i) => (
      <li key={i}><b>{e.series}</b><div><h3>{exerciseName(e.exerciseId)}</h3><Targets reps={e.sets.map((s) => repsText(s.reps))} tempo={e.tempo} /></div></li>
    ))}
  </ol>
);

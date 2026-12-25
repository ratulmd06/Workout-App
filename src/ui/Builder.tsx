import { useState } from "react";
import { allExercises, EQUIPMENT, type Exercise, exerciseName, MUSCLES } from "../data/exercises";
import { type SetType, SET_NAMES, targetText } from "../data/programs";
import type { LocalDb } from "../lib/db";
import { type Rec, type Routine, save } from "../lib/records";
import { Sheet } from "./bits";
import { Picture } from "./Picture";

interface DraftSet { type: SetType; reps: string; rest: string }
interface Draft { exerciseId: string; tempo: string; joined: boolean; sets: DraftSet[] }

export function parseReps(text: string): [number, number] | null {
  if (/^\s*(max|failure|∞)\s*$/i.test(text)) return [0, 0];
  const m = /^\s*(\d{1,3})\s*(?:[-–]\s*(\d{1,3}))?\s*s?\s*$/i.exec(text);
  if (!m) return null;
  const lo = Number(m[1]);
  const hi = m[2] === undefined ? lo : Number(m[2]);
  return lo > 0 && hi >= lo ? [lo, hi] : null;
}

/** Turns "goes with the one above" into series letters: A, B1, B2, C. */
function letters(drafts: Draft[]): string[] {
  const groups: number[] = [];
  drafts.forEach((d, i) => { if (i > 0 && d.joined) groups[groups.length - 1] += 1; else groups.push(1); });
  return groups.flatMap((n, g) => Array.from({ length: n }, (_, i) => {
    const letter = String.fromCharCode(65 + (g % 26));
    return n === 1 ? letter : `${letter}${i + 1}`;
  }));
}

export function Builder({ db, routine, onClose }: { db: LocalDb; routine: Rec<"routine"> | null; onClose: () => void }) {
  const [title, setTitle] = useState(routine?.data.title ?? "");
  const [drafts, setDrafts] = useState<Draft[]>(() => (routine?.data.exercises ?? []).map((e, i, list) => ({
    exerciseId: e.exerciseId, tempo: e.tempo ?? "", joined: i > 0 && e.series.length > 1 && list[i - 1].series[0] === e.series[0],
    sets: e.sets.map((s) => ({ type: s.type, reps: targetText(s), rest: String(s.rest) })),
  })));
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");
  const change = (i: number, patch: Partial<Draft>) => setDrafts(drafts.map((d, n) => (n === i ? { ...d, ...patch } : d)));
  const changeSet = (i: number, j: number, patch: Partial<DraftSet>) => change(i, { sets: drafts[i].sets.map((s, n) => (n === j ? { ...s, ...patch } : s)) });
  const move = (i: number, by: number) => {
    const next = [...drafts];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setDrafts(next);
  };
  const done = async () => {
    if (!title.trim()) { setError("Give the workout a name"); return; }
    if (!drafts.length) { setError("Add at least one exercise"); return; }
    const series = letters(drafts);
    const exercises: Routine["exercises"] = [];
    for (const [i, d] of drafts.entries()) {
      const sets: Routine["exercises"][number]["sets"] = [];
      for (const s of d.sets) {
        const reps = parseReps(s.reps);
        const rest = Number(s.rest);
        if (!reps) { setError(`${exerciseName(d.exerciseId)}: write reps like 8, 8-12, Max or 45s`); return; }
        if (!Number.isInteger(rest) || rest < 0 || rest > 900 || s.rest.trim() === "") { setError(`${exerciseName(d.exerciseId)}: rest must be 0 to 900 seconds`); return; }
        sets.push({ type: s.type, reps, rest, ...(/s\s*$/i.test(s.reps) ? { timed: true } : {}) });
      }
      exercises.push({ series: series[i], exerciseId: d.exerciseId, tempo: d.tempo.trim() || undefined, sets });
    }
    await save(db, "routine", { ...routine?.data, title: title.trim(), exercises }, null, routine?.id);
    onClose();
  };
  const names = letters(drafts);
  return (
    <section>
      <button className="link" onClick={onClose}>Cancel</button>
      <h1>{routine ? "Edit workout" : "Build a Workout"}</h1>
      <label>Name<input maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      {drafts.map((d, i) => (
        <div className="draft" key={i} role="group" aria-label={exerciseName(d.exerciseId)}>
          <div className="split"><h2><b>{names[i]}</b> {exerciseName(d.exerciseId)}</h2>
            <span className="tools"><button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>↑</button><button aria-label="Move down" disabled={i === drafts.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button aria-label="Remove exercise" className="danger" onClick={() => setDrafts(drafts.filter((_, n) => n !== i))}>✕</button></span></div>
          {i > 0 && <label className="check"><input type="checkbox" checked={d.joined} onChange={(e) => change(i, { joined: e.target.checked })} /> Superset with the one above</label>}
          <ul>{d.sets.map((s, j) => (
            <li key={j}>
              <select aria-label={`Set ${j + 1} type`} value={s.type} onChange={(e) => changeSet(i, j, { type: e.target.value as SetType })}>{Object.entries(SET_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
              <label><span>reps</span><input aria-label={`Set ${j + 1} reps`} value={s.reps} onChange={(e) => changeSet(i, j, { reps: e.target.value })} /></label>
              <label><span>rest s</span><input aria-label={`Set ${j + 1} rest`} inputMode="numeric" value={s.rest} onChange={(e) => changeSet(i, j, { rest: e.target.value })} /></label>
              <button className="tick" aria-label={`Remove set ${j + 1}`} disabled={d.sets.length === 1} onClick={() => change(i, { sets: d.sets.filter((_, n) => n !== j) })}>✕</button>
            </li>))}</ul>
          <div className="pair"><button onClick={() => change(i, { sets: [...d.sets, { ...d.sets[d.sets.length - 1] }] })}>Add Set</button>
            <label><input aria-label="Tempo" maxLength={12} placeholder="Tempo 3-0-1-0" value={d.tempo} onChange={(e) => change(i, { tempo: e.target.value })} /></label></div>
        </div>
      ))}
      <button onClick={() => setPicking(true)}>Add Exercise</button>
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary" onClick={done}>Save workout</button>
      {picking && <PickExercise onClose={() => setPicking(false)} onPick={(id) => { setPicking(false); setDrafts([...drafts, { exerciseId: id, tempo: "", joined: false, sets: Array.from({ length: 3 }, () => ({ type: "WRK", reps: "8-12", rest: "90" })) }]); }} />}
    </section>
  );
}

export function useFilter() {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("");
  const [equipment, setEquipment] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const list = allExercises().filter((e) => words.every((w) => e.name.toLowerCase().includes(w))
    && (!muscle || e.primary === muscle || e.secondary.includes(muscle)) && (!equipment || e.equipment === equipment));
  const controls = (
    <>
      <input type="search" aria-label="Search exercises" placeholder="Search exercises" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="pair">
        <select aria-label="Muscle" value={muscle} onChange={(e) => setMuscle(e.target.value)}><option value="">All muscles</option>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select>
        <select aria-label="Equipment" value={equipment} onChange={(e) => setEquipment(e.target.value)}><option value="">All equipment</option>{EQUIPMENT.map((m) => <option key={m}>{m}</option>)}</select>
      </div>
    </>
  );
  return { list, controls };
}
export const Rows = ({ list, onPick }: { list: Exercise[]; onPick: (id: string) => void }) => (
  <ul className="rows pictured">{list.map((e) => <li key={e.id}><button onClick={() => onPick(e.id)}><Picture exercise={e.id} /><b>{e.name}</b><span>{[e.primary, ...e.secondary].join(", ")}. {e.equipment}</span></button></li>)}</ul>
);

export function PickExercise({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const { list, controls } = useFilter();
  return <Sheet title="Choose an exercise" onClose={onClose}>{controls}<Rows list={list} onPick={onPick} /></Sheet>;
}

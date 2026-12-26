import { useLiveQuery } from "dexie-react-hooks";
import { exerciseName } from "../data/exercises";
import { isTimed } from "../data/programs";
import { useState } from "react";
import { byTime } from "../lib/dates";
import { type Unit, volume } from "../lib/metrics";
import { setting } from "../lib/records";
import type { LocalDb, SetRow } from "../lib/db";
import { saveProblem } from "../lib/problem";
import { correctSet, deleteWorkout } from "../lib/session";

function DeleteWorkout({ db, id }: { db: LocalDb; id: string }) {
  const [sure, setSure] = useState(false);
  return sure
    ? <div className="split"><button className="danger" onClick={() => deleteWorkout(db, id)}>Delete it</button><button onClick={() => setSure(false)}>Keep it</button></div>
    : <button className="link danger" onClick={() => setSure(true)}>Delete workout</button>;
}

const parse = (text: string) => (text.trim() === "" ? NaN : Number(text.replace(",", ".")));

/** The logged sets of one workout, to read or to correct. */
function Sets({ db, sets }: { db: LocalDb; sets: SetRow[] }) {
  const [typed, setTyped] = useState<Record<string, { weight: string; reps: string }> | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!typed) return (
    <>
      <ol className="plain">{sets.map((s) => <li key={s.id}>{exerciseName(s.exercise_id)}<span>{s.weight} {s.unit} × {s.reps}</span>{s.note && <small>{s.note}</small>}</li>)}</ol>
      {sets.length > 0 && <button className="wide" onClick={() => setTyped(Object.fromEntries(sets.map((s) => [s.id, { weight: String(s.weight), reps: String(s.reps) }])))}>Edit sets</button>}
    </>
  );
  const type = (id: string, key: "weight" | "reps", text: string) => setTyped({ ...typed, [id]: { ...typed[id], [key]: text } });
  const save = async () => {
    const wrong: Record<string, string> = {};
    for (const s of sets) {
      const t = typed[s.id];
      if (!t) continue;
      try { await correctSet(db, s.id, parse(t.reps), parse(t.weight)); } catch (e) { wrong[s.id] = saveProblem(e) ?? (e as Error).message; }
    }
    setErrors(wrong);
    if (!Object.keys(wrong).length) setTyped(null);
  };
  return (
    <>
      <ol className="plain fix">{sets.map((s, i) => typed[s.id] && (
        <li key={s.id}>{exerciseName(s.exercise_id)}
          <label><span>{s.unit}</span><input inputMode="decimal" aria-label={`Set ${i + 1} weight`} value={typed[s.id].weight} onChange={(e) => type(s.id, "weight", e.target.value)} /></label>
          <label><span>{isTimed(s.target) ? "sec" : "reps"}</span><input inputMode="numeric" aria-label={`Set ${i + 1} reps`} value={typed[s.id].reps} onChange={(e) => type(s.id, "reps", e.target.value)} /></label>
          {errors[s.id] && <p role="alert" className="error">{errors[s.id]}</p>}
        </li>))}</ol>
      <div className="pair"><button onClick={() => { setTyped(null); setErrors({}); }}>Cancel</button><button className="primary" onClick={() => void save()}>Save changes</button></div>
    </>
  );
}

const PAGE = 30;

export function History({ db }: { db: LocalDb }) {
  const unit = useLiveQuery(() => setting<Unit>(db, "unit", "lb"), [db], "lb" as Unit);
  const [shown, setShown] = useState(PAGE);
  const data = useLiveQuery(async () => {
    const newest = db.workouts.orderBy("local_date").reverse().filter((w) => w.finished_at !== null && !w.deleted);
    // One more than shown tells whether there are older ones.
    const workouts = (await newest.limit(shown + 1).toArray()).sort((a, b) => byTime(b.started_at, a.started_at));
    const rows = await Promise.all(workouts.slice(0, shown).map(async (w) => ({
      w, sets: (await db.sets.where("workout_id").equals(w.id).sortBy("position")).filter((s) => s.done_at && !s.deleted),
    })));
    return { rows, more: workouts.length > shown };
  }, [db, shown]);
  if (!data) return null;
  const { rows, more } = data;
  return (
    <section>
      <h1>Workout Logs</h1>
      {rows.length === 0 && <p className="muted">Finished workouts show up here.</p>}
      {rows.map(({ w, sets }) => (
        <details key={w.id}>
          <summary>{w.title}<span className="muted">
            {new Date(`${w.local_date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {Math.round(volume(sets.map((s) => ({ weight: s.weight!, reps: s.reps!, unit: s.unit })), unit)).toLocaleString()} {unit}
          </span></summary>
          <Sets db={db} sets={sets} />
          <DeleteWorkout db={db} id={w.id} />
        </details>
      ))}
      {more && <button className="wide" onClick={() => setShown(shown + PAGE)}>Show older workouts</button>}
    </section>
  );
}

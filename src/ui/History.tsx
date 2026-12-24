import { useLiveQuery } from "dexie-react-hooks";
import { exercise } from "../data/exercises";
import type { LocalDb } from "../lib/db";
import { volume } from "../lib/metrics";

export function History({ db }: { db: LocalDb }) {
  const rows = useLiveQuery(async () => {
    const workouts = (await db.workouts.filter((w) => w.finished_at !== null && !w.deleted).sortBy("started_at")).reverse();
    return Promise.all(workouts.map(async (w) => ({
      w, sets: (await db.sets.where("workout_id").equals(w.id).sortBy("position")).filter((s) => s.done_at && !s.deleted),
    })));
  }, [db]);
  if (!rows) return null;
  return (
    <section>
      <h1>Log</h1>
      {rows.length === 0 && <p className="muted">Finished workouts show up here.</p>}
      {rows.map(({ w, sets }) => (
        <details key={w.id}>
          <summary>{w.title}<span className="muted">
            {new Date(`${w.local_date}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {Math.round(volume(sets.map((s) => ({ weight: s.weight!, reps: s.reps!, unit: s.unit })), "lb")).toLocaleString()} lb
          </span></summary>
          <ol className="plain">{sets.map((s) => <li key={s.id}>{exercise(s.exercise_id).name}<span>{s.weight} {s.unit} × {s.reps}</span></li>)}</ol>
        </details>
      ))}
    </section>
  );
}

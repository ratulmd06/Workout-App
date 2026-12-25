import { useLiveQuery } from "dexie-react-hooks";
import { exerciseName } from "../data/exercises";
import { useState } from "react";
import { byTime } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { type Unit, volume } from "../lib/metrics";
import { setting } from "../lib/records";
import { deleteWorkout } from "../lib/session";

function DeleteWorkout({ db, id }: { db: LocalDb; id: string }) {
  const [sure, setSure] = useState(false);
  return sure
    ? <div className="split"><button className="danger" onClick={() => deleteWorkout(db, id)}>Delete for good</button><button onClick={() => setSure(false)}>Keep it</button></div>
    : <button className="link danger" onClick={() => setSure(true)}>Delete workout</button>;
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
          <ol className="plain">{sets.map((s) => <li key={s.id}>{exerciseName(s.exercise_id)}<span>{s.weight} {s.unit} × {s.reps}</span>{s.note && <small>{s.note}</small>}</li>)}</ol>
          <DeleteWorkout db={db} id={w.id} />
        </details>
      ))}
      {more && <button className="wide" onClick={() => setShown(shown + PAGE)}>Show older workouts</button>}
    </section>
  );
}

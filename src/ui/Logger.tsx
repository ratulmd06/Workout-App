import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { exercise } from "../data/exercises";
import type { LocalDb, SetRow, WorkoutRow } from "../lib/db";
import { discardWorkout, editSet, finishWorkout, history, moveRest, type Rest, restLeft, setName, tickSet, untickSet } from "../lib/session";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** Ticks for display only. Every value is worked out from stored clock times. */
function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const update = () => setNow(Date.now());
    const id = setInterval(update, 250);
    document.addEventListener("visibilitychange", update);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", update); };
  }, []);
  return now;
}

function useScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => { document.removeEventListener("visibilitychange", hold); void lock?.release(); };
  }, []);
}

export function Logger({ db, workout, onFinished }: { db: LocalDb; workout: WorkoutRow; onFinished: () => void }) {
  const now = useNow();
  useScreenOn();
  const sets = useLiveQuery(() => db.sets.where("workout_id").equals(workout.id).sortBy("position"), [db, workout.id]);
  const rest = useLiveQuery(() => db.get<Rest | null>("rest", null), [db], null);
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState<"finish" | "discard" | null>(null);
  if (!sets) return null;

  const groups: SetRow[][] = [];
  for (const s of sets) {
    const last = groups[groups.length - 1];
    if (last && last[0].exercise_id === s.exercise_id && last[0].series === s.series) last.push(s);
    else groups.push([s]);
  }
  const done = sets.filter((s) => s.done_at).length;
  const left = restLeft(rest, now);
  const finish = async () => {
    try { await finishWorkout(db, workout.id); onFinished(); }
    catch (e) { setMessage((e as Error).message); setAsking(null); }
  };

  return (
    <div className="logger">
      <header className="top">
        <div><h1>{workout.title}</h1>
          <span className="muted">{clock(Math.max(0, Math.floor((now - Date.parse(workout.started_at)) / 1000)))} · {done} of {sets.length} sets</span></div>
        <button onClick={() => setAsking("finish")}>Finish</button>
      </header>
      <main>
        {groups.map((g) => <ExerciseCard key={g[0].id} db={db} sets={g} onRecord={(r) =>
          setMessage(r.length ? `New record: ${exercise(g[0].exercise_id).name}, ${r.join(" and ")}` : "")} />)}
        <button className="link danger" onClick={() => setAsking("discard")}>Discard workout</button>
      </main>
      <footer className="rest">
        <p role="status">{message}</p>
        {rest && (
          <div>
            <button onClick={() => moveRest(db, -15)} aria-label="15 seconds less">−15</button>
            <strong role="timer" aria-label="Rest left">{left > 0 ? clock(left) : "Go"}</strong>
            <button onClick={() => moveRest(db, 15)} aria-label="15 seconds more">+15</button>
          </div>
        )}
      </footer>
      {asking && (
        <div className="sheet" role="dialog" aria-modal="true" aria-label={asking === "finish" ? "Finish workout" : "Discard workout"}>
          <div>
            <h2>{asking === "finish" ? "Finish workout?" : "Discard this workout?"}</h2>
            <p>{asking === "finish"
              ? `${done} of ${sets.length} sets logged.${done < sets.length ? " Sets you didn't tick won't be saved." : ""}`
              : `The ${done} sets you logged will be deleted. You can't undo this.`}</p>
            {asking === "finish"
              ? <button className="primary" onClick={finish}>Save workout</button>
              : <button className="primary danger" onClick={() => discardWorkout(db, workout.id)}>Discard</button>}
            <button onClick={() => setAsking(null)}>Keep going</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ExerciseCard({ db, sets, onRecord }: { db: LocalDb; sets: SetRow[]; onRecord: (r: string[]) => void }) {
  const info = exercise(sets[0].exercise_id);
  const last = useLiveQuery(async () => {
    const ids = new Set(sets.map((s) => s.id));
    return (await history(db, info.id)).filter((l) => !ids.has(l.id)).at(-1) ?? null;
  }, [db, info.id, sets.length]);
  return (
    <section className="exercise" aria-label={info.name}>
      <h2><b>{sets[0].series}</b> {info.name}</h2>
      <p className="muted">{info.primary}. {last ? `Last time ${last.weight} ${last.unit} × ${last.reps}` : "First time"}</p>
      <ul>{sets.map((s, i) => <SetLine key={s.id} db={db} set={s} number={i + 1} suggested={last?.weight ?? null} onRecord={onRecord} />)}</ul>
    </section>
  );
}

const parse = (text: string) => (text.trim() === "" ? null : Number(text.replace(",", ".")));

function SetLine({ db, set, number, suggested, onRecord }:
  { db: LocalDb; set: SetRow; number: number; suggested: number | null; onRecord: (r: string[]) => void }) {
  // Text state so that "12." survives typing. The number is saved on each key.
  const [weight, setWeight] = useState(set.weight?.toString() ?? "");
  const [reps, setReps] = useState(set.reps?.toString() ?? "");
  const [error, setError] = useState("");
  const done = set.done_at !== null;
  const hint = set.set_type === "WRM" || suggested === null ? "" : String(suggested);
  const save = (key: "weight" | "reps", text: string) => {
    (key === "weight" ? setWeight : setReps)(text);
    const n = parse(text);
    if (n === null || Number.isFinite(n)) void editSet(db, set.id, { [key]: n });
  };
  const tick = async () => {
    setError("");
    try {
      if (done) { await untickSet(db, set.id); return; }
      const w = parse(weight || hint);
      const r = parse(reps || set.target.split("-").at(-1)!);
      if (w === null) { setError("Enter a weight. Use 0 for bodyweight"); return; }
      onRecord(await tickSet(db, set.id, r!, w));
      setWeight(String(w)); setReps(String(r));
    } catch (e) { setError((e as Error).message); }
  };
  return (
    <li className={done ? "done" : ""}>
      <span className="num">{number}<small>{setName(set)}</small></span>
      <label><span>{set.unit}</span><input inputMode="decimal" aria-label={`Set ${number} weight`} disabled={done} placeholder={hint || "0"} value={weight} onChange={(e) => save("weight", e.target.value)} /></label>
      <label><span>reps</span><input inputMode="numeric" aria-label={`Set ${number} reps`} disabled={done} placeholder={set.target} value={reps} onChange={(e) => save("reps", e.target.value)} /></label>
      <button className="tick" aria-label={`Set ${number} done`} aria-pressed={done} onClick={tick}>✓</button>
      {error && <p role="alert" className="error">{error}</p>}
    </li>
  );
}

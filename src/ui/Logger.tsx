import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";
import { exerciseInfo as exercise } from "../data/exercises";
import type { LocalDb, SetRow, WorkoutRow } from "../lib/db";
import { toUnit, type Unit } from "../lib/metrics";
import { setting } from "../lib/records";
import { groupSeries } from "../lib/series";
import { isTimed, SET_HELP } from "../data/programs";
import { addExercise, addSet, correctSet, discardWorkout, editSet, finishWorkout, history, moveRest, noteOn, rearrange, removeSet, swapExercise, type Rest, restLeft, setName, startHold, tickSet, untickSet } from "../lib/session";
import { HowTo, Steps, Targets } from "./bits";
import { PickExercise } from "./Builder";
import { saveProblem } from "../lib/problem";
import { ExerciseMenu, Notes, Rearrange } from "./ExerciseMenu";
import { ExerciseSheet } from "./ExerciseSheet";
import { Figure } from "./Figure";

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

/** iPhones only allow sound after a tap, so ticking a set opens the audio. */
let audio: AudioContext | undefined;
function openAudio() { audio ??= new AudioContext(); void audio.resume(); }
function beep() {
  if (audio?.state !== "running") return;
  for (const at of [0, 0.25]) {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = 880;
    gain.gain.value = 0.2;
    tone.connect(gain).connect(audio.destination);
    tone.start(audio.currentTime + at);
    tone.stop(audio.currentTime + at + 0.15);
  }
}

export function Logger({ db, workout, status, onFinished }: { db: LocalDb; workout: WorkoutRow; status: string; onFinished: () => void }) {
  const now = useNow();
  useScreenOn();
  const sets = useLiveQuery(() => db.sets.where("workout_id").equals(workout.id).sortBy("position"), [db, workout.id]);
  const rest = useLiveQuery(() => db.get<Rest | null>("rest", null), [db], null);
  const sound = useLiveQuery(() => setting(db, "restSound", true), [db], true);
  const resting = restLeft(rest, now) > 0;
  const wasResting = useRef(false);
  useEffect(() => {
    if (wasResting.current && !resting && rest && sound) beep();
    wasResting.current = resting;
  }, [resting, rest, sound]);
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState<"finish" | "discard" | null>(null);
  const [moving, setMoving] = useState(false);
  const [adding, setAdding] = useState(false);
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
    catch (e) { setMessage(saveProblem(e) ?? (e as Error).message); setAsking(null); }
  };

  return (
    <div className="logger">
      <header className="top">
        <div><h1>{workout.title}</h1>
          <span className="muted">{clock(Math.max(0, Math.floor((now - Date.parse(workout.started_at)) / 1000)))} · {done} of {sets.length} sets<br /><small>{status}</small></span></div>
        <button onClick={() => setAsking("finish")}>Finish</button>
      </header>
      <main>
        {groups.map((g) => <ExerciseCard key={g[0].id} db={db} sets={g} onRearrange={groupSeries(sets).length > 1 ? () => setMoving(true) : undefined} onRecord={(r) =>
          setMessage(r.length ? `New record: ${exercise(g[0].exercise_id).name}, ${r.join(" and ")}` : "")} />)}
        <button onClick={() => setAdding(true)}>Add an exercise</button>
        <p className="muted">Changes here count for today only. The workout itself stays as it is.</p>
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
      {moving && <Rearrange items={groups.map((g) => ({ series: g[0].series, exerciseId: g[0].exercise_id }))} onMove={(from, to) => void rearrange(db, workout.id, from, to)} onClose={() => setMoving(false)} />}
      {adding && <PickExercise onClose={() => setAdding(false)} onPick={async (id) => { await addExercise(db, workout, id, await setting<Unit>(db, "unit", "lb")); setAdding(false); }} />}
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

function ExerciseCard({ db, sets, onRearrange, onRecord }: { db: LocalDb; sets: SetRow[]; /** Missing when there is only one series. */ onRearrange?: () => void; onRecord: (r: string[]) => void }) {
  const info = exercise(sets[0].exercise_id);
  // Looked up once for each exercise. Doing it again on every key and tick would read years of sets each time.
  const [last, setLast] = useState<Awaited<ReturnType<typeof history>>[number] | null>(null);
  useEffect(() => {
    let gone = false;
    const ids = new Set(sets.map((x) => x.id));
    void history(db, info.id).then((all) => { if (!gone) setLast(all.filter((l) => !ids.has(l.id)).at(-1) ?? null); });
    return () => { gone = true; };
  }, [db, info.id]);
  const unit = sets[0].unit;
  const suggested = last ? Math.round(toUnit(last.weight, last.unit, unit) * 2) / 2 : null;
  const [sheet, setSheet] = useState<"more" | "swap" | "info" | "notes" | null>(null);
  const [howOpen, setHowOpen] = useState(false);
  const noted = sets.find((s) => s.note) ?? sets.find((s) => s.done_at) ?? sets[0];
  const open = sets.filter((s) => !s.done_at);
  return (
    <section className="exercise" aria-label={info.name}>
      <div className="split"><HowTo id={info.id} onOpen={() => setSheet("info")} /><h2><b>{sets[0].series}</b> {info.name}</h2><button aria-label={`Options for ${info.name}`} onClick={() => setSheet("more")}>⋯</button></div>
      <Targets reps={sets.map((s) => s.target)} tempo={sets[0].tempo} />
      {(info.how || info.move) && (
        <details name="how" onToggle={(e) => setHowOpen(e.currentTarget.open)}>
          <summary>How to do it</summary>
          {howOpen && <><Figure move={info.move} name={info.name} muscle={info.primary} />{info.how && <Steps text={info.how} />}</>}
        </details>
      )}
      <p className="muted">{info.primary}. {sets.every((s) => isTimed(s.target)) ? "Held for time" : last ? `Last time ${suggested} ${unit} × ${last.reps}` : "First time"}</p>
      <ul>{sets.map((s, i) => <SetLine key={s.id} db={db} set={s} number={i + 1} suggested={suggested} unloaded={info.equipment === "Bodyweight" || info.equipment === "Band"} onRecord={onRecord} />)}</ul>
      {noted.note && <p className="muted">Note: {noted.note}</p>}
      {sheet === "more" && (
        <ExerciseMenu title={info.name} off={[...(open.length ? [] : ["swap" as const]), ...(onRearrange ? [] : ["rearrange" as const])]} onClose={() => setSheet(null)}
          onPick={(pick) => { if (pick === "rearrange") { setSheet(null); onRearrange?.(); } else setSheet(pick); }}>
          <h2>Sets today</h2>
          <div className="pair"><button onClick={() => addSet(db, sets[sets.length - 1])}>Add a set</button>
            <button disabled={sets.length < 2 || !open.length} onClick={() => removeSet(db, open[open.length - 1].id)}>Remove a set</button></div>
          <button disabled={!open.length} onClick={async () => { setSheet(null); for (const s of open) await removeSet(db, s.id); }}>{open.length < sets.length ? "Leave out the open sets today" : "Leave out today"}</button>
          <h2>Set types here</h2>
          {[...new Set(sets.map((s) => s.set_type))].map((t) => <p key={t}><b>{setName({ ...sets[0], set_type: t })}.</b> {SET_HELP[t]}</p>)}
        </ExerciseMenu>
      )}
      {sheet === "notes" && <Notes title={info.name} note={noted.note ?? ""} onNote={(text) => void noteOn(db, noted.id, text)} onClose={() => setSheet(null)} />}
      {sheet === "swap" && <PickExercise onClose={() => setSheet(null)} onPick={async (id) => { await swapExercise(db, sets.map((s) => s.id), id); setSheet(null); }} />}
      {sheet === "info" && <ExerciseSheet db={db} id={info.id} onClose={() => setSheet(null)} />}
    </section>
  );
}

const parse = (text: string) => (text.trim() === "" ? null : Number(text.replace(",", ".")));

function SetLine({ db, set, number, suggested, unloaded, onRecord }:
  { db: LocalDb; set: SetRow; number: number; suggested: number | null; /** Nothing to load, so an empty weight means 0. */ unloaded: boolean; onRecord: (r: string[]) => void }) {
  // Text state so that "12." survives typing. The number is saved on each key.
  const [weight, setWeight] = useState(set.weight?.toString() ?? "");
  const [reps, setReps] = useState(set.reps?.toString() ?? "");
  const [error, setError] = useState("");
  // The last good numbers. The row itself arrives a moment after it is saved, too late when someone goes straight to the next field.
  const right = useRef({ weight: set.weight, reps: set.reps });
  const done = set.done_at !== null;
  const timed = isTimed(set.target);
  const hint = suggested !== null && set.set_type !== "WRM" ? String(suggested) : unloaded ? "0" : "";
  const save = (key: "weight" | "reps", text: string) => {
    (key === "weight" ? setWeight : setReps)(text);
    if (done) {
      // A logged set only takes complete numbers, so a half-typed one never replaces it.
      const [w, r] = key === "weight" ? [parse(text), parse(reps)] : [parse(weight), parse(text)];
      if (w === null || r === null) return;
      const before = right.current;
      right.current = { weight: w, reps: r };
      correctSet(db, set.id, r, w).then(() => setError(""), (e) => { right.current = before; setError(saveProblem(e) ?? (e as Error).message); });
      return;
    }
    const n = parse(text);
    if (n === null || Number.isFinite(n)) void editSet(db, set.id, { [key]: n });
  };
  /** Leaving a field of a logged set empty or wrong brings back what is saved. */
  const settle = () => {
    const { weight: w, reps: r } = right.current;
    if (!done || w === null || r === null || (parse(weight) === w && parse(reps) === r)) return;
    setWeight(String(w)); setReps(String(r)); setError("");
  };
  const tick = async () => {
    setError("");
    openAudio();
    try {
      if (done) { await untickSet(db, set.id); return; }
      const w = parse(weight || hint);
      const r = parse(reps || set.target.replace("s", "").split("-").at(-1)!);
      if (w === null) { setError("Enter a weight. Use 0 for bodyweight"); return; }
      onRecord(await tickSet(db, set.id, r!, w));
      right.current = { weight: w, reps: r };
      setWeight(String(w)); setReps(String(r));
    } catch (e) { setError(saveProblem(e) ?? (e as Error).message); }
  };
  return (
    <li className={done ? "done" : ""}>
      <span className="num">{number}<small>{setName(set)}</small></span>
      <label><span>{set.unit}</span><input inputMode="decimal" aria-label={`Set ${number} weight`} placeholder={hint || "0"} value={weight} onChange={(e) => save("weight", e.target.value)} onBlur={settle} /></label>
      <label><span>{timed ? "sec" : "reps"}</span><input inputMode="numeric" aria-label={`Set ${number} ${timed ? "seconds" : "reps"}`} placeholder={set.target} value={reps} onChange={(e) => save("reps", e.target.value)} onBlur={settle} /></label>
      {timed && !done && <button className="hold" onClick={() => { openAudio(); void startHold(db, parse(reps || set.target.replace("s", "").split("-").at(-1)!) ?? 0); }}>Start the {set.target.replace("s", "")} second timer</button>}
      <button className="tick" aria-label={`Set ${number} done`} aria-pressed={done} onClick={tick}>✓</button>
      {error && <p role="alert" className="error">{error}</p>}
    </li>
  );
}

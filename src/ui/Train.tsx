import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { allExercises, EQUIPMENT, type Exercise, exerciseInfo, exerciseName, MUSCLES } from "../data/exercises";
import { program, repsText, type SetType, SET_NAMES } from "../data/programs";
import { addDays, localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { all, between, type Planned, type Rec, remove, type Routine, save, setting } from "../lib/records";
import { history, type Plan, startWorkout } from "../lib/session";
import { usedIn } from "../lib/ownPrograms";
import { routineDay } from "../lib/plan";
import { best } from "../lib/metrics";
import { nice, Sheet } from "./bits";
import { History } from "./History";
import { Home } from "./Home";
import { Programs } from "./Programs";

type View = "home" | "programs" | "logs" | "library" | "builder" | "calendar";
const PAGES: [Exclude<View, "home">, string, string][] = [
  ["programs", "Explore Programs", "Structured plans at three levels"],
  ["logs", "Workout Logs", "Everything you've finished"],
  ["library", "Exercise Library", "Search by muscle or equipment"],
  ["builder", "Workout Builder", "Make your own workouts"],
  ["calendar", "Calendar", "Completed, scheduled and missed"],
];

export function WorkoutTab({ db }: { db: LocalDb }) {
  const [view, setView] = useState<View>("home");
  const home = () => setView("home");
  if (view === "home") return (
    <>
      <Home db={db} onBrowse={() => setView("programs")} />
      <ul className="cards">{PAGES.map(([v, name, hint]) => <li key={v}><button onClick={() => setView(v)}><b>{name}</b><span className="muted">{hint}</span></button></li>)}</ul>
    </>
  );
  return (
    <>
      <button className="link back" onClick={home}>‹ Workout</button>
      {view === "programs" && <Programs db={db} onChosen={home} />}
      {view === "logs" && <History db={db} />}
      {view === "library" && <Library db={db} />}
      {view === "builder" && <Mine db={db} />}
      {view === "calendar" && <Calendar db={db} />}
    </>
  );
}

function Mine({ db }: { db: LocalDb }) {
  const rows = useLiveQuery(async () => (await all(db, "routine")).sort((a, b) => a.data.title.localeCompare(b.data.title)), [db]);
  const [editing, setEditing] = useState<Rec<"routine"> | "new" | null>(null);
  const [note, setNote] = useState("");
  if (!rows) return null;
  if (editing) return <Builder db={db} routine={editing === "new" ? null : editing} onClose={() => setEditing(null)} />;
  const start = async (r: Rec<"routine">) => { await startWorkout(db, routineDay(r.id, r.data), null, await setting<Unit>(db, "unit", "lb")); };
  return (
    <section>
      <div className="split"><h1>Your Workouts</h1><button onClick={() => setEditing("new")}>Build a Workout</button></div>
      {note && <p role="alert" className="error">{note}</p>}
      {rows.length === 0 && <p className="muted">Workouts you build show up here.</p>}
      {rows.map((r) => (
        <details key={r.id}>
          <summary>{r.data.title}<span className="muted">{r.data.exercises.length} exercises</span></summary>
          <ol className="plain">{r.data.exercises.map((e, i) => <li key={i}><b>{e.series}</b> {exerciseName(e.exerciseId)}<span>{e.sets.length} sets</span></li>)}</ol>
          <button className="primary" onClick={() => start(r)}>Start workout</button>
          <div className="split"><button onClick={() => setEditing(r)}>Edit</button><button className="danger" onClick={async () => {
            const used = await usedIn(db, r.id);
            if (used.length) setNote(`${r.data.title} is part of ${used.join(" and ")}. Take it out of the program first.`);
            else { setNote(""); await remove(db, r.id); }
          }}>Delete</button></div>
        </details>
      ))}
    </section>
  );
}

interface DraftSet { type: SetType; reps: string; rest: string }
interface Draft { exerciseId: string; tempo: string; joined: boolean; sets: DraftSet[] }

export function parseReps(text: string): [number, number] | null {
  if (/^\s*(max|failure|∞)\s*$/i.test(text)) return [0, 0];
  const m = /^\s*(\d{1,3})\s*(?:[-–]\s*(\d{1,3}))?\s*$/.exec(text);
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

function Builder({ db, routine, onClose }: { db: LocalDb; routine: Rec<"routine"> | null; onClose: () => void }) {
  const [title, setTitle] = useState(routine?.data.title ?? "");
  const [drafts, setDrafts] = useState<Draft[]>(() => (routine?.data.exercises ?? []).map((e, i, list) => ({
    exerciseId: e.exerciseId, tempo: e.tempo ?? "", joined: i > 0 && e.series.length > 1 && list[i - 1].series[0] === e.series[0],
    sets: e.sets.map((s) => ({ type: s.type, reps: repsText(s.reps), rest: String(s.rest) })),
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
        if (!reps) { setError(`${exerciseName(d.exerciseId)}: write reps like 8, 8-12 or Max`); return; }
        if (!Number.isInteger(rest) || rest < 0 || rest > 900 || s.rest.trim() === "") { setError(`${exerciseName(d.exerciseId)}: rest must be 0 to 900 seconds`); return; }
        sets.push({ type: s.type, reps, rest });
      }
      exercises.push({ series: series[i], exerciseId: d.exerciseId, tempo: d.tempo.trim() || undefined, sets });
    }
    await save(db, "routine", { title: title.trim(), exercises }, null, routine?.id);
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

function useFilter() {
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
const Rows = ({ list, onPick }: { list: Exercise[]; onPick: (id: string) => void }) => (
  <ul className="rows">{list.map((e) => <li key={e.id}><button onClick={() => onPick(e.id)}><b>{e.name}</b><span>{[e.primary, ...e.secondary].join(", ")}. {e.equipment}</span></button></li>)}</ul>
);

export function PickExercise({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const { list, controls } = useFilter();
  return <Sheet title="Choose an exercise" onClose={onClose}>{controls}<Rows list={list} onPick={onPick} /></Sheet>;
}

function Library({ db }: { db: LocalDb }) {
  useLiveQuery(() => all(db, "exercise"), [db]); // redraw when own exercises change
  const { list, controls } = useFilter();
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  return (
    <section>
      <div className="split"><h1>Exercise Library</h1><button onClick={() => setAdding(true)}>Add your own</button></div>
      {controls}
      <p className="muted">{list.length} exercises</p>
      <Rows list={list} onPick={setOpen} />
      {open && <ExerciseSheet db={db} id={open} onClose={() => setOpen(null)} />}
      {adding && <NewExercise db={db} onClose={() => setAdding(false)} />}
    </section>
  );
}

export function ExerciseSheet({ db, id, onClose }: { db: LocalDb; id: string; onClose: () => void }) {
  const info = exerciseInfo(id);
  const data = useLiveQuery(async () => {
    const unit = await setting<Unit>(db, "unit", "lb");
    const lifts = await history(db, id);
    return { unit, lifts, record: best(lifts, unit), own: Boolean(await db.records.get(id)) };
  }, [db, id]);
  if (!data) return null;
  return (
    <Sheet title={info.name} onClose={onClose}>
      <p className="muted">{[info.primary, ...info.secondary].filter(Boolean).join(", ")}{info.equipment && `. ${info.equipment}`}</p>
      {data.lifts.length === 0 ? <p>You haven't logged this one yet.</p> : (
        <>
          <p>Best estimated 1-rep max <b>{Math.round(data.record.estMax)} {data.unit}</b>. Heaviest lift <b>{Math.round(data.record.heaviest * 10) / 10} {data.unit}</b>.</p>
          <ol className="plain">{[...data.lifts].reverse().slice(0, 40).map((l) => <li key={l.id}>{nice(localDate(new Date(l.done_at)))}<span>{l.weight} {l.unit} × {l.reps}</span></li>)}</ol>
        </>
      )}
      <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${info.name} form`)}`} target="_blank" rel="noreferrer">Search YouTube for a demo</a>
      {data.own && <button className="danger" onClick={async () => { await remove(db, id); onClose(); }}>Delete this exercise</button>}
    </Sheet>
  );
}

function NewExercise({ db, onClose }: { db: LocalDb; onClose: () => void }) {
  const [name, setName] = useState("");
  const [primary, setPrimary] = useState(MUSCLES[0]);
  const [second, setSecond] = useState("");
  const [equipment, setEquipment] = useState(EQUIPMENT[0]);
  return (
    <Sheet title="New exercise" onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        await save(db, "exercise", { name: name.trim(), primary, secondary: second && second !== primary ? [second] : [], equipment });
        onClose();
      }}>
        <label>Name<input autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Main muscle<select value={primary} onChange={(e) => setPrimary(e.target.value)}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>Second muscle<select value={second} onChange={(e) => setSecond(e.target.value)}><option value="">None</option>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>Equipment<select value={equipment} onChange={(e) => setEquipment(e.target.value)}>{EQUIPMENT.map((m) => <option key={m}>{m}</option>)}</select></label>
        <button className="primary" disabled={!name.trim()}>Save exercise</button>
      </form>
    </Sheet>
  );
}

function Calendar({ db }: { db: LocalDb }) {
  const today = localDate();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const first = weekStart(`${month}-01`);
  const last = addDays(first, 41);
  const data = useLiveQuery(async () => ({
    done: await db.workouts.where("local_date").between(first, last, true, true).filter((w) => w.finished_at !== null && !w.deleted).toArray(),
    planned: await between(db, "planned", first, last),
    routines: await all(db, "routine"),
    plan: await setting<Plan | null>(db, "plan", null),
  }), [db, first, last]);
  if (!data) return null;
  const shift = (n: number) => {
    const d = new Date(`${month}-15T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + n);
    setMonth(d.toISOString().slice(0, 7));
  };
  const state = (d: string) => data.done.some((w) => w.local_date === d) ? "completed" : data.planned.some((p) => p.day === d) ? (d < today ? "missed" : "scheduled") : "";
  const prog = data.plan ? program(data.plan.programId) : undefined;
  const options: Planned[] = [
    ...(prog && data.plan ? prog.phases[data.plan.level][0].days.map((d) => ({ title: d.title, programId: prog.id, level: data.plan!.level, dayId: d.id })) : []),
    ...data.routines.map((r) => ({ title: r.data.title, routineId: r.id })),
  ];
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const plannedHere = data.planned.filter((p) => p.day === day);
  const doneHere = data.done.filter((w) => w.local_date === day);
  return (
    <section>
      <div className="daybar"><button aria-label="Month before" onClick={() => shift(-1)}>‹</button><h1>{nice(`${month}-15`, { month: "long", year: "numeric" })}</h1><button aria-label="Month after" onClick={() => shift(1)}>›</button></div>
      <div className="calendar">
        {cells.slice(0, 7).map((d) => <span key={d}>{nice(d, { weekday: "short" })}</span>)}
        {cells.map((d) => <button key={d} className={`${state(d)} ${d.slice(0, 7) === month ? "" : "other"}`} aria-pressed={d === day}
          aria-label={`${nice(d)}${state(d) ? `, ${state(d)}` : ""}`} aria-current={d === today ? "date" : undefined} onClick={() => setDay(d)}>{Number(d.slice(8))}</button>)}
      </div>
      <p className="legend"><i className="completed" /> Completed <i className="scheduled" /> Scheduled <i className="missed" /> Missed</p>
      <h2>{nice(day)}</h2>
      {!plannedHere.length && !doneHere.length && <p className="muted">Nothing here yet.</p>}
      <ol className="plain">
        {doneHere.map((w) => <li key={w.id}>{w.title}<span>Completed</span></li>)}
        {plannedHere.map((p) => <li key={p.id}>{p.data.title}<span>{day < today && !doneHere.length ? "Missed" : "Scheduled"}</span><button className="link danger" aria-label={`Remove ${p.data.title}`} onClick={() => remove(db, p.id)}>Remove</button></li>)}
      </ol>
      {day >= today && (options.length === 0 ? <p className="muted">Start a program or build a workout, and you can schedule it here.</p> : (
        <select aria-label="Schedule a workout" value="" onChange={(e) => void save(db, "planned", options[Number(e.target.value)], day)}>
          <option value="" disabled>Schedule a workout</option>{options.map((o, i) => <option key={i} value={i}>{o.title}</option>)}
        </select>
      ))}
    </section>
  );
}

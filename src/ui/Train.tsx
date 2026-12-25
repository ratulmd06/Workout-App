import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { EQUIPMENT, exerciseInfo, MUSCLES } from "../data/exercises";
import { program } from "../data/programs";
import { addDays, localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { all, between, type Planned, type Rec, remove, save, setting } from "../lib/records";
import { history, type Plan, startWorkout } from "../lib/session";
import { looseRoutines, usedIn } from "../lib/ownPrograms";
import { routineDay } from "../lib/plan";
import { best } from "../lib/metrics";
import { ExerciseList, nice, Sheet } from "./bits";
import { Builder, Rows, useFilter } from "./Builder";
import { History } from "./History";
import { Home } from "./Home";
import { Programs } from "./Programs";

type View = "home" | "programs" | "logs" | "library" | "builder" | "calendar";
const PAGES: [Exclude<View, "home">, string, string][] = [
  ["programs", "Explore Programs", "Your programs, built from your workouts"],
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
  const rows = useLiveQuery(() => looseRoutines(db), [db]);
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
          <summary>{r.data.title}<span className="muted">{r.data.exercises.length} {r.data.exercises.length === 1 ? "exercise" : "exercises"}</span></summary>
          <ExerciseList exercises={r.data.exercises} />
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
    routines: await looseRoutines(db),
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
    ...(prog && data.plan ? prog.phases[0].days.map((d) => ({ title: d.title, programId: prog.id, level: data.plan!.level, dayId: d.id })) : []),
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

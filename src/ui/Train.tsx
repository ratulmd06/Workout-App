import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { EQUIPMENT, MUSCLES } from "../data/exercises";
import { program } from "../data/programs";
import { addDays, localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { all, between, type Planned, type Rec, remove, save, setting } from "../lib/records";
import { type Plan, startWorkout } from "../lib/session";
import { looseRoutines, onDemandRoutines } from "../lib/ownPrograms";
import { type ProgramDay, routineDay } from "../lib/plan";
import { ExerciseList, nice, Sheet } from "./bits";
import { Builder, Rows, useFilter } from "./Builder";
import { ExerciseSheet } from "./ExerciseSheet";
import { History } from "./History";
import { Home } from "./Home";
import { OnDemand } from "./OnDemand";
import { Picture } from "./Picture";
import { ProgramPage } from "./Program";
import { Programs } from "./Programs";

type View = "home" | "programs" | "program" | "ondemand" | "logs" | "library" | "builder" | "calendar";
/** View, name, hint, and the exercise in its picture. */
const PAGES: [View, string, string, string][] = [
  ["programs", "Structured Programs", "Weeks of training, day by day", "pullup"],
  ["ondemand", "On Demand", "Single workouts for any day", "split_squat"],
  ["library", "Exercise Library", "Search by muscle or equipment", "lateral"],
  ["builder", "Workout Builder", "Make your own workouts", "curl"],
];

export function WorkoutTab({ db }: { db: LocalDb }) {
  const [view, setView] = useState<View>("home");
  const [programId, setProgramId] = useState("");
  const [type, setType] = useState<string | null>(null);
  const [from, setFrom] = useState<View>("home");
  const [day, setDay] = useState<ProgramDay | null>(null);
  const [kind, setKind] = useState("All");
  const [demand, setDemand] = useState<string | null>(null);
  const go = (next: View) => { setView(next); setDemand(null); window.scrollTo(0, 0); };
  const home = () => go("home");
  const openProgram = (id: string, at: ProgramDay | null = null) => { setProgramId(id); setDay(at); setFrom(view); go("program"); };
  if (view === "program") return <ProgramPage db={db} id={programId} at={day} onBack={() => go(from)} onStarted={home} />;
  if (view === "home") return (
    <>
      <Home db={db} onOpen={openProgram} onGo={go} />
      <ul className="pages">{PAGES.map(([v, name, hint, exercise]) => <li key={v}><button onClick={() => go(v)}><Picture whole exercise={exercise} /><b>{name}</b><span>{hint}</span></button></li>)}</ul>
      <ul className="rows links"><li><button onClick={() => go("logs")}><b>Workout Logs</b><span>Your past workouts</span></button></li></ul>
    </>
  );
  return (
    <>
      {!demand && <button className="link back" onClick={home}>‹ Workout</button>}
      {view === "programs" && <Programs db={db} type={type} onType={setType} onOpen={openProgram} />}
      {view === "ondemand" && <OnDemand db={db} tag={kind} onTag={setKind} openId={demand} onOpen={(id) => { setDemand(id); window.scrollTo(0, 0); }} />}
      {view === "logs" && <History db={db} />}
      {view === "library" && <Library db={db} />}
      {view === "builder" && <Mine db={db} />}
      {view === "calendar" && <Calendar db={db} />}
    </>
  );
}
export type GoTo = (view: "programs" | "ondemand" | "logs" | "calendar") => void;

function Mine({ db }: { db: LocalDb }) {
  const rows = useLiveQuery(() => looseRoutines(db), [db]);
  const [editing, setEditing] = useState<Rec<"routine"> | "new" | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  if (!rows) return null;
  if (editing) return <Builder db={db} routine={editing === "new" ? null : editing} onClose={() => setEditing(null)} />;
  const start = async (r: Rec<"routine">) => { await startWorkout(db, routineDay(r.id, r.data), null, await setting<Unit>(db, "unit", "lb")); };
  return (
    <section>
      <div className="split"><h1>Your Workouts</h1><button onClick={() => setEditing("new")}>Build a Workout</button></div>
      {rows.length === 0 && <p className="muted">Workouts you build show up here.</p>}
      {rows.map((r) => (
        <details key={r.id}>
          <summary>{r.data.title}<span className="muted">{r.data.exercises.length} {r.data.exercises.length === 1 ? "exercise" : "exercises"}</span></summary>
          <ExerciseList exercises={r.data.exercises} onInfo={setInfo} />
          <button className="primary" onClick={() => start(r)}>Start workout</button>
          <div className="split"><button onClick={() => setEditing(r)}>Edit</button><button className="danger" onClick={() => remove(db, r.id)}>Delete</button></div>
        </details>
      ))}
      {info && <ExerciseSheet db={db} id={info} onClose={() => setInfo(null)} />}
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

function NewExercise({ db, onClose }: { db: LocalDb; onClose: () => void }) {
  const [name, setName] = useState("");
  const [primary, setPrimary] = useState(MUSCLES[0]);
  const [second, setSecond] = useState("");
  const [equipment, setEquipment] = useState(EQUIPMENT[0]);
  const [how, setHow] = useState("");
  return (
    <Sheet title="New exercise" onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        await save(db, "exercise", { name: name.trim(), primary, secondary: second && second !== primary ? [second] : [], equipment, ...(how.trim() ? { how: how.trim() } : {}) });
        onClose();
      }}>
        <label>Name<input autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Main muscle<select value={primary} onChange={(e) => setPrimary(e.target.value)}>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>Second muscle<select value={second} onChange={(e) => setSecond(e.target.value)}><option value="">None</option>{MUSCLES.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>Equipment<select value={equipment} onChange={(e) => setEquipment(e.target.value)}>{EQUIPMENT.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>How to do it<textarea rows={4} maxLength={1500} value={how} onChange={(e) => setHow(e.target.value)} /></label>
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
    routines: [...await looseRoutines(db), ...await onDemandRoutines(db)],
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
    ...(prog && data.plan ? [...new Map(prog.phases.flatMap((x) => x.days).map((d) => [d.id, d])).values()].map((d) => ({ title: d.title, programId: prog.id, level: data.plan!.level, dayId: d.id })) : []),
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

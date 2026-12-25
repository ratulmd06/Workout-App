import { useLiveQuery } from "dexie-react-hooks";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { type Phase, program } from "../data/programs";
import { localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { type OwnProgram, ownPrograms, removeProgram, reorder, REST } from "../lib/ownPrograms";
import { dayFacts, finishedInPlan, nextUp, noteFinishedProgram, type ProgramDay, programDays, span, startPlan } from "../lib/plan";
import { all, type Rec, save, setting } from "../lib/records";
import { markOff, type Plan, startWorkout } from "../lib/session";
import { Ask, ExerciseList, Icon, nice, Sheet, Stats } from "./bits";
import { Builder } from "./Builder";
import { ExerciseSheet } from "./ExerciseSheet";
import { ProgramBuilder } from "./ProgramBuilder";
import { Restart } from "./Restart";

const weeksText = ({ weeks: [a, b] }: Phase) => (a === b ? `Week ${a}` : `Weeks ${a}–${b}`);

/** Every day of a program, before or after it is started. Tapping a day opens the workout. */
export function ProgramPage({ db, id, at, onBack, onStarted }: { db: LocalDb; id: string; at: ProgramDay | null; onBack: () => void; onStarted: () => void }) {
  const state = useLiveQuery(async () => {
    const plan = await setting<Plan | null>(db, "plan", null);
    return { finished: plan?.programId === id ? await finishedInPlan(db, plan) : null };
  }, [db, id]);
  const prog = program(id);
  const [phaseAt, setPhaseAt] = useState<number | null>(at && prog ? prog.phases.indexOf(at.phase) : null);
  const [seen, setSeen] = useState<number | null>(at?.number ?? null);
  const [tab, setTab] = useState<"Overview" | "Program">("Program");
  const [editing, setEditing] = useState<OwnProgram | null>(null);
  const [sheet, setSheet] = useState<"phase" | "restart" | "delete" | null>(null);
  const [switchTo, setSwitchTo] = useState<Phase | null>(null);
  if (!state || !prog) return null;
  if (editing) return <ProgramBuilder db={db} id={id} own={editing} onClose={() => setEditing(null)} />;

  const { finished } = state;
  const next = finished === null ? null : nextUp(prog, finished);
  const phase = prog.phases[phaseAt ?? (next ? prog.phases.indexOf(next.phase) : 0)] ?? prog.phases[0];
  const days = programDays(prog);
  const shown = days.filter((d) => d.phase === phase);
  // Workout days come off the list in order, so the first ones are the finished ones.
  const workouts = days.filter((d) => d.day);
  const done = new Set(workouts.slice(0, finished ?? 0));
  const open = seen === null ? undefined : shown.find((d) => d.number === seen);
  if (open?.day) {
    return <WorkoutPage db={db} at={open} programId={id} next={next} onBack={() => (at ? onBack() : setSeen(null))} onDone={onStarted} />;
  }

  // Finished days stay where they are. A rest day before the next workout can still move.
  const last = shown.findLastIndex((d) => done.has(d));
  const perWeek = [...new Set(shown.map((d) => d.week))].map((w) => shown.filter((d) => d.week === w && d.day).length);
  const minutes = phase.days.map((d) => dayFacts(d).minutes).filter(Boolean);
  const start = async () => {
    if (next && !next.done) await startWorkout(db, next.day, id, await setting<Unit>(db, "unit", "lb"));
    else { await startPlan(db, prog, phase); onStarted(); }
  };
  const current = next && !next.done && next.phase === phase;
  const pick = (p: Phase) => { setSheet(null); setPhaseAt(prog.phases.indexOf(p)); };
  const cycle = shown.slice(0, phase.moved ? 7 : cycleLength(phase.schedule));
  const equipment = [...new Set(phase.days.flatMap((d) => dayFacts(d).equipment))];
  return (
    <>
      <div className="pagebar"><button className="round" aria-label="Back" onClick={onBack}><Icon name="back" /></button>
        {next && <button className="round" aria-label="Restart" onClick={() => setSheet("restart")}><Icon name="restart" /></button>}</div>
      <header className="hero">{prog.level && <p className="muted">{prog.level}</p>}<h1>{prog.name}</h1>{prog.about && <p>{prog.about}</p>}<button className="pill" onClick={() => setSheet("phase")}>{phase.name} ›</button></header>
      <Stats items={[[`${span(perWeek)}x`, "Per week"], [phase.weeks[1] - phase.weeks[0] + 1, "Weeks"], [minutes.length ? span(minutes) : "–", "Minutes"]]} />
      <div className="segments" role="group" aria-label="View">
        {(["Overview", "Program"] as const).map((t) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === "Program" ? (
        <>
          {phase.moved && <p className="right"><button className="link" onClick={() => void reorder(db, id, phase.source)}>Reset order</button></p>}
          <DayList key={phase.source} days={shown} done={done} fixed={last + 1} nextNumber={current ? next.number : null} onOpen={(n) => { setSeen(n); window.scrollTo(0, 0); }}
            onMove={(order) => void reorder(db, id, phase.source, order)} />
        </>
      ) : (
        <section>
          <h2>Workout split</h2>
          <ol className="splitdays">{cycle.map((d) => <li key={d.number}>{d.day ? <small>D{d.number}</small> : <Icon name="moon" />}{d.day?.title ?? "Recovery"}</li>)}</ol>
          <h2>Equipment list ({equipment.length})</h2>
          <p className="muted">{equipment.join(", ") || "Shows up once the workouts have exercises."}</p>
          <div className="split">
            <button onClick={async () => setEditing((await ownPrograms(db)).find((p) => p.id === id) ?? null)}>Edit program</button>
            <button className="danger" onClick={() => setSheet("delete")}>Delete program</button>
          </div>
        </section>
      )}
      <div className="dock">
        {!next || next.done || current
          ? <button className="primary" disabled={Boolean(current && !next.day.exercises.length)} onClick={start}>{current ? `Start Day ${next.number}` : next?.done ? "Start again" : "Start program"}</button>
          : <button className="wide" onClick={() => setSwitchTo(phase)}>Switch to {phase.name}</button>}
      </div>
      {sheet === "phase" && (
        <Sheet title="Phase" onClose={() => setSheet(null)}>
          <ul className="rows">{prog.phases.map((p) => <li key={p.name}><button aria-pressed={p === phase} onClick={() => pick(p)}><b>{p.name}</b><span>{weeksText(p)}{next?.phase === p && " · Current"}</span></button></li>)}</ul>
        </Sheet>
      )}
      {sheet === "restart" && next && <Restart db={db} prog={prog} phase={next.phase} onClose={() => { setSheet(null); setPhaseAt(null); }} />}
      {sheet === "delete" && <Ask title={`Delete ${prog.name}?`} text="Workouts you finished stay in your logs." yes="Delete" onClose={() => setSheet(null)} onYes={async () => { await removeProgram(db, id); onBack(); }} />}
      {switchTo && <Ask title={`Switch to ${switchTo.name}?`} text={`${switchTo.name} starts from day 1. Everything you finished stays in your logs.`} yes="Switch" onClose={() => setSwitchTo(null)}
        onYes={async () => { await startPlan(db, prog, switchTo); setPhaseAt(prog.phases.indexOf(switchTo)); setSwitchTo(null); }} />}
    </>
  );
}

/** The shortest run of days that repeats through the whole list. */
function cycleLength(days: string[]) {
  for (let n = 1; n < days.length; n++) if (days.length % n === 0 && days.every((d, i) => d === days[i % n])) return n;
  return days.length;
}

function DayList({ days, done, fixed, nextNumber, onOpen, onMove }: {
  days: ProgramDay[]; done: Set<ProgramDay>; fixed: number; nextNumber: number | null; onOpen: (n: number) => void; onMove: (order: string[]) => void;
}) {
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const move = (from: number, to: number) => {
    if (to < fixed || to >= days.length || from === to) return;
    const order = days.map((d) => d.day?.id ?? REST);
    order.splice(to, 0, ...order.splice(from, 1));
    onMove(order);
  };
  const under = (e: PointerEvent) => {
    const rows = [...(list.current?.children ?? [])];
    const at = rows.findIndex((r) => e.clientY < r.getBoundingClientRect().bottom);
    return Math.max(fixed, at < 0 ? rows.length - 1 : at);
  };
  return (
    <ol className="days" ref={list}>
      {days.map((d, i) => {
        const facts = d.day && dayFacts(d.day);
        const mark = drag && drag.from !== drag.to && drag.to === i ? (drag.to > drag.from ? "drop-after" : "drop-before") : "";
        const tile = <span className="tile">{done.has(d) ? <Icon name="check" /> : <Icon name={d.day ? "lift" : "moon"} />}</span>;
        const about = <span><b>{d.day?.title ?? "Rest Day"}</b><small>Day {d.number}{facts && ` • ${facts.exercises ? `${facts.minutes} mins` : "No exercises yet"}`}{done.has(d) && " • Done"}</small></span>;
        return (
          <li key={d.number} className={`${mark} ${drag?.from === i ? "dragging" : ""}`}>
            {d.day ? <button className="day" aria-current={d.number === nextNumber ? "step" : undefined} onClick={() => onOpen(d.number)}>{tile}{about}</button> : <div className="day">{tile}{about}</div>}
            {i >= fixed && (
              <button className="grip" aria-label={`Move day ${d.number}`}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ from: i, to: i }); }}
                onPointerMove={(e) => { if (drag) setDrag({ ...drag, to: under(e) }); }}
                onPointerUp={() => { if (drag) move(drag.from, drag.to); setDrag(null); }}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => { const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0; if (by) { e.preventDefault(); move(i, i + by); } }}><Icon name="grip" /></button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function WorkoutPage({ db, at, programId, next, onBack, onDone }: { db: LocalDb; at: ProgramDay; programId: string; next: ReturnType<typeof nextUp> | null; onBack: () => void; onDone: () => void }) {
  const day = at.day!;
  const facts = dayFacts(day);
  const [info, setInfo] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"schedule" | "history" | "off" | null>(null);
  const [workout, setWorkout] = useState<Rec<"routine"> | null>(null);
  const [date, setDate] = useState(localDate());
  const [note, setNote] = useState("");
  const past = useLiveQuery(() => db.workouts.filter((w) => w.day_id === day.id && w.finished_at !== null && !w.deleted).sortBy("started_at"), [db, day.id], []);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 4000); return () => clearTimeout(t); }, [note]);
  if (workout) return <Builder db={db} routine={workout} onClose={() => setWorkout(null)} />;
  const isNext = next !== null && !next.done && next.phase === at.phase && next.number === at.number;
  const edit = async () => setWorkout((await all(db, "routine")).find((r) => r.id === day.id) ?? null);
  return (
    <>
      <div className="pagebar"><button className="round" aria-label="Back" onClick={onBack}><Icon name="back" /></button><button className="round text" onClick={edit}>Edit workout</button></div>
      <header className="hero"><p className="muted">{at.phase.name}, week {at.week}, day {at.number}</p><h1>{day.title}</h1><Chips items={facts.muscles} /></header>
      <div className="actions">
        <button onClick={() => setSheet("schedule")}><Icon name="date" />Schedule</button>
        <button onClick={() => setSheet("history")}><Icon name="clock" />History</button>
        <button disabled={!isNext} onClick={() => setSheet("off")}><Icon name="check" />Mark Off</button>
      </div>
      <p role="status" className="muted center">{note}</p>
      <h2>Workout Overview</h2>
      {day.exercises.length === 0 ? <p className="muted">No exercises yet. Tap Edit workout to add them.</p> : (
        <>
          <Stats items={[[facts.exercises, "Exercises"], [facts.sets, "Sets"], [facts.minutes, "Minutes"]]} />
          <ExerciseList exercises={day.exercises} onInfo={setInfo} />
          <h2>Equipment list ({facts.equipment.length})</h2>
          <p className="muted">{facts.equipment.join(", ")}</p>
          {!isNext && <p className="muted">{next ? "This isn't your next day, so it's logged as an extra workout and your program stays where it is." : "Start the program first if you want it to keep track of your days."}</p>}
          <div className="dock"><button className="primary" onClick={async () => startWorkout(db, day, isNext ? programId : null, await setting<Unit>(db, "unit", "lb"))}>Start Workout</button></div>
        </>
      )}
      {info && <ExerciseSheet db={db} id={info} onClose={() => setInfo(null)} />}
      {sheet === "schedule" && (
        <Sheet title="Schedule" onClose={() => setSheet(null)}>
          <label>Day<input type="date" min={localDate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <button className="primary" disabled={!date || date < localDate()} onClick={async () => {
            await save(db, "planned", { title: day.title, programId, level: "Intermediate", dayId: day.id }, date);
            setSheet(null); setNote(`Scheduled for ${nice(date)}`);
          }}>Add to calendar</button>
        </Sheet>
      )}
      {sheet === "history" && (
        <Sheet title={`${day.title} history`} onClose={() => setSheet(null)}>
          {past.length === 0 ? <p className="muted">You haven't done this one yet.</p> : <ol className="plain">{[...past].reverse().map((w) => <li key={w.id}>{nice(w.local_date)}<span>Completed</span></li>)}</ol>}
        </Sheet>
      )}
      {sheet === "off" && <Ask title={`Mark day ${at.number} as done?`} text="It counts as a finished workout without any sets. To undo it, delete it from Workout Logs." yes="Mark Off" onClose={() => setSheet(null)}
        onYes={async () => { await markOff(db, day, programId); await noteFinishedProgram(db); onDone(); }} />}
    </>
  );
}

export const Chips = ({ items }: { items: string[] }) => <ul className="chips">{items.map((m) => <li key={m}>{m}</li>)}</ul>;

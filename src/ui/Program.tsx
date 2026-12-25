import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { type Phase, program } from "../data/programs";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { reorder, REST } from "../lib/ownPrograms";
import { dayFacts, daysDone, finishedInPlan, nextUp, noteFinishedProgram, type ProgramDay, programDays, programLength, span, startPlan } from "../lib/plan";
import { setting } from "../lib/records";
import { markOff, type Plan, startWorkout } from "../lib/session";
import { Ask, Icon, Sheet, Stats } from "./bits";
import { cover, Level, Picture, programCover } from "./Picture";
import { Restart } from "./Restart";
import { moved, useReorder } from "./useReorder";
import { WorkoutView } from "./WorkoutView";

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
  const [sheet, setSheet] = useState<"phase" | "restart" | null>(null);
  const [switchTo, setSwitchTo] = useState<Phase | null>(null);
  if (!state || !prog) return null;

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
  const finishedDays = next ? daysDone(prog, next) : 0;
  const cycle = shown.slice(0, phase.moved ? 7 : cycleLength(phase.schedule));
  const equipment = [...new Set(phase.days.flatMap((d) => dayFacts(d).equipment))];
  return (
    <>
      <div className="pagebar over"><button className="round" aria-label="Back" onClick={onBack}><Icon name="back" /></button>
        {next && <button className="round" aria-label="Restart" onClick={() => setSheet("restart")}><Icon name="restart" /></button>}</div>
      <header className="hero">
        <Picture whole className="wide" exercise={programCover(prog.name, prog.phases.flatMap((p) => p.days))} level={prog.level} />
        <p className="tags"><Level name={prog.level} /><span className="muted">{programLength(prog)}</span></p>
        <h1>{prog.name}</h1>{prog.about && <p className="muted">{prog.about}</p>}
        {next && <div className="progress"><i><b style={{ width: `${(finishedDays / days.length) * 100}%` }} /></i>{finishedDays} of {days.length} days</div>}
        <button className="pill" onClick={() => setSheet("phase")}>{phase.name} ›</button>
      </header>
      <Stats items={[[`${span(perWeek)}x`, "Per week"], [phase.weeks[1] - phase.weeks[0] + 1, "Weeks"], [minutes.length ? span(minutes) : "–", "Minutes"]]} />
      <div className="segments" role="group" aria-label="View">
        {(["Overview", "Program"] as const).map((t) => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === "Program" ? (
        <>
          {phase.moved && <p className="right"><button className="link" onClick={() => void reorder(db, id, phase.source)}>Reset order</button></p>}
          <DayList key={phase.source} days={shown} level={prog.level} done={done} fixed={last + 1} nextNumber={current ? next.number : null} onOpen={(n) => { setSeen(n); window.scrollTo(0, 0); }}
            onMove={(order) => void reorder(db, id, phase.source, order)} />
        </>
      ) : (
        <section>
          <h2>Workout split</h2>
          <ol className="splitdays">{cycle.map((d) => <li key={d.number}>{d.day ? <small>D{d.number}</small> : <Icon name="moon" />}{d.day?.title ?? "Recovery"}</li>)}</ol>
          <h2>Equipment list ({equipment.length})</h2>
          <p className="muted">{equipment.join(", ") || "Shows up once the workouts have exercises."}</p>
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

function DayList({ days, level, done, fixed, nextNumber, onOpen, onMove }: {
  days: ProgramDay[]; level?: string; done: Set<ProgramDay>; fixed: number; nextNumber: number | null; onOpen: (n: number) => void; onMove: (order: string[]) => void;
}) {
  const { list, row, grip } = useReorder<HTMLOListElement>(days.length, fixed, (from, to) => onMove(moved(days.map((d) => d.day?.id ?? REST), from, to)));
  return (
    <ol className="days" ref={list}>
      {days.map((d, i) => {
        const facts = d.day && dayFacts(d.day);
        const about = <span className="about"><small>Day {d.number}{done.has(d) && " • Done"}</small><b>{d.day?.title ?? "Rest Day"}</b>{facts && <small>{facts.exercises ? `${facts.exercises} exercises, ${facts.minutes} mins` : "No exercises yet"}</small>}</span>;
        return (
          <li key={d.number} className={row(i)}>
            {d.day ? (
              <button className="day" aria-current={d.number === nextNumber ? "step" : undefined} onClick={() => onOpen(d.number)}>
                <Picture exercise={cover(d.day)} level={level} />{about}{d.number === nextNumber && <em>Next</em>}
              </button>
            ) : <div className="day"><span className="tile"><Icon name="moon" /></span>{about}</div>}
            {i < fixed ? done.has(d) && <span className="ticked"><Icon name="check" /></span> : <button aria-label={`Move day ${d.number}`} {...grip(i)}><Icon name="grip" /></button>}
          </li>
        );
      })}
    </ol>
  );
}

function WorkoutPage({ db, at, programId, next, onBack, onDone }: { db: LocalDb; at: ProgramDay; programId: string; next: ReturnType<typeof nextUp> | null; onBack: () => void; onDone: () => void }) {
  const day = at.day!;
  const [asking, setAsking] = useState(false);
  const isNext = next !== null && !next.done && next.phase === at.phase && next.number === at.number;
  return (
    <>
      <WorkoutView db={db} day={day} kicker={`${at.phase.name}, week ${at.week}, day ${at.number}`} level={program(programId)?.level} programId={isNext ? programId : null} onBack={onBack}
        planned={{ title: day.title, programId, level: "Intermediate", dayId: day.id }}
        note={isNext ? undefined : next ? "This isn't your next day, so it's logged as an extra workout and your program stays where it is." : "Start the program first if you want it to keep track of your days."}
        action={<button disabled={!isNext} onClick={() => setAsking(true)}><Icon name="check" />Mark Off</button>} />
      {asking && <Ask title={`Mark day ${at.number} as done?`} text="It counts as a finished workout without any sets. To undo it, delete it from Workout Logs." yes="Mark Off" onClose={() => setAsking(false)}
        onYes={async () => { await markOff(db, day, programId); await noteFinishedProgram(db); onDone(); }} />}
    </>
  );
}

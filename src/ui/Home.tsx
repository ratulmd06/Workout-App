import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { program } from "../data/programs";
import { localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { clearDraft, findDraft, resumeDraft } from "../lib/draft";
import { ownPrograms } from "../lib/ownPrograms";
import { dayFacts, endPlan, finishedInPlan, nextUp, plannedDay, type ProgramDay, programDays } from "../lib/plan";
import { onDay, remove, setting } from "../lib/records";
import { type Plan, startWorkout } from "../lib/session";
import { forToday } from "../lib/today";
import { BackupReminder } from "./BackupReminder";
import { WeighReminder } from "./WeighReminder";
import { Ask, Chips, Icon, Sheet, Stats } from "./bits";
import { cover, Level, Picture } from "./Picture";
import { Restart } from "./Restart";
import { Streak } from "./Streak";
import type { GoTo } from "./Train";

export function Home({ db, onOpen, onGo }: { db: LocalDb; onOpen: (id: string, at?: ProgramDay) => void; onGo: GoTo }) {
  const [menu, setMenu] = useState(false);
  const [restart, setRestart] = useState<"phase" | "program" | null>(null);
  const [ending, setEnding] = useState(false);
  const [week, setWeek] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const today = localDate();
  const data = useLiveQuery(async () => {
    const plan = await setting<Plan | null>(db, "plan", null);
    const todays = await onDay(db, "planned", today);
    return {
      plan, todays,
      hasPrograms: (await ownPrograms(db)).length > 0,
      draft: await findDraft(db),
      unit: await setting<Unit>(db, "unit", "lb"),
      trainedToday: await db.workouts.where("local_date").equals(today).filter((w) => w.finished_at !== null && !w.deleted).count() > 0,
      planned: plan ? await finishedInPlan(db, plan) : 0,
    };
  }, [db, today]);
  if (!data) return null;
  const { hasPrograms, draft, plan, planned, unit, todays, trainedToday } = data;
  const prog = plan ? program(plan.programId) : undefined;
  const next = plan && prog ? nextUp(prog, planned) : null;

  const days = prog ? programDays(prog) : [];
  const nextIndex = next ? days.findIndex((d) => d.phase === next.phase && d.number === next.number) : -1;
  const lastWeek = days.at(-1)?.week ?? 1;
  const shownWeek = week ?? next?.week ?? 1;
  const strip = days.filter((d) => d.week === shownWeek);
  const chosen = picked === null ? (shownWeek === next?.week ? days[nextIndex] : strip[0]) : days[picked];
  const turn = (by: number) => { setWeek(shownWeek + by); setPicked(null); };
  const isDone = (d: ProgramDay) => next !== null && d.day !== null && (next.done || days.indexOf(d) < nextIndex);
  const close = (then: () => void) => () => { setMenu(false); then(); };

  return (
    <>
      <div className="homebar">
        {prog && next ? <button className="link" onClick={() => onOpen(prog.id)}><b>{prog.name} ›</b><span>{next.phase.name}, week {next.week}</span></button> : <b>Workout</b>}
        <button className="round" aria-label="Menu" onClick={() => setMenu(true)}><Icon name="menu" /></button>
      </div>
      <Streak db={db} />
      <WeighReminder db={db} />
      <BackupReminder db={db} />
      {draft && (
        <section>
          <h1>Unfinished: {draft.workout.title}</h1>
          <p className="muted">{draft.sets.filter((s) => s.done_at).length} of {draft.sets.length} sets logged.</p>
          <button className="primary" onClick={() => resumeDraft(db, draft)}>Continue workout</button>
          <button className="link" onClick={() => clearDraft(db, draft.workout.id)}>Don't continue it</button>
        </section>
      )}
      {!trainedToday && todays.map((p) => (
        <section key={p.id}>
          <h1>Scheduled today: {p.data.title}</h1>
          <button className="primary" onClick={async () => {
            const found = await plannedDay(db, p.data);
            if (found) await startWorkout(db, found.day, found.programId, unit);
            else await remove(db, p.id);
          }}>Start Workout</button>
        </section>
      ))}
      {next && prog ? (
        <>
          <div className="weeknav"><button aria-label="Week before" disabled={shownWeek <= 1} onClick={() => turn(-1)}>‹</button><b>Week {shownWeek}</b><button aria-label="Week after" disabled={shownWeek >= lastWeek} onClick={() => turn(1)}>›</button></div>
          <ol className="strip">
            {strip.map((d) => (
              <li key={`${d.phase.name}-${d.number}`}><button aria-pressed={d === chosen} aria-label={`Day ${d.number}, ${d.day?.title ?? "rest"}${isDone(d) ? ", done" : ""}`} onClick={() => { setWeek(shownWeek); setPicked(days.indexOf(d)); }}>
                <small>Day</small>{isDone(d) ? <Icon name="check" /> : d.day ? <b>{d.number}</b> : <Icon name="moon" />}</button></li>
            ))}
          </ol>
          {next.done && picked === null && week === null ? (
            <section className="today"><h1>Program complete</h1><p className="muted">Every day of {prog.name} is done.</p><button className="primary" onClick={() => onGo("programs")}>Pick the next program</button></section>
          ) : chosen && <Today db={db} at={chosen} level={prog.level} isNext={!next.done && days.indexOf(chosen) === nextIndex} onView={() => onOpen(prog.id, chosen)} onStart={() => startWorkout(db, next.day, prog.id, unit)} />}
        </>
      ) : (
        <section>
          <h1>{hasPrograms ? "Pick a program" : "No programs yet"}</h1>
          <p className="muted">{hasPrograms ? "Your next workout will show up here." : "Bring back a backup that has programs under More, or start with an on-demand workout."}</p>
          <button className="primary" onClick={() => onGo("programs")}>Explore Programs</button>
        </section>
      )}
      {menu && (
        <Sheet title="Menu" side onClose={() => setMenu(false)}>
          <ul className="rows">
            <li><button onClick={close(() => onGo("programs"))}><b>Structured programs</b></button></li>
            <li><button onClick={close(() => onGo("ondemand"))}><b>On demand</b></button></li>
            <li><button onClick={close(() => onGo("logs"))}><b>Workout logs</b></button></li>
            <li><button onClick={close(() => onGo("calendar"))}><b>Calendar</b></button></li>
            {prog && next && (
              <>
                <li><button onClick={close(() => onOpen(prog.id))}><b>Workout schedule</b><span>Every day of {prog.name}</span></button></li>
                <li><button onClick={close(() => setRestart("phase"))}><b>Restart phase</b><span>Back to day 1 of {next.phase.name}</span></button></li>
                <li><button onClick={close(() => setRestart("program"))}><b>Restart program</b><span>Back to day 1 of {prog.name}</span></button></li>
                <li><button className="danger" onClick={close(() => setEnding(true))}><b>End program</b><span>Your workouts and logs stay</span></button></li>
              </>
            )}
          </ul>
        </Sheet>
      )}
      {ending && prog && <Ask title={`End ${prog.name}?`} text="You leave this program. Every workout you did and all your logs stay. If you start it again, it begins at day 1." yes="End program" danger onClose={() => setEnding(false)}
        onYes={async () => { await endPlan(db); setEnding(false); setWeek(null); setPicked(null); }} />}
      {restart && prog && next && <Restart db={db} prog={prog} phase={next.phase} what={restart} onClose={() => { setRestart(null); setWeek(null); setPicked(null); }} />}
    </>
  );
}

function Today({ db, at, level, isNext, onView, onStart }: { db: LocalDb; at: ProgramDay; level?: string; isNext: boolean; onView: () => void; onStart: () => void }) {
  const today = useLiveQuery(async () => at.day && forToday(db, at.day), [db, at.day]);
  if (!at.day) return <section className="today"><div className="art"><Icon name="moon" /></div><h1>Rest Day</h1><p className="muted">Day {at.number}. Nothing to log.</p></section>;
  const facts = dayFacts(today?.day.id === at.day.id ? today.day : at.day);
  return (
    <section className="today" aria-label="Workout of the day">
      <Picture whole className="wide" exercise={cover(at.day)} level={level}><Level name={level} /></Picture>
      <h1>{at.day.title}</h1>
      <Chips items={facts.muscles} />
      {facts.exercises ? <Stats items={[[facts.exercises, "Exercises"], [facts.sets, "Sets"], [facts.minutes, "Minutes"]]} /> : <p className="muted">No exercises yet.</p>}
      <div className="pair"><button onClick={onView}>View workout</button>{isNext && <button className="primary" disabled={!facts.exercises} onClick={onStart}>Start Day {at.number}</button>}</div>
    </section>
  );
}

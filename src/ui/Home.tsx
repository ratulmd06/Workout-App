import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { program } from "../data/programs";
import { localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Me } from "../lib/cloud";
import type { Unit } from "../lib/metrics";
import { clearDraft, findDraft, resumeDraft } from "../lib/draft";
import { ownPrograms } from "../lib/ownPrograms";
import { dayFacts, finishedInPlan, nextUp, plannedDay, type ProgramDay, programDays } from "../lib/plan";
import { onDay, remove, setting } from "../lib/records";
import { type Plan, startWorkout } from "../lib/session";
import { sharedStreak } from "../lib/streak";
import type { SharedInfo } from "../lib/sync";
import { Chips, Icon, Sheet, Stats } from "./bits";
import { Restart } from "./Restart";
import type { GoTo } from "./Train";

export function Home({ db, onOpen, onGo }: { db: LocalDb; onOpen: (id: string, at?: ProgramDay) => void; onGo: GoTo }) {
  const [menu, setMenu] = useState(false);
  const [restart, setRestart] = useState<"phase" | "program" | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const today = localDate();
  const monday = weekStart(today);
  const data = useLiveQuery(async () => {
    const plan = await setting<Plan | null>(db, "plan", null);
    const shared = await db.get<SharedInfo>("shared", { weeks: [], partner: null });
    const done = await db.workouts.filter((w) => w.finished_at !== null && !w.deleted).toArray();
    const todays = await onDay(db, "planned", today);
    return {
      plan, shared, todays,
      hasPrograms: (await ownPrograms(db)).length > 0,
      draft: await findDraft(db),
      goal: (await db.get<Me>("me", { name: "", goal: 4 })).goal,
      unit: await setting<Unit>(db, "unit", "lb"),
      trainedToday: done.some((w) => w.local_date === today),
      thisWeek: done.filter((w) => w.local_date >= monday).length,
      planned: plan ? await finishedInPlan(db, plan) : 0,
    };
  }, [db, monday, today]);
  if (!data) return null;
  const { hasPrograms, draft, plan, shared, thisWeek, planned, goal, unit, todays, trainedToday } = data;
  // This phone knows my own week before the server does.
  const weeks = shared.weeks.map((w) => w.week_start === monday ? { ...w, me_hit: w.me_hit || thisWeek >= goal } : w);
  const streak = sharedStreak(weeks, monday);
  const partner = shared.partner ?? "Your partner";
  const prog = plan ? program(plan.programId) : undefined;
  const next = plan && prog ? nextUp(prog, planned) : null;

  const left = Math.max(0, goal - thisWeek);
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
        {prog && next ? <button className="link" onClick={() => onOpen(prog.id)}><b>{prog.name} ›</b><span>{next.phase.name}</span></button> : <b>Workout</b>}
        <button className="round" aria-label="Menu" onClick={() => setMenu(true)}><Icon name="menu" /></button>
      </div>
      <section className="streak" aria-label="Shared streak">
        <p className="split"><b>{streak.current} {streak.current === 1 ? "week" : "weeks"} together</b><span className="muted">{partner}: {streak.week.partner_hit ? "goal hit" : "not there yet"}</span></p>
        <p className="muted">You: {Math.min(thisWeek, goal)} of {goal} workouts. {left === 0 ? "Goal hit." : `${left} more to go.`}</p>
        <div className="weekbar" role="img" aria-label={`${Math.min(thisWeek, goal)} of ${goal} workouts this week`}>{Array.from({ length: goal }, (_, i) => <i key={i} className={i < thisWeek ? "on" : ""} />)}</div>
        <p className="muted">Best {streak.longest}. {streak.freezes} {streak.freezes === 1 ? "freeze" : "freezes"} left for a missed week.</p>
      </section>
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
          ) : chosen && <Today at={chosen} isNext={!next.done && days.indexOf(chosen) === nextIndex} onView={() => onOpen(prog.id, chosen)} onStart={() => startWorkout(db, next.day, prog.id, unit)} />}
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
              </>
            )}
          </ul>
        </Sheet>
      )}
      {restart && prog && next && <Restart db={db} prog={prog} phase={next.phase} what={restart} onClose={() => { setRestart(null); setWeek(null); setPicked(null); }} />}
    </>
  );
}

function Today({ at, isNext, onView, onStart }: { at: ProgramDay; isNext: boolean; onView: () => void; onStart: () => void }) {
  if (!at.day) return <section className="today"><div className="art"><Icon name="moon" /></div><h1>Rest Day</h1><p className="muted">Day {at.number}. Nothing to log.</p></section>;
  const facts = dayFacts(at.day);
  return (
    <section className="today" aria-label="Workout of the day">
      <div className="art"><Icon name="lift" /></div>
      <h1>{at.day.title}</h1>
      <Chips items={facts.muscles} />
      {facts.exercises ? <Stats items={[[facts.exercises, "Exercises"], [facts.sets, "Sets"], [facts.minutes, "Minutes"]]} /> : <p className="muted">No exercises yet.</p>}
      <div className="pair"><button onClick={onView}>View workout</button>{isNext && <button className="primary" disabled={!facts.exercises} onClick={onStart}>Start Day {at.number}</button>}</div>
    </section>
  );
}

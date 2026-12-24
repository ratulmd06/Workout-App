import { useLiveQuery } from "dexie-react-hooks";
import { exercise } from "../data/exercises";
import { program } from "../data/programs";
import { localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { nextUp } from "../lib/plan";
import { type Plan, startWorkout } from "../lib/session";
import { sharedStreak } from "../lib/streak";
import type { SharedInfo } from "../lib/sync";

const GOAL = 4;

export function Home({ db, onBrowse }: { db: LocalDb; onBrowse: () => void }) {
  const monday = weekStart(localDate());
  const data = useLiveQuery(async () => {
    const plan = await db.get<Plan | null>("plan", null);
    const shared = await db.get<SharedInfo>("shared", { weeks: [], partner: null });
    const done = await db.workouts.filter((w) => w.finished_at !== null && !w.deleted).toArray();
    return {
      plan, shared,
      thisWeek: done.filter((w) => w.local_date >= monday).length,
      planned: plan ? done.filter((w) => w.program_id === plan.programId && w.finished_at! >= plan.startedOn).length : 0,
    };
  }, [db, monday]);
  if (!data) return null;
  const { plan, shared, thisWeek, planned } = data;
  // This phone knows my own week before the server does.
  const weeks = shared.weeks.map((w) => w.week_start === monday ? { ...w, me_hit: w.me_hit || thisWeek >= GOAL } : w);
  const streak = sharedStreak(weeks, monday);
  const partner = shared.partner ?? "Your partner";
  const prog = plan ? program(plan.programId) : undefined;
  const next = plan && prog ? nextUp(prog, plan, planned) : null;

  return (
    <>
      <section className="streak" aria-label="Shared streak">
        <p className="count"><strong>{streak.current}</strong> {streak.current === 1 ? "week" : "weeks"} together</p>
        <ul>
          <li><Mark on={streak.week.me_hit || thisWeek >= GOAL} /> You: {Math.min(thisWeek, GOAL)} of {GOAL} workouts</li>
          <li><Mark on={streak.week.partner_hit} /> {partner}: {streak.week.partner_hit ? "goal hit" : "not there yet"}</li>
        </ul>
        <p className="muted">Best {streak.longest}. {streak.freezes} {streak.freezes === 1 ? "freeze" : "freezes"} left for a missed week.</p>
      </section>
      {next && prog && plan ? (
        <section>
          <h1>{next.done ? "Program complete" : next.day.title}</h1>
          <p className="muted">{prog.name}, {plan.level}. Week {next.week} of {prog.weeks}. {next.phase.focus}</p>
          {next.done ? <button className="primary" onClick={onBrowse}>Pick the next program</button> : (
            <>
              <button className="primary" onClick={() => startWorkout(db, next.day, prog.id, "lb")}>Start workout</button>
              <ol className="plain">
                {next.day.exercises.map((e, i) => <li key={i}><b>{e.series}</b> {exercise(e.exerciseId).name}<span>{e.sets.length} sets</span></li>)}
              </ol>
            </>
          )}
        </section>
      ) : (
        <section>
          <h1>Pick a program</h1>
          <p className="muted">Your next workout will show up here.</p>
          <button className="primary" onClick={onBrowse}>Browse programs</button>
        </section>
      )}
    </>
  );
}

const Mark = ({ on }: { on: boolean }) => <span className={on ? "mark on" : "mark"} aria-hidden="true">{on ? "✓" : ""}</span>;

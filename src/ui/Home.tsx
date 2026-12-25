import { useLiveQuery } from "dexie-react-hooks";
import { exerciseName } from "../data/exercises";
import { program, roundName } from "../data/programs";
import { localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Me } from "../lib/cloud";
import type { Unit } from "../lib/metrics";
import { clearDraft, findDraft, resumeDraft } from "../lib/draft";
import { ownPrograms } from "../lib/ownPrograms";
import { finishedInPlan, nextUp, plannedDay } from "../lib/plan";
import { onDay, remove, setting } from "../lib/records";
import { type Plan, startWorkout } from "../lib/session";
import { sharedStreak } from "../lib/streak";
import type { SharedInfo } from "../lib/sync";

export function Home({ db, onBrowse }: { db: LocalDb; onBrowse: () => void }) {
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
  const next = plan && prog ? nextUp(prog, plan, planned) : null;

  return (
    <>
      <section className="streak" aria-label="Shared streak">
        <p className="count"><strong>{streak.current}</strong> {streak.current === 1 ? "week" : "weeks"} together</p>
        <ul>
          <li><Mark on={streak.week.me_hit || thisWeek >= goal} /> You: {Math.min(thisWeek, goal)} of {goal} workouts</li>
          <li><Mark on={streak.week.partner_hit} /> {partner}: {streak.week.partner_hit ? "goal hit" : "not there yet"}</li>
        </ul>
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
            const phase = next && next.phase.name === "Phase 2" ? 1 : 0;
            const found = await plannedDay(db, p.data, phase);
            if (found) await startWorkout(db, found.day, found.programId, unit);
            else await remove(db, p.id);
          }}>Start Workout</button>
        </section>
      ))}
      {next && prog && plan ? (
        <section>
          <h1>{next.done ? "Program complete" : next.day.title}</h1>
          <p className="muted">{prog.name}. {roundName(prog)} {next.week} of {prog.weeks}. {next.phase.focus}</p>
          {next.done ? <button className="primary" onClick={onBrowse}>Pick the next program</button> : (
            <>
              <button className="primary" onClick={() => startWorkout(db, next.day, prog.id, unit)}>Start Workout</button>
              <ol className="plain">
                {next.day.exercises.map((e, i) => <li key={i}><b>{e.series}</b> {exerciseName(e.exerciseId)}<span>{e.sets.length} sets</span></li>)}
              </ol>
            </>
          )}
        </section>
      ) : (
        <section>
          <h1>{hasPrograms ? "Pick a program" : "No programs yet"}</h1>
          <p className="muted">{hasPrograms ? "Your next workout will show up here." : "Build one from your own workouts and your next workout will show up here."}</p>
          <button className="primary" onClick={onBrowse}>Explore Programs</button>
        </section>
      )}
    </>
  );
}

const Mark = ({ on }: { on: boolean }) => <span className={on ? "mark on" : "mark"} aria-hidden="true">{on ? "✓" : ""}</span>;

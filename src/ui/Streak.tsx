import { useLiveQuery } from "dexie-react-hooks";
import type { Me } from "../lib/cloud";
import { localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { sharedStreak } from "../lib/streak";
import type { SharedInfo } from "../lib/sync";

export function useStreak(db: LocalDb) {
  const monday = weekStart(localDate());
  return useLiveQuery(async () => {
    const shared = await db.get<SharedInfo>("shared", { weeks: [], partner: null });
    const { goal } = await db.get<Me>("me", { name: "", goal: 4 });
    const thisWeek = await db.workouts.where("local_date").aboveOrEqual(monday).filter((w) => w.finished_at !== null && !w.deleted).count();
    // This phone knows my own week before the server does.
    const weeks = shared.weeks.map((w) => w.week_start === monday ? { ...w, me_hit: w.me_hit || thisWeek >= goal } : w);
    return { goal, thisWeek, partner: shared.partner ?? "Your partner", streak: sharedStreak(weeks, monday) };
  }, [db, monday]);
}

export function Streak({ db }: { db: LocalDb }) {
  const data = useStreak(db);
  if (!data) return null;
  const { goal, thisWeek, partner, streak } = data;
  const left = Math.max(0, goal - thisWeek);
  return (
    <section className="streak" aria-label="Shared streak">
      <p className="split"><b>{streak.current} {streak.current === 1 ? "week" : "weeks"} together</b><span className={streak.week.partner_hit ? "good" : "muted"}>{partner}: {streak.week.partner_hit ? "goal hit" : "not there yet"}</span></p>
      <p className="muted">You: {Math.min(thisWeek, goal)} of {goal} workouts. {left === 0 ? "Goal hit." : `${left} more to go.`}</p>
      <div className="weekbar" role="img" aria-label={`${Math.min(thisWeek, goal)} of ${goal} workouts this week`}>{Array.from({ length: goal }, (_, i) => <i key={i} className={i < thisWeek ? "on" : ""} />)}</div>
      <p className="muted">Best {streak.longest}. {streak.freezes} {streak.freezes === 1 ? "freeze" : "freezes"} left for a missed week.</p>
    </section>
  );
}

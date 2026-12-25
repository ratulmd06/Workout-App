import { isLift } from "../data/programs";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { exerciseName } from "../data/exercises";
import { addDays, byTime, localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { best, type Unit } from "../lib/metrics";
import { goodWeight } from "../lib/profile";
import { all, type Rec, remove, save, setting } from "../lib/records";
import type { Me } from "../lib/cloud";
import { facts, groupBy, MEDALS, show, toLift, type Top, topLifts, xp } from "../lib/stats";
import { Choice, nice, num, Sheet } from "./bits";
import { Chart } from "./Chart";
import { Picture } from "./Picture";

const RANGES = [["7", "1W"], ["30", "1M"], ["91", "3M"], ["182", "6M"], ["365", "1Y"], ["all", "All"]] as const;
type Range = (typeof RANGES)[number][0];

export function useFacts(db: LocalDb) {
  return useLiveQuery(async () => {
    // Read first, then filter: a filter inside the database goes row by row, which takes seconds after a few years.
    const workouts = (await db.workouts.toArray()).filter((w) => w.finished_at !== null && !w.deleted);
    const live = new Set(workouts.map((w) => w.id));
    const sets = (await db.sets.toArray()).filter((s) => s.done_at !== null && !s.deleted && live.has(s.workout_id));
    const weighs = (await all(db, "weigh")).sort((a, b) => byTime(a.data.at, b.data.at));
    const me = await db.get<Me>("me", { name: "", goal: 4 });
    const programs = (await setting<string[]>(db, "finishedPrograms", [])).length;
    const routines = (await all(db, "routine")).filter((r) => !r.data.onDemand).length;
    return { workouts, sets, weighs, unit: await setting<Unit>(db, "unit", "lb"),
      facts: facts(workouts, sets, weighs.map((w) => w.day!), me.goal, programs, routines) };
  }, [db]);
}

type Data = NonNullable<ReturnType<typeof useFacts>>;
/** Every weigh-in, as a chart and a list. */
export function Weight({ db, data: { weighs, unit }, onWeigh }: { db: LocalDb; data: Data; onWeigh: () => void }) {
  const [range, setRange] = useState<Range>("91");
  const from = range === "all" ? "" : addDays(localDate(), -Number(range));
  const shown = weighs.filter((w) => w.day! >= from);
  const w = (r: Rec<"weigh">) => show(r.data.weight, r.data.unit, unit);
  const change = shown.length > 1 ? Math.round((w(shown.at(-1)!) - w(shown[0])) * 10) / 10 : 0;
  return (
    <section>
      <div className="split"><h1>Bodyweight</h1><button onClick={onWeigh}>Weigh In</button></div>
      {weighs.length === 0 ? <p className="muted">Your chart starts with the first weigh-in.</p> : (
        <>
          <p className="big">{w(weighs.at(-1)!)} <small>{unit}, {nice(weighs.at(-1)!.day!)}</small></p>
          <Choice label="Range" value={range} onChange={setRange} options={RANGES} />
          <Chart label="Body weight" unit={unit} points={shown.map((r) => ({ day: r.day!, value: w(r) }))} />
          {shown.length > 1 && <p className="muted">{change === 0 ? "No change" : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} ${unit}`} since {nice(shown[0].day!)}</p>}
          <h2>Entries</h2>
          <ol className="plain">{[...weighs].reverse().map((r) => <li key={r.id}>{nice(r.day!)}<span>{w(r)} {unit}</span>
            <button className="link danger" aria-label={`Delete weigh-in of ${nice(r.day!)}`} onClick={() => remove(db, r.id)}>Delete</button></li>)}</ol>
        </>
      )}
    </section>
  );
}

/** The estimated 1-rep max of one lift over time, and the best of every lift. */
export function Records({ data: { workouts, sets, unit }, start }: { data: Data; /** The lift to open with. */ start?: string }) {
  const [lift, setLift] = useState(start);
  const tops = topLifts(workouts, sets, unit);
  const chosen = lift ?? tops[0]?.exerciseId;
  const dayOf = new Map(workouts.map((x) => [x.id, x.local_date]));
  const own = sets.filter((s) => s.exercise_id === chosen && isLift(s));
  const maxes = [...groupBy(own, (s) => dayOf.get(s.workout_id)!)].sort(([a], [b]) => byTime(a, b))
    .map(([day, rows]) => ({ day, value: Math.round(best(rows.map(toLift), unit).estMax) })).filter((p) => p.value > 0);
  const record = best(own.map(toLift), unit);
  return (
    <section>
      <h1>Personal Records</h1>
      {!chosen ? <p className="muted">Log a workout to see your estimated 1-rep max.</p> : (
        <>
          <select aria-label="Exercise" value={chosen} onChange={(e) => setLift(e.target.value)}>
            {tops.map((t) => [t.exerciseId, exerciseName(t.exerciseId)]).sort(([, a], [, b]) => a.localeCompare(b)).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <Chart label={`Estimated 1-rep max, ${exerciseName(chosen)}`} unit={unit} points={maxes} />
          <p className="muted">Best estimated 1-rep max {Math.round(record.estMax)} {unit}. Heaviest lift {Math.round(record.heaviest * 10) / 10} {unit}.</p>
          <h2>All lifts, newest record first</h2>
          <TopList tops={tops} unit={unit} onPick={(id) => { setLift(id); window.scrollTo(0, 0); }} />
        </>
      )}
    </section>
  );
}
export const TopList = ({ tops, unit, onPick }: { tops: Top[]; unit: Unit; onPick: (id: string) => void }) => (
  <ul className="tops">{tops.map((t) => (
    <li key={t.exerciseId}><button onClick={() => onPick(t.exerciseId)}>
      <Picture exercise={t.exerciseId} />
      <span className="about"><b>{exerciseName(t.exerciseId)}</b><small>{t.gain === null ? "First logged" : `Up ${Math.round(t.gain * 10) / 10} ${unit}`}, {nice(t.day, { month: "short", day: "numeric" })}</small></span>
      <strong>{Math.round(t.estMax)} {unit}</strong>
    </button></li>
  ))}</ul>
);

export function WeighIn({ db, unit, onClose }: { db: LocalDb; unit: Unit; onClose: () => void }) {
  const today = localDate();
  const [text, setText] = useState("");
  const [day, setDay] = useState(today);
  const n = num(text);
  const ok = goodWeight(n) && day !== "" && day <= today;
  return (
    <Sheet title="Weigh in" onClose={onClose}>
      <form onSubmit={async (e) => {
        e.preventDefault();
        if (!ok) return;
        await save(db, "weigh", { weight: n, unit, at: day === today ? new Date().toISOString() : `${day}T12:00:00.000Z` }, day);
        onClose();
      }}>
        <div className="pair"><label>Weight ({unit})<input inputMode="decimal" autoFocus value={text} onChange={(e) => setText(e.target.value)} /></label>
          <label>Day<input type="date" max={today} value={day} onChange={(e) => setDay(e.target.value)} /></label></div>
        <button className="primary" disabled={!ok}>Log weight</button>
      </form>
    </Sheet>
  );
}

export function Medals({ db }: { db: LocalDb }) {
  const data = useFacts(db);
  if (!data) return null;
  const f = data.facts;
  return (
    <section>
      <h1>Achievements</h1>
      <p className="muted">{xp(f).toLocaleString()} XP. {MEDALS.filter((m) => m.have(f) >= m.need).length} of {MEDALS.length} medals</p>
      <ul className="medals">
        {MEDALS.map((m) => {
          const have = Math.min(m.have(f), m.need);
          return <li key={m.id} className={have >= m.need ? "won" : ""}><b>{m.name}</b><span>{m.how}</span>
            <small>{have >= m.need ? `Earned, ${m.xp} XP` : `${Math.floor(have).toLocaleString()} of ${m.need.toLocaleString()}, ${m.xp} XP`}</small></li>;
        })}
      </ul>
    </section>
  );
}

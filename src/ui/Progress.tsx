import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { exerciseName } from "../data/exercises";
import { addDays, localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { best, type Unit } from "../lib/metrics";
import { all, type Rec, remove, save, setting } from "../lib/records";
import type { Me } from "../lib/cloud";
import { facts, MEDALS, show, toLift, xp } from "../lib/stats";
import { Choice, nice, num, Sheet } from "./bits";
import { Chart } from "./Chart";

const RANGES = [["7", "1W"], ["30", "1M"], ["91", "3M"], ["182", "6M"], ["365", "1Y"], ["all", "All"]] as const;
type Range = (typeof RANGES)[number][0];

export function Progress({ db }: { db: LocalDb }) { return <Overview db={db} />; }

export function useFacts(db: LocalDb) {
  return useLiveQuery(async () => {
    const workouts = await db.workouts.filter((w) => w.finished_at !== null && !w.deleted).toArray();
    const live = new Set(workouts.map((w) => w.id));
    const sets = await db.sets.filter((s) => s.done_at !== null && !s.deleted && live.has(s.workout_id)).toArray();
    const foods = (await all(db, "food")).map((f) => f.day!);
    const weighs = (await all(db, "weigh")).sort((a, b) => a.data.at.localeCompare(b.data.at));
    const me = await db.get<Me>("me", { name: "", goal: 4 });
    const programs = (await setting<string[]>(db, "finishedPrograms", [])).length;
    const routines = (await all(db, "routine")).length;
    return { workouts, sets, foods, weighs, unit: await setting<Unit>(db, "unit", "lb"),
      facts: facts(workouts, sets, foods, weighs.map((w) => w.day!), me.goal, programs, routines) };
  }, [db]);
}

function Overview({ db }: { db: LocalDb }) {
  const data = useFacts(db);
  const [range, setRange] = useState<Range>("91");
  const [weighing, setWeighing] = useState(false);
  const [lift, setLift] = useState("");
  const today = localDate();
  if (!data) return null;
  const { workouts, sets, foods, weighs, unit, facts: f } = data;
  const from = range === "all" ? "" : addDays(today, -Number(range));
  const shown = weighs.filter((w) => w.day! >= from);
  const w = (r: Rec<"weigh">) => show(r.data.weight, r.data.unit, unit);
  const change = shown.length > 1 ? Math.round((w(shown.at(-1)!) - w(shown[0])) * 10) / 10 : 0;
  const lifts = [...new Set(sets.filter((s) => s.set_type !== "WRM").map((s) => s.exercise_id))].sort((a, b) => exerciseName(a).localeCompare(exerciseName(b)));
  const chosen = lift || lifts[0];
  const dayOf = new Map(workouts.map((x) => [x.id, x.local_date]));
  const perDay = new Map<string, typeof sets>();
  for (const s of sets) if (s.exercise_id === chosen && s.set_type !== "WRM") perDay.set(dayOf.get(s.workout_id)!, [...(perDay.get(dayOf.get(s.workout_id)!) ?? []), s]);
  const maxes = [...perDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, rows]) => ({ day, value: Math.round(best(rows.map(toLift), unit).estMax) })).filter((p) => p.value > 0);
  const record = best(sets.filter((s) => s.exercise_id === chosen && s.set_type !== "WRM").map(toLift), unit);
  const month = workouts.filter((x) => x.local_date > addDays(today, -30));
  return (
    <>
      <section>
        <div className="split"><h1>Bodyweight</h1><button onClick={() => setWeighing(true)}>Weigh In</button></div>
        {weighs.length === 0 ? <p className="muted">Your chart starts with the first weigh-in.</p> : (
          <>
            <p className="big">{w(weighs.at(-1)!)} <small>{unit}, {nice(weighs.at(-1)!.day!)}</small></p>
            <Choice label="Range" value={range} onChange={setRange} options={RANGES} />
            <Chart label="Body weight" unit={unit} points={shown.map((r) => ({ day: r.day!, value: w(r) }))} />
            {shown.length > 1 && <p className="muted">{change === 0 ? "No change" : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} ${unit}`} since {nice(shown[0].day!)}</p>}
            <details><summary>Entries</summary><ol className="plain">{[...weighs].reverse().map((r) => <li key={r.id}>{nice(r.day!)}<span>{w(r)} {unit}</span>
              <button className="link danger" aria-label={`Delete weigh-in of ${nice(r.day!)}`} onClick={() => remove(db, r.id)}>Delete</button></li>)}</ol></details>
          </>
        )}
      </section>
      <section>
        <h1>Habits</h1>
        <Dots name="Workouts Completed" days={workouts.map((x) => x.local_date)} today={today} />
        <Dots name="Food Logged" days={foods} today={today} />
        <Dots name="Weigh-Ins" days={weighs.map((r) => r.day!)} today={today} />
      </section>
      <section>
        <h1>Personal Records</h1>
        {lifts.length === 0 ? <p className="muted">Log a workout to see your estimated 1-rep max.</p> : (
          <>
            <select aria-label="Exercise" value={chosen} onChange={(e) => setLift(e.target.value)}>{lifts.map((l) => <option key={l} value={l}>{exerciseName(l)}</option>)}</select>
            <Chart label={`Estimated 1-rep max, ${exerciseName(chosen)}`} unit={unit} points={maxes} />
            <p className="muted">Best estimated 1-rep max {Math.round(record.estMax)} {unit}. Heaviest lift {Math.round(record.heaviest * 10) / 10} {unit}.</p>
          </>
        )}
      </section>
      <section>
        <h1>Lifetime Stats</h1>
        <dl className="totals">
          <div><dt>Workouts Completed</dt><dd>{f.workouts}</dd></div>
          <div><dt>Total Volume, {unit}</dt><dd>{Math.round(show(f.volumeLb, "lb", unit)).toLocaleString()}</dd></div>
          <div><dt>Time Trained, hours</dt><dd>{Math.round(f.seconds / 360) / 10}</dd></div>
          <div><dt>Avg Workouts a week, last 30 days</dt><dd>{Math.round((month.length / 30) * 70) / 10}</dd></div>
          <div><dt>Days with Food Logged</dt><dd>{f.foodDays}</dd></div>
          <div><dt>Programs Completed</dt><dd>{f.programs}</dd></div>
        </dl>
      </section>
      {weighing && <WeighIn db={db} unit={unit} onClose={() => setWeighing(false)} />}
    </>
  );
}

export function WeighIn({ db, unit, onClose }: { db: LocalDb; unit: Unit; onClose: () => void }) {
  const today = localDate();
  const [text, setText] = useState("");
  const [day, setDay] = useState(today);
  const n = num(text);
  const ok = n !== null && n >= 20 && n <= 1500 && day !== "" && day <= today;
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

function Dots({ name, days, today }: { name: string; days: string[]; today: string }) {
  const set = new Set(days);
  const list = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
  const n = list.filter((d) => set.has(d)).length;
  return <div className="dots"><p>{name}<span>{n} of 30 days</span></p><div role="img" aria-label={`${name}: ${n} of the last 30 days`}>{list.map((d) => <i key={d} className={set.has(d) ? "on" : ""} title={nice(d)} />)}</div></div>;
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

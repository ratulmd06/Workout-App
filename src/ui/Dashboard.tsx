import { useLiveQuery } from "dexie-react-hooks";
import { type ReactNode, useState } from "react";
import { exerciseInfo } from "../data/exercises";
import { program } from "../data/programs";
import { arranged, type Layout, type Part, PARTS, START } from "../lib/dashboard";
import { addDays, localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { daysDone, finishedInPlan, nextUp, programDays } from "../lib/plan";
import { setSetting, setting } from "../lib/records";
import type { Plan } from "../lib/session";
import { MEDALS, setsPerMuscle, show, topLifts, xp } from "../lib/stats";
import { Icon, nice } from "./bits";
import { cover, Level, Picture } from "./Picture";
import { Medals, Records, TopList, useFacts, WeighIn, Weight } from "./Progress";
import { Streak, useStreak } from "./Streak";
import { moved, useReorder } from "./useReorder";

type Page = "home" | "customize" | "weight" | "records" | "medals";
type Data = NonNullable<ReturnType<typeof useFacts>>;

export function Dashboard({ db, onProgram }: { db: LocalDb; onProgram: () => void }) {
  const data = useFacts(db);
  const layout = useLiveQuery(() => setting<Layout>(db, "dashboard", START), [db]);
  const [page, setPage] = useState<Page>("home");
  const [lift, setLift] = useState<string>();
  const [weighing, setWeighing] = useState(false);
  if (!data || !layout) return null;
  const go = (to: Page) => { setPage(to); window.scrollTo(0, 0); };
  const seeAll = (to: Page, what: string) => <button className="link all" aria-label={`See all: ${what}`} onClick={() => { setLift(undefined); go(to); }}>See all</button>;
  const weigh = () => setWeighing(true);
  const parts: Record<Part, () => ReactNode> = {
    program: () => <ActiveProgram db={db} onOpen={onProgram} />,
    streak: () => <Streak db={db} />,
    weight: () => <Bodyweight data={data} more={seeAll("weight", "Bodyweight")} onWeigh={weigh} />,
    habits: () => <Habits data={data} />,
    records: () => {
      const tops = topLifts(data.workouts, data.sets, data.unit);
      return (
        <Card title="Personal Records" more={tops.length > 0 && seeAll("records", "Personal Records")}>
          <p className="muted">{tops.length ? "Your newest, as an estimated 1-rep max" : "Log a workout to see your estimated 1-rep max."}</p>
          <TopList tops={tops.slice(0, 3)} unit={data.unit} onPick={(id) => { setLift(id); go("records"); }} />
        </Card>
      );
    },
    muscles: () => <Muscles data={data} />,
    lifetime: () => <Lifetime db={db} data={data} />,
    medals: () => <MedalCard data={data} more={seeAll("medals", "Achievements")} />,
  };
  return (
    <>
      {page === "customize" ? <Customize db={db} layout={layout} onDone={() => go("home")} /> : page === "home" ? (
        <div className="dashboard">
          <div className="split"><h1>Dashboard</h1><button className="pill" onClick={() => go("customize")}><Icon name="sliders" />Customize</button></div>
          {arranged(layout).filter((id) => !layout.off.includes(id)).map((id) => <div key={id}>{parts[id]()}</div>)}
        </div>
      ) : (
        <>
          <button className="link back" onClick={() => go("home")}>‹ Dashboard</button>
          {page === "weight" && <Weight db={db} data={data} onWeigh={weigh} />}
          {page === "records" && <Records data={data} start={lift} />}
          {page === "medals" && <Medals db={db} />}
        </>
      )}
      {weighing && <WeighIn db={db} unit={data.unit} onClose={() => setWeighing(false)} />}
    </>
  );
}

const Card = ({ title, more, children }: { title: string; more?: ReactNode; children: ReactNode }) => (
  <section className="card" aria-label={title}><div className="split"><h2>{title}</h2>{more}</div>{children}</section>
);

function ActiveProgram({ db, onOpen }: { db: LocalDb; onOpen: () => void }) {
  const plan = useLiveQuery(async () => {
    const plan = await setting<Plan | null>(db, "plan", null);
    return plan && { ...plan, finished: await finishedInPlan(db, plan) };
  }, [db]);
  if (plan === undefined) return null;
  const prog = plan ? program(plan.programId) : undefined;
  if (!plan || !prog) return <Card title="Active Program"><p className="muted">No program yet.</p><button onClick={onOpen}>Pick a program</button></Card>;
  const next = nextUp(prog, plan.finished), done = daysDone(prog, next), all = programDays(prog).length;
  return (
    <button className="active" aria-label={`Active program: ${prog.name}, ${done} of ${all} days done`} onClick={onOpen}>
      <Picture whole exercise={cover(next.day)} level={prog.level} />
      <span className="about">
        <small>Active program</small><b>{prog.name}</b><small>{next.done ? "Finished" : `${next.phase.name}, day ${next.number}: ${next.day.title}`}</small>
        <span className="ring"><Ring part={done / all} /><Level name={prog.level} /></span>
      </span>
    </button>
  );
}
function Ring({ part }: { part: number }) {
  const round = 2 * Math.PI * 27;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="27" /><circle className="on" cx="32" cy="32" r="27" strokeDasharray={`${part * round} ${round}`} transform="rotate(-90 32 32)" opacity={part ? 1 : 0} />
      <text x="32" y="37" textAnchor="middle">{Math.round(part * 100)}%</text>
    </svg>
  );
}

function Bodyweight({ data: { weighs, unit }, more, onWeigh }: { data: Data; more: ReactNode; onWeigh: () => void }) {
  const today = localDate();
  const points = weighs.map((r) => ({ day: r.day!, value: show(r.data.weight, r.data.unit, unit) }));
  const last = points.at(-1);
  const month = points.filter((p) => p.day > addDays(today, -30));
  const change = month.length > 1 ? Math.round((month.at(-1)!.value - month[0].value) * 10) / 10 : null;
  return (
    <Card title="Bodyweight" more={last && more}>
      {!last ? <p className="muted">Your chart starts with the first weigh-in.</p> : (
        <>
          <div className="split"><p className="big">{last.value} <small>{unit}</small></p>
            <p className="muted right">Last weigh-in {last.day === today ? "today" : nice(last.day, { month: "short", day: "numeric" })}{change !== null && <><br /><b>{change === 0 ? "No change" : `${Math.abs(change)} ${unit} ${change > 0 ? "up" : "down"}`} in 30 days</b></>}</p></div>
          {points.length > 1 && <Line points={points.slice(-7)} unit={unit} />}
        </>
      )}
      <button className="primary" onClick={onWeigh}>Weigh In</button>
    </Card>
  );
}
/** The last few weigh-ins, evenly spaced. The page behind "See all" has the full chart. */
function Line({ points, unit }: { points: { day: string; value: number }[]; unit: Unit }) {
  const values = points.map((p) => p.value), low = Math.min(...values), high = Math.max(...values);
  const x = (i: number) => 20 + (i * 286) / (points.length - 1);
  const y = (v: number) => 24 + (high === low ? 0.5 : (high - v) / (high - low)) * 58;
  return (
    <svg className="line" viewBox="0 0 326 118" role="img" aria-label={`Bodyweight, last ${points.length} weigh-ins, from ${values[0]} to ${values.at(-1)} ${unit}`}>
      <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} />
      {points.map((p, i) => <g key={i}><circle cx={x(i)} cy={y(p.value)} r="5" /><text x={x(i)} y="112" textAnchor="middle">{Number(p.day.slice(5, 7))}/{Number(p.day.slice(8))}</text>
        {(i === 0 || i === points.length - 1) && <text className="value" x={x(i)} y={y(p.value) - 11} textAnchor="middle">{p.value}</text>}</g>)}
    </svg>
  );
}

function Habits({ data }: { data: Data }) {
  const today = localDate();
  return (
    <Card title="Habits">
      <Dots name="Workouts Completed" days={data.workouts.map((w) => w.local_date)} today={today} />
      <Dots name="Weigh-Ins" days={data.weighs.map((r) => r.day!)} today={today} />
      <p className="muted">The last 30 days. Today is the last dot.</p>
    </Card>
  );
}
function Dots({ name, days, today }: { name: string; days: string[]; today: string }) {
  const set = new Set(days);
  const list = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
  const n = list.filter((d) => set.has(d)).length;
  const week = [...set].filter((d) => d >= weekStart(today) && d <= today).length;
  return <div className="dots"><p><b>{name}</b><span>{week} of 7 this week</span></p><div role="img" aria-label={`${name}: ${n} of the last 30 days`}>{list.map((d) => <i key={d} className={set.has(d) ? "on" : ""} title={nice(d)} />)}</div></div>;
}

function Muscles({ data }: { data: Data }) {
  const list = setsPerMuscle(data.workouts, data.sets, weekStart(localDate()), (id) => exerciseInfo(id).primary);
  return (
    <Card title="Sets per Muscle">
      <p className="muted">{list.length ? "This week, without warm-ups" : "Finish a workout this week to see which muscles it trained."}</p>
      <dl className="bars">{list.map(([muscle, n]) => <div key={muscle}><dt>{muscle}</dt><dd><i><b style={{ width: `${(n / list[0][1]) * 100}%` }} /></i>{n}</dd></div>)}</dl>
    </Card>
  );
}

function Lifetime({ db, data: { workouts, unit, facts: f } }: { db: LocalDb; data: Data }) {
  const longest = useStreak(db)?.streak.longest ?? 0;
  const month = workouts.filter((w) => w.local_date > addDays(localDate(), -30));
  const items: [string, string | number][] = [
    ["Workouts Completed", f.workouts], ["Hours Trained", Math.round(f.seconds / 360) / 10],
    ["Workouts a week, last 30 days", Math.round((month.length / 30) * 70) / 10], [`Total Volume, ${unit}`, Math.round(show(f.volumeLb, "lb", unit)).toLocaleString()],
    ["Programs Completed", f.programs], ["Best Shared Streak, weeks", longest],
  ];
  return <Card title="Lifetime Stats"><dl className="totals">{items.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></Card>;
}

function MedalCard({ data: { facts: f }, more }: { data: Data; more: ReactNode }) {
  const won = MEDALS.filter((m) => m.have(f) >= m.need);
  // The hardest ones earned, then the ones closest to being earned.
  const next = MEDALS.filter((m) => !won.includes(m)).sort((a, b) => b.have(f) / b.need - a.have(f) / a.need);
  const shown = [...won.toSorted((a, b) => b.xp - a.xp).slice(0, next.length ? 3 : 4), ...next].slice(0, 4);
  return (
    <Card title="Achievements" more={more}>
      <p className="muted">{xp(f).toLocaleString()} XP. {won.length} of {MEDALS.length} medals</p>
      <ul className="coins">{shown.map((m) => <li key={m.id} className={won.includes(m) ? "won" : ""}><span><Icon name="star" /></span>{m.name}{!won.includes(m) && <small>{Math.floor((m.have(f) / m.need) * 100)}%</small>}</li>)}</ul>
    </Card>
  );
}

function Customize({ db, layout, onDone }: { db: LocalDb; layout: Layout; onDone: () => void }) {
  const order = arranged(layout);
  const keep = (next: Partial<Layout>) => void setSetting(db, "dashboard", { ...layout, order, ...next });
  const { list, row, grip } = useReorder<HTMLUListElement>(order.length, 0, (from, to) => keep({ order: moved(order, from, to) }));
  const names = new Map(PARTS);
  return (
    <section>
      <div className="split"><h1>Customize</h1><button className="pill go" onClick={onDone}>Done</button></div>
      <p className="muted">Drag to change the order. Switch off what you don't want to see.</p>
      <ul className="parts" ref={list}>
        {order.map((id, i) => {
          const name = names.get(id)!, on = !layout.off.includes(id);
          return (
            <li key={id} className={row(i)}>
              <button aria-label={`Move ${name}`} {...grip(i)}><Icon name="grip" /></button><b>{name}</b>
              <button className="switch" role="switch" aria-checked={on} aria-label={name} onClick={() => keep({ off: on ? [...layout.off, id] : layout.off.filter((x) => x !== id) })}><i /></button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

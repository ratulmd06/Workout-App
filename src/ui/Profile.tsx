import { useLiveQuery } from "dexie-react-hooks";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import type { Cloud, Me } from "../lib/cloud";
import { byTime, localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { ageOn, fromFeet, heightText, LEVELS, type Profile as Body, toFeet, WEEKDAYS, weighDaysText } from "../lib/profile";
import { all, setSetting, setting } from "../lib/records";
import { show, xp } from "../lib/stats";
import { Choice, Icon, num } from "./bits";
import { useFacts, WeighIn } from "./Progress";
import { OpenRow } from "./Row";

type RowName = "password" | "name" | "goal" | "age" | "height" | "level" | "days";
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase();

/** The name, weekly goal and password live on the server and need a connection. The rest is saved on the phone first, like a workout. */
export function Profile({ db, me, cloud, onSync }: { db: LocalDb; me: Me; cloud: Cloud; onSync: () => Promise<void> }) {
  const [open, setOpen] = useState<RowName | null>(null);
  const [weighing, setWeighing] = useState(false);
  const [note, setNote] = useState("");
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => { void cloud.email().then(setEmail); }, [cloud]);
  const stats = useFacts(db);
  const data = useLiveQuery(async () => ({
    body: await setting<Body>(db, "profile", {}),
    unit: await setting<Unit>(db, "unit", "lb"),
    weigh: (await all(db, "weigh")).sort((a, b) => byTime(a.data.at, b.data.at)).at(-1),
  }), [db]);
  if (!data) return null;
  const { body, unit, weigh } = data;
  const online = async (work: () => Promise<void>, ok: string) => {
    setNote("Saving…");
    try { await work(); await onSync(); setNote(ok); setOpen(null); } catch (e) { setNote(navigator.onLine ? (e as Error).message : "You need a connection to change this"); }
  };
  const keep = async (change: Body, stay = false) => { await setSetting(db, "profile", { ...body, ...change }); if (!stay) setOpen(null); };
  const row = (name: RowName, label: string, value: string, children: ReactNode) => (
    <li><OpenRow label={label} value={value} open={open === name} onToggle={() => { setNote(""); setOpen(open === name ? null : name); }}>{children}</OpenRow></li>
  );
  const today = localDate(), days = body.weighDays ?? [];
  return (
    <div className="more-page">
      <header className="me">
        <span className="avatar" aria-hidden="true">{initials(me.name)}</span>
        <h1>{me.name}</h1>
        <p><Icon name="medal" />{stats ? xp(stats.facts).toLocaleString() : 0} XP</p>
      </header>
      <p role="status" className="muted center">{note}</p>
      <ul className="cardrows">
        <li><div className="row"><span className="about">Email</span><span className="value">{email ?? ""}</span></div></li>
        {!cloud.demo && row("password", "Password", "Change", <PasswordForm onSave={(p) => void online(() => cloud.changePassword(p), "Password changed")} />)}
        {row("name", "Name", me.name, <NameForm name={me.name} onSave={(name) => void online(() => cloud.setName(name), "Name saved")} />)}
        {row("goal", "Workouts a Week", String(me.goal), <><Choice label="Workouts a week" value={String(me.goal)} options={["2", "3", "4", "5", "6"].map((n) => [n, n] as const)}
          onChange={(g) => void online(() => cloud.setGoal(weekStart(today), Number(g)), "Goal saved. It counts from this week")} />
          <p className="muted">Your partner sees whether you hit this goal, not your workouts.</p></>)}
        {row("age", "Age", body.birth ? String(ageOn(body.birth, today)) : "Add", <BirthForm birth={body.birth ?? ""} today={today} onSave={(birth) => void keep({ birth })} />)}
        {row("height", "Height", body.heightCm ? heightText(body.heightCm, unit) : "Add", <HeightForm cm={body.heightCm} unit={unit} onSave={(heightCm) => void keep({ heightCm })} />)}
        <li><button className="row" onClick={() => setWeighing(true)}><span className="about">Weight</span><span className="value">{weigh ? `${show(weigh.data.weight, weigh.data.unit, unit)} ${unit === "lb" ? "lbs" : "kg"}` : "Weigh in"}</span><Icon name="next" /></button></li>
        {row("level", "Fitness Level", body.level ?? "Pick", <Choice label="Fitness level" value={body.level ?? ""} options={LEVELS.map((l) => [l, l] as const)} onChange={(level) => void keep({ level })} />)}
        {row("days", "Weigh-In Days", days.length ? weighDaysText(days) : "Pick", <>
          <div className="choice" role="group" aria-label="Weigh-in days">{[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button key={d} aria-pressed={days.includes(d)} onClick={() => void keep({ weighDays: days.includes(d) ? days.filter((x) => x !== d) : [...days, d] }, true)}>{WEEKDAYS[d]}</button>))}</div>
          <p className="muted">On these days the Workout tab reminds you to weigh in.</p></>)}
      </ul>
      {weighing && <WeighIn db={db} unit={unit} onClose={() => setWeighing(false)} />}
    </div>
  );
}

const Line = ({ onSubmit, ok, children }: { onSubmit: () => void; ok: boolean; children: ReactNode }) => (
  <form className="inline" onSubmit={(e: FormEvent) => { e.preventDefault(); if (ok) onSubmit(); }}>{children}<button disabled={!ok}>Save</button></form>
);

function NameForm({ name, onSave }: { name: string; onSave: (n: string) => void }) {
  const [text, setText] = useState(name);
  return <Line ok={!!text.trim() && text.trim() !== name} onSubmit={() => onSave(text.trim())}><label>Name your partner sees<input maxLength={40} value={text} onChange={(e) => setText(e.target.value)} /></label></Line>;
}

function PasswordForm({ onSave }: { onSave: (p: string) => void }) {
  const [text, setText] = useState("");
  return <Line ok={text.length >= 8} onSubmit={() => { onSave(text); setText(""); }}><label>New password, 8 characters or more<input type="password" autoComplete="new-password" minLength={8} value={text} onChange={(e) => setText(e.target.value)} /></label></Line>;
}

function BirthForm({ birth, today, onSave }: { birth: string; today: string; onSave: (day: string) => void }) {
  const [day, setDay] = useState(birth);
  const age = day ? ageOn(day, today) : -1;
  return <Line ok={age >= 10 && age <= 110} onSubmit={() => onSave(day)}><label>Date of birth<input type="date" max={today} value={day} onChange={(e) => setDay(e.target.value)} /></label></Line>;
}

function HeightForm({ cm, unit, onSave }: { cm?: number; unit: Unit; onSave: (cm: number) => void }) {
  const old = cm ? toFeet(cm) : null;
  const [ft, setFt] = useState(old ? String(old.ft) : ""), [inch, setInch] = useState(old ? String(old.in) : ""), [text, setText] = useState(cm ? String(Math.round(cm)) : "");
  const inches = inch.trim() === "" ? 0 : num(inch);
  const value = unit === "kg" ? num(text) : num(ft) === null || inches === null || inches < 0 || inches >= 12 ? null : fromFeet(num(ft)!, inches);
  return <Line ok={value !== null && value >= 100 && value <= 250} onSubmit={() => onSave(value!)}>
    {unit === "kg" ? <label>Height (cm)<input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /></label>
      : <><label>Feet<input inputMode="numeric" value={ft} onChange={(e) => setFt(e.target.value)} /></label><label>Inches<input inputMode="decimal" value={inch} onChange={(e) => setInch(e.target.value)} /></label></>}
  </Line>;
}

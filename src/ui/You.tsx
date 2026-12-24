import { useLiveQuery } from "dexie-react-hooks";
import { type FormEvent, useState } from "react";
import type { Cloud, Me } from "../lib/cloud";
import { makeBackup, restoreBackup } from "../lib/backup";
import { localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { ACTIVITY, type Activity, type Goal, GOALS, macroCalories, targets } from "../lib/nutrition";
import { all, type Body, type Macros, setSetting, setting } from "../lib/records";
import { Choice, download, num } from "./bits";
import { Medals, useFacts, WeighIn } from "./Progress";
import { xp } from "../lib/stats";

export function You({ db, cloud, onSync, onSignOut }: { db: LocalDb; cloud: Cloud; onSync: () => Promise<void>; onSignOut: () => void }) {
  const data = useLiveQuery(async () => ({
    me: await db.get<Me>("me", { name: "", goal: 4 }),
    unit: await setting<Unit>(db, "unit", "lb"),
    sound: await setting(db, "restSound", true),
    body: await setting<Body | null>(db, "body", null),
    macros: await setting<Macros | null>(db, "macros", null),
    weigh: (await all(db, "weigh")).sort((a, b) => a.data.at.localeCompare(b.data.at)).at(-1) ?? null,
  }), [db]);
  const [note, setNote] = useState("");
  const [weighing, setWeighing] = useState(false);
  const [fileNote, setFileNote] = useState("");
  const [medals, setMedals] = useState(false);
  const stats = useFacts(db);
  if (!data) return null;
  if (medals) return <><button className="link back" onClick={() => setMedals(false)}>‹ More</button><Medals db={db} /></>;
  const { me, unit, sound, body, macros, weigh } = data;
  const online = async (work: () => Promise<void>, ok: string) => {
    setNote("Saving…");
    try { await work(); await onSync(); setNote(ok); } catch (e) { setNote(navigator.onLine ? (e as Error).message : "You need a connection to change this"); }
  };
  const restore = async (file: File | undefined) => {
    if (!file) return;
    try { const { added, damaged } = await restoreBackup(db, await file.text());
      setFileNote(`${added ? `Brought back ${added} entries` : "Nothing was missing"}${damaged ? `. Skipped ${damaged} damaged` : ""}`); }
    catch (e) { setFileNote((e as Error).message); }
  };
  return (
    <>
      <section>
        <h1>More</h1>
        <button className="profile" onClick={() => setMedals(true)}><span>{me.name}<br /><small className="muted">Achievements</small></span><b>{stats ? xp(stats.facts).toLocaleString() : 0} XP</b></button>
        <NameForm key={me.name} name={me.name} onSave={(name) => online(() => cloud.setName(name), "Name saved")} />
        <p className="field">Workouts a week</p>
        <Choice label="Workouts a week" value={String(me.goal)} options={["2", "3", "4", "5", "6"].map((n) => [n, n] as const)}
          onChange={(g) => online(() => cloud.setGoal(weekStart(localDate()), Number(g)), "Goal saved. It counts from this week")} />
        <p className="field">Units</p>
        <Choice label="Units" value={unit} onChange={(u) => void setSetting(db, "unit", u)} options={[["lb", "Pounds"], ["kg", "Kilograms"]]} />
        <label className="check"><input type="checkbox" checked={sound} onChange={(e) => void setSetting(db, "restSound", e.target.checked)} /> Beep when rest ends</label>
        <p role="status" className="muted">{note}</p>
      </section>
      <section id="targets">
        <h1>My Nutrition</h1>
        {!weigh && <button onClick={() => setWeighing(true)}>Weigh In first</button>}
        <BodyForm key={JSON.stringify(body) + unit} body={body} unit={unit} onSave={(b) => setSetting(db, "body", b)} />
        {body && weigh && <Maths body={body} weight={weigh.data.weight} unit={weigh.data.unit} own={macros !== null} />}
        <OwnMacros key={JSON.stringify(macros)} macros={macros} onSave={(m) => setSetting(db, "macros", m)} />
      </section>
      <section>
        <h1>Account and Settings</h1>
        {!cloud.demo && <PasswordForm onSave={(p) => online(() => cloud.changePassword(p), "Password changed")} />}
        <button onClick={async () => download(`workout-backup-${localDate()}.json`, await makeBackup(db))}>Download a backup</button>
        <p className="muted">One file with everything you've logged. Keep it somewhere private.</p>
        <label>Bring back a backup<input type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {fileNote && <p role="status" className="muted">{fileNote}</p>}
        <button onClick={onSignOut}>Sign out</button>
      </section>
      {weighing && <WeighIn db={db} unit={unit} onClose={() => setWeighing(false)} />}
    </>
  );
}

function NameForm({ name, onSave }: { name: string; onSave: (n: string) => void }) {
  const [text, setText] = useState(name);
  return <form className="inline" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onSave(text.trim()); }}>
    <label>Name your partner sees<input maxLength={40} value={text} onChange={(e) => setText(e.target.value)} /></label><button disabled={!text.trim() || text.trim() === name}>Save</button></form>;
}

function PasswordForm({ onSave }: { onSave: (p: string) => void }) {
  const [text, setText] = useState("");
  return <form className="inline" onSubmit={(e) => { e.preventDefault(); onSave(text); setText(""); }}>
    <label>New password<input type="password" autoComplete="new-password" minLength={8} required value={text} onChange={(e) => setText(e.target.value)} /></label><button disabled={text.length < 8}>Change</button></form>;
}

function BodyForm({ body, unit, onSave }: { body: Body | null; unit: Unit; onSave: (b: Body) => void }) {
  const [sex, setSex] = useState(body?.sex ?? "male");
  const [birth, setBirth] = useState(body?.birth ?? "");
  const inches = body ? Math.round(body.heightCm / 2.54) : 0;
  const [cm, setCm] = useState(body ? String(Math.round(body.heightCm)) : "");
  const [ft, setFt] = useState(body ? String(Math.floor(inches / 12)) : "");
  const [inch, setInch] = useState(body ? String(inches % 12) : "");
  const [activity, setActivity] = useState<Activity>(body?.activity ?? "moderate");
  const [goal, setGoal] = useState<Goal>(body?.goal ?? "maintain");
  const height = unit === "kg" ? num(cm) : num(ft) === null ? null : (num(ft)! * 12 + (num(inch) ?? 0)) * 2.54;
  const ok = height !== null && height >= 100 && height <= 250 && birth > "1900" && birth < localDate();
  const submit = (e: FormEvent) => { e.preventDefault(); if (ok) onSave({ sex, birth, heightCm: height, activity, goal }); };
  return (
    <form onSubmit={submit}>
      <div className="pair"><label>Sex, for the formula<select value={sex} onChange={(e) => setSex(e.target.value as Body["sex"])}><option value="male">Male</option><option value="female">Female</option></select></label>
        <label>Birthday<input type="date" max={localDate()} value={birth} onChange={(e) => setBirth(e.target.value)} /></label></div>
      {unit === "kg" ? <label>Height (cm)<input inputMode="numeric" value={cm} onChange={(e) => setCm(e.target.value)} /></label>
        : <div className="pair"><label>Height, feet<input inputMode="numeric" value={ft} onChange={(e) => setFt(e.target.value)} /></label><label>Inches<input inputMode="numeric" value={inch} onChange={(e) => setInch(e.target.value)} /></label></div>}
      <label>Typical week<select value={activity} onChange={(e) => setActivity(e.target.value as Activity)}>{Object.entries(ACTIVITY).map(([k, a]) => <option key={k} value={k}>{a.label}: {a.hint}</option>)}</select></label>
      <label>Goal<select value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>{Object.entries(GOALS).map(([k, g]) => <option key={k} value={k}>{g.label} ({g.change > 0 ? "+" : ""}{g.change} calories)</option>)}</select></label>
      <button className="primary" disabled={!ok}>Save details</button>
    </form>
  );
}

function Maths({ body, weight, unit, own }: { body: Body; weight: number; unit: Unit; own: boolean }) {
  const t = targets(body, weight, unit, localDate());
  return (
    <details open={!own}><summary>{own ? "Suggested targets (yours are used instead)" : "Your targets"}<span className="muted">{t.kcal.toLocaleString()} cal</span></summary>
      <ol className="plain">
        <li>Resting calories<span>{t.resting.toLocaleString()}</span></li>
        <li>With activity (× {ACTIVITY[body.activity].factor})<span>{t.maintenance.toLocaleString()}</span></li>
        <li>{GOALS[body.goal].label}<span>{t.change > 0 ? "+" : ""}{t.change}</span></li>
        <li>Protein<span>{t.protein} g</span></li><li>Carbs<span>{t.carbs} g</span></li><li>Fat<span>{t.fat} g</span></li>
      </ol>
      <p className="muted">These are estimates from a standard formula, not medical advice. {t.kcal === t.resting && t.maintenance + t.change < t.resting ? "Held at your resting calories, because the goal would go below them." : ""}</p>
    </details>
  );
}

function OwnMacros({ macros, onSave }: { macros: Macros | null; onSave: (m: Macros | null) => void }) {
  const [p, setP] = useState(macros ? String(macros.protein) : "");
  const [c, setC] = useState(macros ? String(macros.carbs) : "");
  const [f, setF] = useState(macros ? String(macros.fat) : "");
  const v = [p, c, f].map(num);
  const ok = v.every((x) => x !== null && x >= 0 && x <= 1000) && v.some((x) => x! > 0);
  return (
    <details><summary>Set custom macros<span className="muted">{macros ? "On" : "Off"}</span></summary>
      <form onSubmit={(e) => { e.preventDefault(); if (ok) onSave({ protein: v[0]!, carbs: v[1]!, fat: v[2]!, kcal: macroCalories(v[0]!, v[1]!, v[2]!) }); }}>
        <div className="pair"><label>Protein (g)<input inputMode="numeric" value={p} onChange={(e) => setP(e.target.value)} /></label><label>Carbs (g)<input inputMode="numeric" value={c} onChange={(e) => setC(e.target.value)} /></label><label>Fat (g)<input inputMode="numeric" value={f} onChange={(e) => setF(e.target.value)} /></label></div>
        <button className="primary" disabled={!ok}>Use {ok ? `${macroCalories(v[0]!, v[1]!, v[2]!).toLocaleString()} calories` : "these"}</button>
        {macros && <button type="button" onClick={() => onSave(null)}>Go back to the suggested targets</button>}
      </form>
    </details>
  );
}

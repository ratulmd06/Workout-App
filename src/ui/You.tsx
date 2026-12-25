import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import type { Cloud, Me } from "../lib/cloud";
import { makeBackup, restoreBackup } from "../lib/backup";
import { localDate, weekStart } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { setSetting, setting } from "../lib/records";
import { Choice, download } from "./bits";
import { Medals, useFacts } from "./Progress";
import { xp } from "../lib/stats";

export function You({ db, cloud, onSync, onSignOut }: { db: LocalDb; cloud: Cloud; onSync: () => Promise<void>; onSignOut: () => void }) {
  const data = useLiveQuery(async () => ({
    me: await db.get<Me>("me", { name: "", goal: 4 }),
    unit: await setting<Unit>(db, "unit", "lb"),
    sound: await setting(db, "restSound", true),
  }), [db]);
  const [note, setNote] = useState("");
  const [fileNote, setFileNote] = useState("");
  const [medals, setMedals] = useState(false);
  const stats = useFacts(db);
  if (!data) return null;
  if (medals) return <><button className="link back" onClick={() => setMedals(false)}>‹ More</button><Medals db={db} /></>;
  const { me, unit, sound } = data;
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
      <section>
        <h1>Account and Settings</h1>
        {!cloud.demo && <PasswordForm onSave={(p) => online(() => cloud.changePassword(p), "Password changed")} />}
        <button onClick={async () => download(`workout-backup-${localDate()}.json`, await makeBackup(db))}>Download a backup</button>
        <p className="muted">One file with everything you've logged. Keep it somewhere private.</p>
        <label>Bring back a backup<input type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {fileNote && <p role="status" className="muted">{fileNote}</p>}
        <button onClick={onSignOut}>Sign out</button>
      </section>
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

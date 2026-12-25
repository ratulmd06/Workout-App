import { useEffect, useState } from "react";
import type { Cloud, Me } from "../lib/cloud";
import { localDate, weekStart } from "../lib/dates";
import { Choice } from "./bits";

/** The name, the weekly goal and the sign-in. These live on the server, so changing them needs a connection. */
export function Profile({ me, cloud, onSync }: { me: Me; cloud: Cloud; onSync: () => Promise<void> }) {
  const [note, setNote] = useState("");
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => { void cloud.email().then(setEmail); }, [cloud]);
  const online = async (work: () => Promise<void>, ok: string) => {
    setNote("Saving…");
    try { await work(); await onSync(); setNote(ok); } catch (e) { setNote(navigator.onLine ? (e as Error).message : "You need a connection to change this"); }
  };
  return (
    <div className="more-page">
      <h1>Manage Profile</h1>
      <p role="status" className="muted">{note}</p>
      <section className="group">
        <h2>You</h2>
        <NameForm key={me.name} name={me.name} onSave={(name) => void online(() => cloud.setName(name), "Name saved")} />
        <p className="field">Workouts a week</p>
        <Choice label="Workouts a week" value={String(me.goal)} options={["2", "3", "4", "5", "6"].map((n) => [n, n] as const)}
          onChange={(g) => void online(() => cloud.setGoal(weekStart(localDate()), Number(g)), "Goal saved. It counts from this week")} />
        <p className="muted">Your partner sees your name and whether you hit this goal. Nothing else.</p>
      </section>
      <section className="group">
        <h2>Sign-in</h2>
        {email && <p className="split"><span className="muted">Email</span><span>{email}</span></p>}
        {cloud.demo ? <p className="muted">The demo has no password.</p> : <PasswordForm onSave={(p) => void online(() => cloud.changePassword(p), "Password changed")} />}
      </section>
    </div>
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

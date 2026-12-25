import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useState } from "react";
import { setCustomExercises } from "../data/exercises";
import { setOwnPrograms } from "../data/programs";
import type { Cloud } from "../lib/cloud";
import { LocalDb } from "../lib/db";
import { saveOldDetails } from "../lib/details";
import { saveDraft } from "../lib/draft";
import { DEMO_PEOPLE } from "../lib/demoCloud";
import { noteFinishedProgram } from "../lib/plan";
import { ownPrograms, toProgram } from "../lib/ownPrograms";
import { all, type CustomExercise, setSetting } from "../lib/records";
import { active } from "../lib/session";
import { sync, unsent } from "../lib/sync";
import { Dashboard } from "./Dashboard";
import { Logger } from "./Logger";
import { WorkoutTab } from "./Train";
import { SaveAlert } from "./SaveAlert";
import { Setup } from "./Setup";
import { Trouble } from "./Trouble";
import { You } from "./You";

export function App({ cloud, hasLogins }: { cloud: Cloud; hasLogins: boolean }) {
  const [db, setDb] = useState<LocalDb | null | undefined>(undefined);
  const open = useCallback((id: string | null) => setDb(id ? new LocalDb(id) : null), []);

  useEffect(() => { cloud.userId().then(open, () => open(null)); }, [cloud, open]);
  if (db === undefined) return null;
  if (db === null) return <SignIn cloud={cloud} hasLogins={hasLogins} onDone={open} />;
  return <Main key={db.name} db={db} cloud={cloud} onSignOut={async () => { await cloud.signOut(); db.close(); open(null); }} />;
}

function SignIn({ cloud, hasLogins, onDone }: { cloud: Cloud; hasLogins: boolean; onDone: (id: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const go = async (e: string, p: string) => {
    setError("");
    try { onDone(await cloud.signIn(e, p)); } catch (err) { setError((err as Error).message); }
  };
  return (
    <main className="signin">
      <h1>Workout App</h1>
      {cloud.demo ? (
        <>
          <p>This is a demo with two made-up people. Pick one to look around. Everything stays in this browser.</p>
          {DEMO_PEOPLE.map((p) => <button key={p.id} className="primary" onClick={() => go(p.email, "")}>Continue as {p.name}</button>)}
          {hasLogins && <a href="?signin">Back to sign in</a>}
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void go(email, password); }}>
          <label>Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <button className="primary">Sign in</button>
          <a href="?demo">Try the demo</a>
        </form>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </main>
  );
}

/** The first version kept the plan on the phone only. */
async function moveOldPlan(db: LocalDb) {
  const old = await db.kv.get("plan");
  if (!old) return;
  if (old.value && !(await db.records.get("setting:plan"))) await setSetting(db, "plan", old.value);
  await db.kv.delete("plan");
}

const SIGN_IN = "Please sign in again";
const TABS = ["Workout", "Dashboard", "More"] as const;

function Main({ db, cloud, onSignOut }: { db: LocalDb; cloud: Cloud; onSignOut: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Workout");
  const [status, setStatus] = useState("Syncing…");
  const open = useLiveQuery(async () => (await active(db)) ?? null, [db]);
  const waiting = useLiveQuery(() => unsent(db), [db], 0);
  const custom = useLiveQuery(async () => {
    // Deleted ones keep their name, so old logs still read well.
    const [rows, routines, programs] = await Promise.all([db.records.where("kind").equals("exercise").toArray(), all(db, "routine"), ownPrograms(db)]);
    setCustomExercises(rows.filter((r) => !r.deleted).map((r) => ({ id: r.id, ...(r.data as CustomExercise) })), rows.map((r) => [r.id, (r.data as CustomExercise).name]));
    setOwnPrograms(programs.map((p) => toProgram(p.id, p, routines)).filter((p) => p !== null));
    return rows; // a new array each time, so screens redraw with the new names
  }, [db]);

  const runSync = useCallback(async () => {
    if (!navigator.onLine) { setStatus("Offline. Saved on this phone"); return; }
    setStatus("Syncing…");
    try {
      if (await cloud.needsSignIn()) { setStatus(SIGN_IN); return; }
      await sync(db, cloud);
      setStatus("Synced");
    } catch { setStatus("Couldn't sync. Saved on this phone"); }
  }, [db, cloud]);

  useEffect(() => {
    void navigator.storage?.persist?.();
    void moveOldPlan(db).then(() => saveOldDetails(db)).then(runSync);
    const wake = () => { if (document.visibilityState === "visible") void runSync(); };
    const offline = () => setStatus("Offline. Saved on this phone");
    window.addEventListener("online", runSync);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("online", runSync);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [runSync]);

  const synced = status === "Synced";
  // Send changes a moment after the last one, so nothing waits for a restart.
  useEffect(() => {
    if (!waiting || status === "Syncing…" || status === SIGN_IN) return;
    const id = setTimeout(runSync, synced ? 1500 : 30_000);
    return () => clearTimeout(id);
  }, [waiting, synced, status, runSync]);

  // The workout in progress goes to the cloud too, not only the finished one.
  const openSets = useLiveQuery(() => (open ? db.sets.where("workout_id").equals(open.id).toArray() : []), [db, open?.id]);
  useEffect(() => {
    if (!open || !openSets?.length) return;
    const id = setTimeout(() => void saveDraft(db), 2000);
    return () => clearTimeout(id);
  }, [db, open, openSets]);

  // Only after the first sync: before that, a new phone can't know that the questions were already answered.
  // A deleted profile asks again, so an account can start over.
  const setup = useLiveQuery(async () => (await db.get<string | null>("lastSync", null)) !== null && (await db.records.get("setting:profile"))?.deleted !== false, [db]);

  if (open === undefined || custom === undefined || setup === undefined) return null;
  const shown = waiting === 0 || status === "Syncing…" ? status : synced ? "Saving…" : `${status} (${waiting} waiting)`;
  const banner = status === SIGN_IN && <p role="alert" className="alert">{SIGN_IN}. New entries are only on this phone. <button onClick={onSignOut}>Sign in</button></p>;
  if (open) return <Trouble key="logger" db={db}><SaveAlert /><Logger db={db} workout={open} status={shown} onFinished={async () => { setTab("Workout"); await noteFinishedProgram(db); void runSync(); }} /></Trouble>;
  if (setup) return <Trouble key="setup" db={db}><Setup db={db} cloud={cloud} onSync={runSync} /></Trouble>;
  return (
    <>
      <header className="top">
        <span role="status">{shown}</span>
      </header>
      {banner}
      <SaveAlert />
      <main>
        <Trouble key={tab} db={db}>
        {tab === "Workout" && <WorkoutTab db={db} />}
        {tab === "Dashboard" && <Dashboard db={db} onProgram={() => setTab("Workout")} />}
        {tab === "More" && <You db={db} cloud={cloud} onSync={runSync} onSignOut={onSignOut} />}
        </Trouble>
      </main>
      <nav className="tabs">
        {TABS.map((t) => <button key={t} aria-current={t === tab ? "page" : undefined} onClick={() => setTab(t)}>{t}</button>)}
      </nav>
    </>
  );
}

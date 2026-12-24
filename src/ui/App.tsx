import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useEffect, useState } from "react";
import type { Cloud } from "../lib/cloud";
import { LocalDb } from "../lib/db";
import { DEMO_PEOPLE } from "../lib/demoCloud";
import { active } from "../lib/session";
import { sync } from "../lib/sync";
import { History } from "./History";
import { Home } from "./Home";
import { Logger } from "./Logger";
import { Programs } from "./Programs";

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

const TABS = ["Today", "Programs", "Log"] as const;

function Main({ db, cloud, onSignOut }: { db: LocalDb; cloud: Cloud; onSignOut: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Today");
  const [status, setStatus] = useState("Syncing…");
  const open = useLiveQuery(async () => (await active(db)) ?? null, [db]);
  const waiting = useLiveQuery(() => db.workouts.where("dirty").equals(1).filter((w) => w.finished_at !== null).count(), [db], 0);

  const runSync = useCallback(async () => {
    if (!navigator.onLine) { setStatus("Offline. Saved on this phone"); return; }
    setStatus("Syncing…");
    try { await sync(db, cloud); setStatus("Synced"); }
    catch { setStatus("Couldn't sync. Saved on this phone"); }
  }, [db, cloud]);

  useEffect(() => {
    void navigator.storage?.persist?.();
    void runSync();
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

  if (open === undefined) return null;
  if (open) return <Logger db={db} workout={open} onFinished={() => { setTab("Today"); void runSync(); }} />;
  return (
    <>
      <header className="top">
        <span role="status">{waiting > 0 && status !== "Syncing…" ? `${status} (${waiting} waiting)` : status}</span>
        <button className="link" onClick={onSignOut}>Sign out</button>
      </header>
      <main>
        {tab === "Today" && <Home db={db} onBrowse={() => setTab("Programs")} />}
        {tab === "Programs" && <Programs db={db} onChosen={() => setTab("Today")} />}
        {tab === "Log" && <History db={db} />}
      </main>
      <nav className="tabs">
        {TABS.map((t) => <button key={t} aria-current={t === tab ? "page" : undefined} onClick={() => setTab(t)}>{t}</button>)}
      </nav>
    </>
  );
}

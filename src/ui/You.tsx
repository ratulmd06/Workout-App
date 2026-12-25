import { useLiveQuery } from "dexie-react-hooks";
import { type ReactNode, useState } from "react";
import { makeBackup, restoreBackup } from "../lib/backup";
import type { Cloud, Me } from "../lib/cloud";
import { localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { setSetting, setting } from "../lib/records";
import { xp } from "../lib/stats";
import { unsent } from "../lib/sync";
import { Ask, Choice, download, Icon, nice } from "./bits";
import { Profile } from "./Profile";
import { OpenRow, Tile } from "./Row";
import { Medals, useFacts } from "./Progress";
import { RecentlyDeleted } from "./RecentlyDeleted";

/** Saves a backup file and remembers the day, for the monthly reminder. */
export async function saveBackup(db: LocalDb) {
  download(`workout-backup-${localDate()}.json`, await makeBackup(db));
  await setSetting(db, "lastBackup", localDate());
}

export function You({ db, cloud, onSync, onSignOut }: { db: LocalDb; cloud: Cloud; onSync: () => Promise<void>; onSignOut: () => void }) {
  const data = useLiveQuery(async () => ({
    me: await db.get<Me>("me", { name: "", goal: 4 }),
    unit: await setting<Unit>(db, "unit", "lb"),
    sound: await setting(db, "restSound", true),
    lastBackup: await setting<string | null>(db, "lastBackup", null),
    lastSync: await db.get<string | null>("lastSync", null),
    waiting: await unsent(db),
  }), [db]);
  const [fileNote, setFileNote] = useState("");
  const [page, setPage] = useState<"medals" | "profile" | "deleted" | null>(null);
  const [open, setOpen] = useState<"units" | "privacy" | null>(null);
  const toggle = (row: typeof open) => setOpen(open === row ? null : row);
  const [leaving, setLeaving] = useState(false);
  const stats = useFacts(db);
  if (!data) return null;
  const go = (to: typeof page) => { setPage(to); window.scrollTo(0, 0); };
  if (page) return <><button className="link back" onClick={() => go(null)}>‹ More</button>{page === "medals" ? <Medals db={db} /> : page === "deleted" ? <RecentlyDeleted db={db} /> : <Profile db={db} me={data.me} cloud={cloud} onSync={onSync} />}</>;
  const { unit, sound, lastBackup, lastSync, waiting } = data;
  const restore = async (file: File | undefined) => {
    if (!file) return;
    try { const { added, damaged } = await restoreBackup(db, await file.text());
      setFileNote(`${added ? `Brought back ${added} entries` : "Nothing was missing"}${damaged ? `. Skipped ${damaged} damaged` : ""}`); }
    catch (e) { setFileNote((e as Error).message); }
  };
  return (
    <div className="more-page">
      <h1>More</h1>
      <Group title="Account and Settings">
        <li><LinkRow icon="person" label="Manage Profile" onClick={() => go("profile")} /></li>
        <li><OpenRow icon="weight" label="Units" value={unit === "lb" ? "US" : "Metric"} open={open === "units"} onToggle={() => toggle("units")}>
          <Choice label="Units" value={unit} onChange={(u) => { void setSetting(db, "unit", u); setOpen(null); }} options={[["lb", "Pounds"], ["kg", "Kilograms"]]} /></OpenRow></li>
        <li><div className="row"><Tile icon="bell" /><span className="about">Beep When Rest Ends</span>
          <button className="switch" role="switch" aria-checked={sound} aria-label="Beep when rest ends" onClick={() => void setSetting(db, "restSound", !sound)}><i /></button></div></li>
        <li><LinkRow icon="medal" label="Achievements" value={`${stats ? xp(stats.facts).toLocaleString() : 0} XP`} onClick={() => go("medals")} /></li>
      </Group>
      <Group title="Your Data">
        <li><button className="row" onClick={() => void onSync()}><Tile icon="cloud" /><span className="about">{waiting ? `${waiting} ${waiting === 1 ? "entry is" : "entries are"} only on this phone` : cloud.demo ? "Everything is saved in this browser" : "Everything is saved online"}
          <small>{lastSync ? `Last checked ${when(lastSync)}` : "Not checked yet"}. Tap to check now</small></span></button></li>
        <li><button className="row" onClick={() => void saveBackup(db)}><Tile icon="save" /><span className="about">Download a Backup<small>{lastBackup ? `Last file ${nice(lastBackup, { month: "short", day: "numeric", year: "numeric" })}` : "One file with everything you've logged"}. Keep it private</small></span></button></li>
        <li><label className="row file"><Tile icon="load" /><span className="about">Bring Back a Backup<small>Adds what's missing. Newer entries stay</small></span>
          <input type="file" aria-label="Bring back a backup" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></label></li>
        <li><LinkRow icon="bin" label="Recently Deleted" onClick={() => go("deleted")} /></li>
        <li><OpenRow icon="shield" label="Privacy" value="" open={open === "privacy"} onToggle={() => toggle("privacy")}>
          <p className="muted">Your workouts, weight and profile are yours alone. Your partner only sees your name and whether you hit your weekly goal.</p></OpenRow></li>
      </Group>
      {fileNote && <p role="status" className="muted">{fileNote}</p>}
      <button className="signout" onClick={() => (waiting ? setLeaving(true) : onSignOut())}><Icon name="out" />Sign Out</button>
      {leaving && <Ask title="Sign out now?" text={`${waiting} ${waiting === 1 ? "entry isn't" : "entries aren't"} saved online yet. They stay on this phone and are sent the next time you sign in here.`} yes="Sign out" danger onClose={() => setLeaving(false)} onYes={onSignOut} />}
    </div>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className="group"><h2>{title}</h2><ul>{children}</ul></section>;
const LinkRow = ({ icon, label, value, onClick }: { icon: Parameters<typeof Tile>[0]["icon"]; label: string; value?: string; onClick: () => void }) => (
  <button className="row" onClick={onClick}><Tile icon={icon} /><span className="about">{label}</span>{value && <span className="value">{value}</span>}<Icon name="next" /></button>
);
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

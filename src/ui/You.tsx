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
  const [leaving, setLeaving] = useState(false);
  const stats = useFacts(db);
  if (!data) return null;
  const go = (to: typeof page) => { setPage(to); window.scrollTo(0, 0); };
  if (page) return <><button className="link back" onClick={() => go(null)}>‹ More</button>{page === "medals" ? <Medals db={db} /> : page === "deleted" ? <RecentlyDeleted db={db} /> : <Profile me={data.me} cloud={cloud} onSync={onSync} />}</>;
  const { me, unit, sound, lastBackup, lastSync, waiting } = data;
  const restore = async (file: File | undefined) => {
    if (!file) return;
    try { const { added, damaged } = await restoreBackup(db, await file.text());
      setFileNote(`${added ? `Brought back ${added} entries` : "Nothing was missing"}${damaged ? `. Skipped ${damaged} damaged` : ""}`); }
    catch (e) { setFileNote((e as Error).message); }
  };
  return (
    <div className="more-page">
      <h1>More</h1>
      <button className="profile" onClick={() => go("profile")}>
        <span className="avatar" aria-hidden="true">{me.name.slice(0, 1).toUpperCase()}</span>
        <span className="about"><b>{me.name}</b><small>Manage Profile</small></span><Icon name="next" />
      </button>
      <Group title="Progress">
        <li><button onClick={() => go("medals")}><Icon name="medal" /><span className="about"><b>Achievements</b></span><small>{stats ? xp(stats.facts).toLocaleString() : 0} XP</small><Icon name="next" /></button></li>
      </Group>
      <Group title="Preferences">
        <li><div className="line-item"><Icon name="ruler" /><b>Units</b><Choice label="Units" value={unit} onChange={(u) => void setSetting(db, "unit", u)} options={[["lb", "Pounds"], ["kg", "Kilograms"]]} /></div></li>
        <li><div className="line-item"><Icon name="bell" /><b>Beep when rest ends</b>
          <button className="switch" role="switch" aria-checked={sound} aria-label="Beep when rest ends" onClick={() => void setSetting(db, "restSound", !sound)}><i /></button></div></li>
      </Group>
      <Group title="Your Data">
        <li><button onClick={() => void onSync()}><Icon name="cloud" /><span className="about"><b>{waiting ? `${waiting} ${waiting === 1 ? "entry is" : "entries are"} only on this phone` : cloud.demo ? "Everything is saved in this browser" : "Everything is saved online"}</b>
          <small>{lastSync ? `Last checked ${when(lastSync)}` : "Not checked yet"}. Tap to check now</small></span></button></li>
        <li><button onClick={() => void saveBackup(db)}><Icon name="save" /><span className="about"><b>Download a backup</b><small>{lastBackup ? `Last file ${nice(lastBackup, { month: "short", day: "numeric", year: "numeric" })}` : "One file with everything you've logged"}. Keep it private</small></span></button></li>
        <li><label className="file"><Icon name="load" /><span className="about"><b>Bring back a backup</b><small>Adds what's missing. Newer entries stay</small></span>
          <input type="file" aria-label="Bring back a backup" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ""; }} /></label></li>
        <li><button onClick={() => go("deleted")}><Icon name="bin" /><span className="about"><b>Recently Deleted</b><small>Bring back something you deleted</small></span><Icon name="next" /></button></li>
      </Group>
      {fileNote && <p role="status" className="muted">{fileNote}</p>}
      <Group title="Account">
        <li><button className="danger" onClick={() => (waiting ? setLeaving(true) : onSignOut())}><Icon name="out" /><span className="about"><b>Sign out</b></span></button></li>
      </Group>
      {leaving && <Ask title="Sign out now?" text={`${waiting} ${waiting === 1 ? "entry isn't" : "entries aren't"} saved online yet. They stay on this phone and are sent the next time you sign in here.`} yes="Sign out" danger onClose={() => setLeaving(false)} onYes={onSignOut} />}
    </div>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => <section className="group"><h2>{title}</h2><ul>{children}</ul></section>;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

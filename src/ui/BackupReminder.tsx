import { useLiveQuery } from "dexie-react-hooks";
import { addDays, localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { setSetting, setting } from "../lib/records";
import { saveBackup } from "./You";

/** Once a month, asks for a backup file: the one copy that a mistake in the app or the database can't reach. */
export function BackupReminder({ db }: { db: LocalDb }) {
  const due = useLiveQuery(async () => {
    const today = localDate();
    const [last, later] = await Promise.all([setting<string>(db, "lastBackup", ""), setting<string>(db, "backupLater", "")]);
    if (last > addDays(today, -30) || later > today) return false;
    return await db.workouts.where("local_date").above(last).filter((w) => w.finished_at !== null && !w.deleted).count() >= 5;
  }, [db]);
  if (!due) return null;
  return (
    <section className="card reminder" aria-label="Backup reminder">
      <h2>Time for a backup file</h2>
      <p className="muted">Your log is saved online. A file of your own is the extra copy, in case something is deleted by mistake.</p>
      <div className="pair"><button onClick={() => void setSetting(db, "backupLater", addDays(localDate(), 7))}>In a week</button><button className="primary" onClick={() => void saveBackup(db)}>Download</button></div>
    </section>
  );
}

import { useLiveQuery } from "dexie-react-hooks";
import { exerciseInfo } from "../data/exercises";
import { localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import { best, type Unit } from "../lib/metrics";
import { exerciseInUse } from "../lib/ownPrograms";
import { remove, setting } from "../lib/records";
import { history } from "../lib/session";
import { nice, Sheet, Steps } from "./bits";
import { Figure } from "./Figure";

export function ExerciseSheet({ db, id, onClose }: { db: LocalDb; id: string; onClose: () => void }) {
  const info = exerciseInfo(id);
  const data = useLiveQuery(async () => {
    const unit = await setting<Unit>(db, "unit", "lb");
    const lifts = await history(db, id);
    return { unit, lifts, record: best(lifts, unit), own: Boolean(await db.records.get(id)) && !await exerciseInUse(db, id) };
  }, [db, id]);
  if (!data) return null;
  return (
    <Sheet title={info.name} onClose={onClose}>
      <p className="muted">{[info.primary, ...info.secondary].filter(Boolean).join(", ")}{info.equipment && `. ${info.equipment}`}</p>
      <Figure move={info.move} name={info.name} muscle={info.primary} />
      {info.how && <Steps text={info.how} />}
      {data.lifts.length === 0 ? <p>You haven't logged this one yet.</p> : (
        <>
          <p>Best estimated 1-rep max <b>{Math.round(data.record.estMax)} {data.unit}</b>. Heaviest lift <b>{Math.round(data.record.heaviest * 10) / 10} {data.unit}</b>.</p>
          <ol className="plain">{[...data.lifts].reverse().slice(0, 40).map((l) => <li key={l.id}>{nice(localDate(new Date(l.done_at)))}<span>{l.weight} {l.unit} × {l.reps}</span></li>)}</ol>
        </>
      )}
      <a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${info.name} form`)}`} target="_blank" rel="noreferrer">Search YouTube for a demo</a>
      {data.own && <button className="danger" onClick={async () => { await remove(db, id); onClose(); }}>Delete this exercise</button>}
    </Sheet>
  );
}

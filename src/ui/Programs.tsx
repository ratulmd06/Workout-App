import { useLiveQuery } from "dexie-react-hooks";
import { program } from "../data/programs";
import type { LocalDb } from "../lib/db";
import { GROUPS, type OwnProgram, ownPrograms } from "../lib/ownPrograms";
import { setting } from "../lib/records";
import type { Plan } from "../lib/session";
import { daysDone, finishedInPlan, nextUp, programDays, programLength } from "../lib/plan";
import { Level, Picture, programCover } from "./Picture";

const OTHER = "Other";
const typeOf = (p: OwnProgram) => (p.group && GROUPS.includes(p.group) ? p.group : OTHER);

export function Programs({ db, type, onType, onOpen }: { db: LocalDb; type: string | null; onType: (t: string) => void; onOpen: (id: string) => void }) {
  const data = useLiveQuery(async () => {
    const [mine, plan] = await Promise.all([ownPrograms(db), setting<Plan | null>(db, "plan", null)]);
    return { mine, plan, finished: plan ? await finishedInPlan(db, plan) : 0 };
  }, [db]);
  if (!data) return null;
  const current = data.mine.find((p) => p.id === data.plan?.programId);
  const tabs = data.mine.some((p) => typeOf(p) === OTHER) ? [...GROUPS, OTHER] : GROUPS;
  const shown = type && tabs.includes(type) ? type : current ? typeOf(current) : tabs[0];
  const list = data.mine.filter((p) => typeOf(p) === shown);
  return (
    <section>
      <h1>Structured Programs</h1>
      <div className="segments" role="group" aria-label="Type">{tabs.map((t) => <button key={t} aria-pressed={t === shown} onClick={() => onType(t)}>{t}</button>)}</div>
      {list.length === 0 && <p className="muted">No programs yet.</p>}
      <ul className="cards programs">
        {list.map((p) => {
          const full = program(p.id);
          const next = full && data.plan?.programId === p.id ? nextUp(full, data.finished) : null;
          return (
            <li key={p.id}><button disabled={!full} onClick={() => onOpen(p.id)}>
              <Picture whole className="wide" exercise={full && programCover(full.name, full.phases.flatMap((x) => x.days))} level={p.level} />
              <span className="about"><b>{p.name}</b><strong>{full ? programLength(full) : "No workouts"}</strong>{p.about && <span className="muted">{p.about}</span>}</span>
              <Level name={p.level} />
              {full && next && <span className="now">{next.done ? "Finished" : `Day ${daysDone(full, next) + 1} of ${programDays(full).length}`}</span>}
            </button></li>
          );
        })}
      </ul>
      <p className="muted">Only you can see these. Programs stay as they are: they can't be deleted, and changes during a workout count for that day only.</p>
    </section>
  );
}

import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { program } from "../data/programs";
import type { LocalDb } from "../lib/db";
import { GROUPS, type OwnProgram, ownPrograms } from "../lib/ownPrograms";
import { setting } from "../lib/records";
import type { Plan } from "../lib/session";
import { ProgramBuilder } from "./ProgramBuilder";

const EMPTY: OwnProgram = { name: "", rounds: 1, days: [] };

export function Programs({ db, onOpen }: { db: LocalDb; onOpen: (id: string) => void }) {
  const data = useLiveQuery(async () => {
    const [mine, plan] = await Promise.all([ownPrograms(db), setting<Plan | null>(db, "plan", null)]);
    return { mine, plan };
  }, [db]);
  const [editing, setEditing] = useState<{ id?: string; own: OwnProgram } | null>(null);
  if (!data) return null;
  if (editing) return <ProgramBuilder db={db} id={editing.id} own={editing.own} onClose={() => setEditing(null)} />;
  const other = data.mine.filter((p) => !p.group || !GROUPS.includes(p.group));
  const groups = [...GROUPS.map((name) => ({ name, list: data.mine.filter((p) => p.group === name) })), ...(other.length ? [{ name: "Other", list: other }] : [])];
  return (
    <section>
      <div className="split"><h1>Structured Programs</h1><button onClick={() => setEditing({ own: EMPTY })}>Build a Program</button></div>
      <p className="muted">Only you can see these.</p>
      {groups.map(({ name, list }) => (
        <section className="group" key={name} aria-label={name}>
          <h2>{name}</h2>
          {list.length === 0 && <p className="muted">No programs yet.</p>}
          <ul className="cards">
            {list.map((p) => {
              const full = program(p.id);
              const weeks = full?.phases.at(-1)!.weeks[1];
              return <li key={p.id}><button onClick={() => { if (full) onOpen(p.id); else setEditing({ id: p.id, own: p }); }}>
                <b>{p.name}</b>{p.about && <span>{p.about}</span>}<span className="muted">{p.level && `${p.level} • `}{full ? `${weeks} ${weeks === 1 ? "week" : "weeks"}` : "No workouts left"}{data.plan?.programId === p.id && ". Your current program"}</span></button></li>;
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}

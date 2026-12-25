import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { program } from "../data/programs";
import type { LocalDb } from "../lib/db";
import { GROUPS, type OwnProgram, ownPrograms } from "../lib/ownPrograms";
import { setting } from "../lib/records";
import type { Plan } from "../lib/session";
import { ProgramBuilder } from "./ProgramBuilder";

const EMPTY: OwnProgram = { name: "", rounds: 1, days: [] };
const OTHER = "Other";
const typeOf = (p: OwnProgram) => (p.group && GROUPS.includes(p.group) ? p.group : OTHER);

export function Programs({ db, type, onType, onOpen }: { db: LocalDb; type: string | null; onType: (t: string) => void; onOpen: (id: string) => void }) {
  const data = useLiveQuery(async () => {
    const [mine, plan] = await Promise.all([ownPrograms(db), setting<Plan | null>(db, "plan", null)]);
    return { mine, plan };
  }, [db]);
  const [editing, setEditing] = useState<{ id?: string; own: OwnProgram } | null>(null);
  if (!data) return null;
  if (editing) return <ProgramBuilder db={db} id={editing.id} own={editing.own} onClose={(saved) => { if (saved) onType(typeOf(saved)); setEditing(null); }} />;
  const current = data.mine.find((p) => p.id === data.plan?.programId);
  const tabs = data.mine.some((p) => typeOf(p) === OTHER) ? [...GROUPS, OTHER] : GROUPS;
  const shown = type && tabs.includes(type) ? type : current ? typeOf(current) : tabs[0];
  const list = data.mine.filter((p) => typeOf(p) === shown);
  return (
    <section>
      <div className="split"><h1>Structured Programs</h1><button onClick={() => setEditing({ own: { ...EMPTY, ...(shown === OTHER ? {} : { group: shown }) } })}>Build a Program</button></div>
      <div className="segments" role="group" aria-label="Type">{tabs.map((t) => <button key={t} aria-pressed={t === shown} onClick={() => onType(t)}>{t}</button>)}</div>
      {list.length === 0 && <p className="muted">No programs yet.</p>}
      <ul className="cards">
        {list.map((p) => {
          const full = program(p.id);
          const weeks = full?.phases.at(-1)!.weeks[1];
          return <li key={p.id}><button onClick={() => { if (full) onOpen(p.id); else setEditing({ id: p.id, own: p }); }}>
            <b>{p.name}</b>{p.about && <span>{p.about}</span>}<span className="muted">{p.level && `${p.level} • `}{full ? `${weeks} ${weeks === 1 ? "week" : "weeks"}` : "No workouts left"}{data.plan?.programId === p.id && ". Your current program"}</span></button></li>;
        })}
      </ul>
      <p className="muted">Only you can see these.</p>
    </section>
  );
}

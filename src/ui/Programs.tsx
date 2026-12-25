import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { daysPerRound, program, roundName } from "../data/programs";
import type { LocalDb } from "../lib/db";
import { looseRoutines, type OwnProgram, ownPrograms, removeProgram, REST, saveProgram } from "../lib/ownPrograms";
import { all, type Rec, setSetting } from "../lib/records";
import type { Plan } from "../lib/session";
import { ExerciseList } from "./bits";
import { Builder } from "./Builder";

const count = (n: number) => `${n} ${n === 1 ? "workout" : "workouts"}`;

export function Programs({ db, onChosen }: { db: LocalDb; onChosen: () => void }) {
  const [openId, setOpen] = useState<string | null>(null);
  const open = openId ? program(openId) : undefined;
  const [workout, setWorkout] = useState<Rec<"routine"> | null>(null);
  const mine = useLiveQuery(() => ownPrograms(db), [db]);
  const [editing, setEditing] = useState<{ id?: string; own: OwnProgram } | null>(null);
  const [sure, setSure] = useState(false);
  if (!mine) return null;
  if (editing) return <ProgramBuilder db={db} id={editing.id} own={editing.own} onClose={() => { setEditing(null); setOpen(null); }} />;
  if (workout) return <Builder db={db} routine={workout} onClose={() => setWorkout(null)} />;
  if (!open) {
    return (
      <section>
        <div className="split"><h1>Explore Programs</h1><button onClick={() => setEditing({ own: { name: "", rounds: 4, days: [] } })}>Build a Program</button></div>
        <p className="muted">{mine.length ? "Only you can see these." : "No programs yet. Put your own workouts in order to make one."}</p>
        <ul className="cards">
          {mine.map((p) => <li key={p.id}><button onClick={() => { if (program(p.id)) { setOpen(p.id); setSure(false); } else setEditing({ id: p.id, own: p }); }}>
            <b>{p.name}</b><span className="muted">{count(p.days.filter((d) => d !== REST).length)}, {p.rounds} times through</span></button></li>)}
        </ul>
      </section>
    );
  }
  const { days } = open.phases[0];
  const round = roundName(open).toLowerCase();
  const choose = async () => {
    await setSetting(db, "plan", { programId: open.id, level: "Intermediate", startedOn: new Date().toISOString() } satisfies Plan);
    onChosen();
  };
  return (
    <section>
      <button className="link" onClick={() => setOpen(null)}>All programs</button>
      <h1>{open.name}</h1>
      <p className="muted">Phase 1, {round}s 1–{open.weeks}. {count(daysPerRound(open))} a {round}.</p>
      <button className="primary" onClick={choose}>Start program</button>
      <ol className="plain">{open.schedule.map((d, i) => <li key={i}>Day {i + 1}<span>{days.find((x) => x.id === d)?.title ?? "Rest"}</span></li>)}</ol>
      {days.map((d) => (
        <details key={d.id}>
          <summary>{d.title}</summary>
          <ExerciseList exercises={d.exercises} />
          <button onClick={async () => setWorkout((await all(db, "routine")).find((r) => r.id === d.id) ?? null)}>Edit workout</button>
        </details>
      ))}
      <div className="split">
        <button onClick={() => { const own = mine.find((p) => p.id === open.id); if (own) setEditing({ id: open.id, own }); }}>Edit program</button>
        {sure ? <button className="danger" onClick={async () => { await removeProgram(db, open.id); setOpen(null); }}>Delete for good</button>
          : <button className="danger" onClick={() => setSure(true)}>Delete program</button>}
      </div>
    </section>
  );
}

function ProgramBuilder({ db, id, own, onClose }: { db: LocalDb; id?: string; own: OwnProgram; onClose: () => void }) {
  const routines = useLiveQuery(() => looseRoutines(db, id), [db, id]);
  const [name, setName] = useState(own.name);
  const [rounds, setRounds] = useState(String(own.rounds));
  const [days, setDays] = useState(own.days);
  const [error, setError] = useState("");
  if (!routines) return null;
  const move = (i: number, by: number) => {
    const next = [...days];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setDays(next);
  };
  const done = async () => {
    const n = Number(rounds);
    const known = days.filter((d) => d === REST || routines.some((r) => r.id === d));
    if (!name.trim()) { setError("Give the program a name"); return; }
    if (!known.some((d) => d !== REST)) { setError("Add at least one workout"); return; }
    if (!Number.isInteger(n) || n < 1 || n > 52) { setError("Times through must be 1 to 52"); return; }
    await saveProgram(db, { name: name.trim(), rounds: n, days: known }, id);
    onClose();
  };
  return (
    <section>
      <button className="link" onClick={onClose}>Cancel</button>
      <h1>{id ? "Edit program" : "Build a Program"}</h1>
      {routines.length === 0 ? <p className="muted">Make the workouts first in Workout Builder. Then put them in order here.</p> : (
        <>
          <label>Program name<input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Times through<input inputMode="numeric" value={rounds} onChange={(e) => setRounds(e.target.value)} /></label>
          <p className="muted">With seven days, each time through is one week.</p>
          {days.map((d, i) => (
            <div className="split" key={i}>
              <select aria-label={`Day ${i + 1}`} value={d} onChange={(e) => setDays(days.map((x, n) => (n === i ? e.target.value : x)))}>
                <option value={REST}>Rest</option>{routines.map((r) => <option key={r.id} value={r.id}>{r.data.title}</option>)}
              </select>
              <span className="tools"><button aria-label={`Move day ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button aria-label={`Move day ${i + 1} down`} disabled={i === days.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button aria-label={`Remove day ${i + 1}`} className="danger" onClick={() => setDays(days.filter((_, n) => n !== i))}>✕</button></span>
            </div>
          ))}
          <div className="pair"><button disabled={days.length >= 90} onClick={() => setDays([...days, routines[0].id])}>Add workout day</button>
            <button disabled={days.length >= 90} onClick={() => setDays([...days, REST])}>Add rest day</button></div>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="primary" onClick={done}>Save program</button>
        </>
      )}
    </section>
  );
}

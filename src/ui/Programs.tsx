import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { exerciseName } from "../data/exercises";
import { daysPerWeek, type Level, LEVELS, type Program, program, PROGRAMS, repsText, roundName } from "../data/programs";
import type { LocalDb } from "../lib/db";
import { type OwnProgram, ownPrograms, removeProgram, REST, saveProgram } from "../lib/ownPrograms";
import { all, setSetting } from "../lib/records";
import type { Plan } from "../lib/session";

export function Programs({ db, onChosen }: { db: LocalDb; onChosen: () => void }) {
  const [open, setOpen] = useState<Program | null>(null);
  const [level, setLevel] = useState<Level>("Intermediate");
  const [phase, setPhase] = useState(0);
  const mine = useLiveQuery(() => ownPrograms(db), [db], []);
  const [editing, setEditing] = useState<{ id?: string; own: OwnProgram } | null>(null);
  const [sure, setSure] = useState(false);
  if (editing) return <ProgramBuilder db={db} id={editing.id} own={editing.own} onClose={() => { setEditing(null); setOpen(null); }} />;
  if (!open) {
    return (
      <>
      <section>
        <div className="split"><h1>Your Programs</h1><button onClick={() => setEditing({ own: { name: "", rounds: 4, days: [] } })}>Build a Program</button></div>
        <p className="muted">Put your own workouts in order. Only you can see these.</p>
        <ul className="cards">
          {mine.map((p) => <li key={p.id}><button onClick={() => { const full = program(p.id); if (full) { setOpen(full); setPhase(0); setSure(false); } else setEditing({ id: p.id, own: p }); }}>
            <b>{p.name}</b><span className="muted">{p.days.filter((d) => d !== REST).length} workouts, {p.rounds} times through</span></button></li>)}
        </ul>
      </section>
      <section>
        <h1>Explore Programs</h1>
        <p className="muted">Original workouts, written for this app.</p>
        <ul className="cards">
          {PROGRAMS.map((p) => (
            <li key={p.id}><button onClick={() => { setOpen(p); setPhase(0); }}>
              <b>{p.name}</b><span className="muted">{p.style}. {p.weeks} weeks, {[...new Set([daysPerWeek(p, "Beginner"), daysPerWeek(p, "Advanced")])].join("–")} days a week, {p.minutes} min</span>
            </button></li>
          ))}
        </ul>
      </section>
      </>
    );
  }
  const shown = open.phases[level][phase];
  const choose = async () => {
    await setSetting(db, "plan", { programId: open.id, level, startedOn: new Date().toISOString() } satisfies Plan);
    onChosen();
  };
  return (
    <section>
      <button className="link" onClick={() => setOpen(null)}>All programs</button>
      <h1>{open.name}</h1>
      {open.own ? <p className="muted">{daysPerWeek(open, level)} workouts a {roundName(open).toLowerCase()}, {open.weeks} {roundName(open).toLowerCase()}s</p> : (
        <>
          <p>{open.about}</p>
          <div className="choice" role="group" aria-label="Level">
            {LEVELS.map((l) => <button key={l} aria-pressed={l === level} onClick={() => setLevel(l)}>{l}</button>)}
          </div>
          <p className="muted">{daysPerWeek(open, level)} days a week, {open.weeks} weeks, {open.minutes} minutes</p>
        </>
      )}
      <button className="primary" onClick={choose}>Start program</button>
      {open.own ? <ol className="plain">{open.schedule[level].map((d, i) => <li key={i}>Day {i + 1}<span>{shown.days.find((x) => x.id === d)?.title ?? "Rest"}</span></li>)}</ol> : (
        <>
          <div className="choice" role="group" aria-label="Phase">
            {open.phases[level].map((p, i) => <button key={p.name} aria-pressed={i === phase} onClick={() => setPhase(i)}>{p.weeks[0] === p.weeks[1] ? `Week ${p.weeks[0]}` : `Weeks ${p.weeks[0]}–${p.weeks[1]}`}</button>)}
          </div>
          <p>{shown.focus}</p>
        </>
      )}
      {shown.days.map((d) => (
        <details key={d.id}>
          <summary>{d.title}</summary>
          <ol className="plain">
            {d.exercises.map((e, i) => {
              const hard = e.sets.filter((s) => s.type !== "WRM");
              const work = hard.length ? hard : e.sets;
              return <li key={i}><b>{e.series}</b> {exerciseName(e.exerciseId)}<span>{work.length} × {repsText(work[0].reps)}</span></li>;
            })}
          </ol>
        </details>
      ))}
      {open.own && (
        <div className="split">
          <button onClick={() => { const own = mine.find((p) => p.id === open.id); if (own) setEditing({ id: open.id, own }); }}>Edit program</button>
          {sure ? <button className="danger" onClick={async () => { await removeProgram(db, open.id); setOpen(null); }}>Delete for good</button>
            : <button className="danger" onClick={() => setSure(true)}>Delete program</button>}
        </div>
      )}
    </section>
  );
}

function ProgramBuilder({ db, id, own, onClose }: { db: LocalDb; id?: string; own: OwnProgram; onClose: () => void }) {
  const routines = useLiveQuery(async () => (await all(db, "routine")).sort((a, b) => a.data.title.localeCompare(b.data.title)), [db]);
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

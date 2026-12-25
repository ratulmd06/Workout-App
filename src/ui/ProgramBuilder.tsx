import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import type { LocalDb } from "../lib/db";
import { GROUPS, LEVELS, looseRoutines, type OwnProgram, phasesOf, REST, saveProgram } from "../lib/ownPrograms";

interface DraftPhase { rounds: string; days: string[] }

export function ProgramBuilder({ db, id, own, onClose }: { db: LocalDb; id?: string; own: OwnProgram; onClose: (saved?: OwnProgram) => void }) {
  const routines = useLiveQuery(() => looseRoutines(db, id), [db, id]);
  const [name, setName] = useState(own.name);
  const [level, setLevel] = useState(own.level ?? "");
  const [group, setGroup] = useState(own.group ?? "");
  const [about, setAbout] = useState(own.about ?? "");
  const [phases, setPhases] = useState<DraftPhase[]>(phasesOf(own).map((p) => ({ rounds: String(p.rounds), days: p.days })));
  const [error, setError] = useState("");
  if (!routines) return null;
  const change = (at: number, patch: Partial<DraftPhase>) => setPhases(phases.map((p, n) => (n === at ? { ...p, ...patch } : p)));
  const done = async () => {
    const ready = phases.map((p) => ({ rounds: Number(p.rounds), days: p.days.filter((d) => d === REST || routines.some((r) => r.id === d)) }));
    if (!name.trim()) { setError("Give the program a name"); return; }
    if (ready.some((p) => !p.days.some((d) => d !== REST))) { setError(ready.length > 1 ? "Add at least one workout to each phase" : "Add at least one workout"); return; }
    if (ready.some((p) => !Number.isInteger(p.rounds) || p.rounds < 1 || p.rounds > 52)) { setError("Times through must be 1 to 52"); return; }
    const [first, ...later] = ready;
    const saved = { name: name.trim(), ...(level ? { level } : {}), ...(about.trim() ? { about: about.trim() } : {}), ...(group ? { group } : {}), ...first, ...(later.length ? { later } : {}) };
    await saveProgram(db, saved, id);
    onClose(saved);
  };
  return (
    <section>
      <button className="link" onClick={() => onClose()}>Cancel</button>
      <h1>{id ? "Edit program" : "Build a Program"}</h1>
      {routines.length === 0 ? <p className="muted">Make the workouts first in Workout Builder. Then put them in order here.</p> : (
        <>
          <label>Program name<input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label>Description<input maxLength={200} value={about} onChange={(e) => setAbout(e.target.value)} /></label>
          <label>Type<select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">Other</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></label>
          <label>Level<select value={level} onChange={(e) => setLevel(e.target.value)}><option value="">Not set</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
          {phases.map(({ rounds, days }, at) => {
            const setDays = (next: string[]) => change(at, { days: next });
            const move = (i: number, by: number) => {
              const next = [...days];
              [next[i], next[i + by]] = [next[i + by], next[i]];
              setDays(next);
            };
            return (
              <div className="draft" key={at} role="group" aria-label={`Phase ${at + 1}`}>
                <div className="split"><h2>Phase {at + 1}</h2>{at > 0 && <button className="link danger" onClick={() => setPhases(phases.filter((_, n) => n !== at))}>Remove phase</button>}</div>
                <label>Times through<input inputMode="numeric" value={rounds} onChange={(e) => change(at, { rounds: e.target.value })} /></label>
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
              </div>
            );
          })}
          <button disabled={phases.length >= 12} onClick={() => setPhases([...phases, { rounds: "1", days: [] }])}>Add phase</button>
          {error && <p role="alert" className="error">{error}</p>}
          <button className="primary" onClick={done}>Save program</button>
        </>
      )}
    </section>
  );
}

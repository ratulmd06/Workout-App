import { useState } from "react";
import { exerciseName } from "../data/exercises";
import { daysPerWeek, type Level, LEVELS, type Program, PROGRAMS } from "../data/programs";
import type { LocalDb } from "../lib/db";
import { setSetting } from "../lib/records";
import type { Plan } from "../lib/session";

export function Programs({ db, onChosen }: { db: LocalDb; onChosen: () => void }) {
  const [open, setOpen] = useState<Program | null>(null);
  const [level, setLevel] = useState<Level>("Intermediate");
  const [phase, setPhase] = useState(0);
  if (!open) {
    return (
      <section>
        <h1>Explore Programs</h1>
        <ul className="cards">
          {PROGRAMS.map((p) => (
            <li key={p.id}><button onClick={() => { setOpen(p); setPhase(0); }}>
              <b>{p.name}</b><span className="muted">{p.style}. {p.weeks} weeks, {p.minutes} min</span>
            </button></li>
          ))}
        </ul>
      </section>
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
      <p>{open.about}</p>
      <div className="choice" role="group" aria-label="Level">
        {LEVELS.map((l) => <button key={l} aria-pressed={l === level} onClick={() => setLevel(l)}>{l}</button>)}
      </div>
      <p className="muted">{daysPerWeek(open, level)} days a week, {open.weeks} weeks, {open.minutes} minutes</p>
      <button className="primary" onClick={choose}>Start program</button>
      <div className="choice" role="group" aria-label="Phase">
        {open.phases[level].map((p, i) => <button key={p.name} aria-pressed={i === phase} onClick={() => setPhase(i)}>Weeks {p.weeks[0]}–{p.weeks[1]}</button>)}
      </div>
      <p>{shown.focus}</p>
      {shown.days.map((d) => (
        <details key={d.id}>
          <summary>{d.title}</summary>
          <ol className="plain">
            {d.exercises.map((e, i) => {
              const work = e.sets.filter((s) => s.type !== "WRM");
              return <li key={i}><b>{e.series}</b> {exerciseName(e.exerciseId)}<span>{work.length} × {work[0].reps.join("–")}</span></li>;
            })}
          </ol>
        </details>
      ))}
    </section>
  );
}

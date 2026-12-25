import { useLiveQuery } from "dexie-react-hooks";
import { type ReactNode, useEffect, useState } from "react";
import type { Day } from "../data/programs";
import { localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { dayFacts } from "../lib/plan";
import { type Planned, save, setting } from "../lib/records";
import { startWorkout } from "../lib/session";
import { Chips, ExerciseList, Icon, nice, Sheet, Stats } from "./bits";
import { ExerciseSheet } from "./ExerciseSheet";
import { cover, Level, Picture } from "./Picture";

/** One ready-made workout: from a program or on demand. It can be changed while it is being done, never here. */
export function WorkoutView({ db, day, level, kicker, about, planned, programId, note, action, onBack }: {
  db: LocalDb; day: Day; level?: string; /** Where it belongs. */ kicker?: string; about?: string; /** What the calendar keeps. */ planned: Planned; /** Set when it counts toward a program. */ programId: string | null;
  note?: string; /** The third button, next to Schedule and History. */ action: ReactNode; onBack: () => void;
}) {
  const facts = dayFacts(day);
  const [info, setInfo] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"schedule" | "history" | null>(null);
  const [date, setDate] = useState(localDate());
  const [message, setMessage] = useState("");
  const past = useLiveQuery(() => db.workouts.filter((w) => w.day_id === day.id && w.finished_at !== null && !w.deleted).sortBy("started_at"), [db, day.id], []);
  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(""), 4000); return () => clearTimeout(t); }, [message]);
  return (
    <>
      <div className="pagebar over"><button className="round" aria-label="Back" onClick={onBack}><Icon name="back" /></button></div>
      <header className="hero">
        <Picture whole className="wide" exercise={cover(day)} level={level} />
        <p className="tags"><Level name={level} />{kicker && <span className="muted">{kicker}</span>}</p>
        <h1>{day.title}</h1>{about && <p className="muted">{about}</p>}<Chips items={facts.muscles} />
      </header>
      <div className="actions">
        <button onClick={() => setSheet("schedule")}><Icon name="date" />Schedule</button>
        <button onClick={() => setSheet("history")}><Icon name="clock" />History</button>
        {action}
      </div>
      <p role="status" className="muted center">{message}</p>
      <h2>Workout Overview</h2>
      {day.exercises.length === 0 ? <p className="muted">No exercises yet.</p> : (
        <>
          <Stats items={[[facts.exercises, "Exercises"], [facts.sets, "Sets"], [facts.minutes, "Minutes"]]} />
          <ExerciseList exercises={day.exercises} level={level} onInfo={setInfo} />
          <h2>Equipment list ({facts.equipment.length})</h2>
          <p className="muted">{facts.equipment.join(", ")}</p>
          <p className="muted">{note && `${note} `}You can swap, add or leave out exercises once you start. That counts for the day only.</p>
          <div className="dock"><button className="primary" onClick={async () => startWorkout(db, day, programId, await setting<Unit>(db, "unit", "lb"))}>Start Workout</button></div>
        </>
      )}
      {info && <ExerciseSheet db={db} id={info} onClose={() => setInfo(null)} />}
      {sheet === "schedule" && (
        <Sheet title="Schedule" onClose={() => setSheet(null)}>
          <label>Day<input type="date" min={localDate()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <button className="primary" disabled={!date || date < localDate()} onClick={async () => {
            await save(db, "planned", planned, date);
            setSheet(null); setMessage(`Scheduled for ${nice(date)}`);
          }}>Add to calendar</button>
        </Sheet>
      )}
      {sheet === "history" && (
        <Sheet title={`${day.title} history`} onClose={() => setSheet(null)}>
          {past.length === 0 ? <p className="muted">You haven't done this one yet.</p> : <ol className="plain">{[...past].reverse().map((w) => <li key={w.id}>{nice(w.local_date)}<span>Completed</span></li>)}</ol>}
        </Sheet>
      )}
    </>
  );
}

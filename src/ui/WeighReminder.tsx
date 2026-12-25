import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { localDate } from "../lib/dates";
import type { LocalDb } from "../lib/db";
import type { Unit } from "../lib/metrics";
import { type Profile, weekday } from "../lib/profile";
import { onDay, setting } from "../lib/records";
import { WeighIn } from "./Progress";

/** Shows on the days picked in the profile, until the weight is in. */
export function WeighReminder({ db }: { db: LocalDb }) {
  const [weighing, setWeighing] = useState(false);
  const due = useLiveQuery(async () => {
    const today = localDate(), { weighDays = [] } = await setting<Profile>(db, "profile", {});
    return weighDays.includes(weekday(today)) && !(await onDay(db, "weigh", today)).length ? await setting<Unit>(db, "unit", "lb") : null;
  }, [db]);
  if (!due) return null;
  return (
    <section className="card reminder split" aria-label="Weigh-in reminder">
      <h2>Weigh-in day</h2><button onClick={() => setWeighing(true)}>Weigh In</button>
      {weighing && <WeighIn db={db} unit={due} onClose={() => setWeighing(false)} />}
    </section>
  );
}

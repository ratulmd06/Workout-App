import { useLiveQuery } from "dexie-react-hooks";
import type { LocalDb } from "../lib/db";
import { onDemandRoutines } from "../lib/ownPrograms";
import { dayFacts, routineDay } from "../lib/plan";
import { setSetting, setting } from "../lib/records";
import { Icon } from "./bits";
import { cover, Level, Picture } from "./Picture";
import { WorkoutView } from "./WorkoutView";

const ALL = "All", FAVORITES = "Favorites";
/** The order of the tabs. A tag that isn't here comes last. */
const ORDER = ["Under 40 min", "Light Equipment", "Push", "Pull", "Legs", "Chest", "Back", "Shoulders", "Arms", "Core", "Warm-Up & Rehab"];
const place = (tag: string) => (ORDER.indexOf(tag) + ORDER.length + 1) % (ORDER.length + 1);

/** Ready-made single workouts for any day, by kind. */
export function OnDemand({ db, tag, onTag, openId, onOpen }: { db: LocalDb; tag: string; onTag: (t: string) => void; openId: string | null; onOpen: (id: string | null) => void }) {
  const data = useLiveQuery(async () => {
    const [list, favorites] = await Promise.all([onDemandRoutines(db), setting<string[]>(db, "favorites", [])]);
    return { list, favorites };
  }, [db]);
  if (!data) return null;
  const { list, favorites } = data;
  const open = list.find((r) => r.id === openId);
  if (open) {
    const liked = favorites.includes(open.id);
    return <WorkoutView db={db} day={routineDay(open.id, open.data)} level={open.data.onDemand!.level} about={open.data.onDemand!.about} programId={null} onBack={() => onOpen(null)}
      planned={{ title: open.data.title, routineId: open.id }}
      action={<button aria-pressed={liked} className={liked ? "liked" : undefined} onClick={() => void setSetting(db, "favorites", liked ? favorites.filter((f) => f !== open.id) : [...favorites, open.id])}><Icon name="star" />Favorite</button>} />;
  }
  const tabs = [ALL, FAVORITES, ...[...new Set(list.flatMap((r) => r.data.onDemand!.tags))].sort((a, b) => place(a) - place(b))];
  const shown = tabs.includes(tag) ? tag : ALL;
  const some = list.filter((r) => shown === ALL || (shown === FAVORITES ? favorites.includes(r.id) : r.data.onDemand!.tags.includes(shown)));
  return (
    <section>
      <h1>On Demand</h1>
      <p className="muted">Single workouts for any day. They don't move your program.</p>
      <div className="filters" role="group" aria-label="Kind">{tabs.map((t) => <button key={t} aria-pressed={t === shown} onClick={() => onTag(t)}>{t}</button>)}</div>
      {some.length === 0 && <p className="muted">{shown === FAVORITES ? "Open a workout and tap Favorite to keep it here." : "No workouts yet."}</p>}
      <ul className="cards demand">
        {some.map((r, i) => {
          const day = routineDay(r.id, r.data), { level } = r.data.onDemand!;
          const { muscles, minutes, exercises } = dayFacts(day);
          // The first one is shown large.
          return (
            <li key={r.id} className={i === 0 ? "first" : undefined}><button onClick={() => onOpen(r.id)}>
              <Picture whole={i === 0} exercise={cover(day)} level={level} />
              <span className="about"><b>{r.data.title}{favorites.includes(r.id) && <i> ★</i>}</b><span className="muted">{minutes} mins, {exercises} {exercises === 1 ? "exercise" : "exercises"}</span><span className="muted">{muscles.slice(0, 3).join(", ")}</span></span>
              <Level name={level} />
            </button></li>
          );
        })}
      </ul>
    </section>
  );
}

import type { Cloud, CloudSet, CloudWorkout } from "./cloud";
import { addDays, localDate, weekStart } from "./dates";
import type { SharedWeek } from "./streak";

/**
 * A pretend server inside the browser with two made-up people, for the public
 * demo and the tests. It follows the same rules as the real database.
 */
type Owned<T> = T & { user_id: string; synced_at: string };
interface Store { workouts: Owned<CloudWorkout>[]; sets: Owned<CloudSet>[] }

export const DEMO_PEOPLE = [
  { id: "demo-alex", name: "Alex", email: "alex@example.com" },
  { id: "demo-sam", name: "Sam", email: "sam@example.com" },
];
const KEY = "demo-cloud";
const SESSION = "demo-session";
const GOAL = 4;

function seed(): Store {
  const store: Store = { workouts: [], sets: [] };
  const monday = weekStart(localDate());
  for (const p of DEMO_PEOPLE) {
    for (let week = 1; week <= 5; week++) {
      for (const [i, offset] of [0, 1, 3, 4].entries()) {
        const day = addDays(monday, -7 * week + offset);
        const at = `${day}T17:00:00.000Z`;
        const id = `${p.id}-${week}-${i}`;
        store.workouts.push({
          id, user_id: p.id, title: ["Push A", "Pull A", "Legs A", "Push B"][i], program_id: "ppl",
          day_id: ["push_a", "pull_a", "legs_a", "push_b"][i], started_at: at, finished_at: `${day}T18:02:00.000Z`,
          local_date: day, deleted: false, updated_at: at, synced_at: at,
        });
        const lift = ["bench", "row", "squat", "ohp"][i];
        const weight = [155, 145, 205, 95][i] - week * 5;
        for (let n = 0; n < 3; n++) {
          store.sets.push({
            id: `${id}-${n}`, user_id: p.id, workout_id: id, exercise_id: lift, position: n, set_type: "WRK",
            reps: 8, weight, unit: "lb", done_at: at, deleted: false, updated_at: at, synced_at: at,
          });
        }
      }
    }
  }
  return store;
}

export class DemoCloud implements Cloud {
  readonly demo = true;
  private read(): Store {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Store;
    const store = seed();
    localStorage.setItem(KEY, JSON.stringify(store));
    return store;
  }
  private me() {
    const id = localStorage.getItem(SESSION);
    if (!id) throw new Error("Signed out");
    return id;
  }
  private online() { if (!navigator.onLine) throw new Error("Offline"); }

  async signIn(email: string) {
    const person = DEMO_PEOPLE.find((p) => p.email === email);
    if (!person) throw new Error("Unknown login");
    localStorage.setItem(SESSION, person.id);
    return person.id;
  }
  async signOut() { localStorage.removeItem(SESSION); }
  async userId() { return localStorage.getItem(SESSION); }

  private upsert(table: "workouts" | "sets", rows: (CloudWorkout | CloudSet)[]) {
    this.online();
    const me = this.me();
    const store = this.read();
    const all = store[table] as Owned<CloudWorkout | CloudSet>[];
    for (const row of rows) {
      const next = { ...row, user_id: me, synced_at: new Date().toISOString() };
      const at = all.findIndex((r) => r.id === row.id);
      if (at < 0) all.push(next);
      else if (all[at].user_id !== me) throw new Error("Not your row");
      else if (row.updated_at >= all[at].updated_at) all[at] = next;
    }
    localStorage.setItem(KEY, JSON.stringify(store));
  }
  async pushWorkouts(rows: CloudWorkout[]) { this.upsert("workouts", rows); }
  async pushSets(rows: CloudSet[]) { this.upsert("sets", rows); }
  async pullWorkouts(since: string) {
    this.online();
    return this.read().workouts.filter((r) => r.user_id === this.me() && r.synced_at > since);
  }
  async pullSets(since: string) {
    this.online();
    return this.read().sets.filter((r) => r.user_id === this.me() && r.synced_at > since);
  }
  async sharedWeeks() {
    this.online();
    const me = this.me();
    const { workouts } = this.read();
    const now = weekStart(localDate());
    const hit = (mine: boolean, week: string) => workouts.filter((w) =>
      (w.user_id === me) === mine && !w.deleted && weekStart(w.local_date) === week).length >= GOAL;
    const weeks: SharedWeek[] = [];
    for (let w = addDays(now, -35); w <= now; w = addDays(w, 7)) {
      weeks.push({ week_start: w, me_hit: hit(true, w), partner_hit: hit(false, w) });
    }
    return weeks;
  }
  async partnerName() {
    return DEMO_PEOPLE.find((p) => p.id !== this.me())?.name ?? null;
  }
}

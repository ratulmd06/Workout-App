import type { Cloud, CloudRecord, CloudSet, CloudWorkout, Me } from "./cloud";
import { addDays, localDate, weekStart } from "./dates";
import type { SharedWeek } from "./streak";

/**
 * A pretend server inside the browser with two made-up people, for the public
 * demo and the tests. It follows the same rules as the real database.
 */
type Owned<T> = T & { user_id: string; synced_at: string };
interface Store { workouts: Owned<CloudWorkout>[]; sets: Owned<CloudSet>[]; records: Owned<CloudRecord>[]; people: Record<string, Me> }

export const DEMO_PEOPLE = [
  { id: "demo-alex", name: "Alex", email: "alex@example.com" },
  { id: "demo-sam", name: "Sam", email: "sam@example.com" },
];
const KEY = "demo-cloud-2";
const SESSION = "demo-session";

function seed(): Store {
  const store: Store = { workouts: [], sets: [], records: [], people: Object.fromEntries(DEMO_PEOPLE.map((p) => [p.id, { name: p.name, goal: 4 }])) };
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
        const lift = ["incline_db", "row", "squat", "machine_shoulder"][i];
        const weight = [75, 145, 205, 95][i] - week * 5;
        for (let n = 0; n < 3; n++) {
          store.sets.push({
            id: `${id}-${n}`, user_id: p.id, workout_id: id, exercise_id: lift, position: n, set_type: "WRK",
            reps: 8, weight, unit: "lb", done_at: at, note: "", deleted: false, updated_at: at, synced_at: at,
          });
        }
      }
    }
    const add = (id: string, kind: CloudRecord["kind"], day: string | null, data: object) =>
      store.records.push({ id, kind, day, data, user_id: p.id, deleted: false, updated_at: `${addDays(monday, -40)}T00:00:00.000Z`, synced_at: `${addDays(monday, -40)}T00:00:00.000Z` });
    const alex = p.name === "Alex";
    add("setting:body", "setting", null, { value: { sex: alex ? "male" : "female", birth: "1998-04-12", heightCm: alex ? 180 : 168, activity: "moderate", goal: alex ? "cut" : "recomp" } });
    for (let i = 1; i <= 36; i++) {
      const day = addDays(localDate(), -i);
      if (i % 3 === 0) add(`weigh-${i}`, "weigh", day, { weight: Math.round(((alex ? 184 : 146) + i * 0.12 + (i % 2 ? 0.4 : -0.3)) * 10) / 10, unit: "lb", at: `${day}T13:00:00.000Z` });
      if (i % 9 !== 0) {
        add(`food-${i}-a`, "food", day, { name: "Oats, dry", serving: "40 g", qty: 2, hour: 8, kcal: 152, protein: 5.3, carbs: 27, fat: 2.8 });
        add(`food-${i}-b`, "food", day, { name: "Chicken breast, cooked", serving: "100 g", qty: 2, hour: 13, kcal: 165, protein: 31, carbs: 0, fat: 3.6 });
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
  private id() {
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
  async needsSignIn() { return false; }
  async changePassword() { throw new Error("The demo has no passwords"); }
  async userId() { return localStorage.getItem(SESSION); }

  private upsert(table: "workouts" | "sets" | "records", rows: (CloudWorkout | CloudSet | CloudRecord)[]) {
    this.online();
    const me = this.id();
    const store = this.read();
    const all = store[table] as Owned<CloudWorkout | CloudSet | CloudRecord>[];
    for (const row of rows) {
      const next = { ...row, user_id: me, synced_at: new Date().toISOString() };
      const at = all.findIndex((r) => r.id === row.id && (table !== "records" || r.user_id === me));
      if (at < 0) all.push(next);
      else if (all[at].user_id !== me) throw new Error("Not your row");
      else if (row.updated_at >= all[at].updated_at) all[at] = next;
    }
    localStorage.setItem(KEY, JSON.stringify(store));
  }
  async pushWorkouts(rows: CloudWorkout[]) { this.upsert("workouts", rows); }
  async pushSets(rows: CloudSet[]) { this.upsert("sets", rows); }
  async pushRecords(rows: CloudRecord[]) { this.upsert("records", rows); }
  async pullRecords(since: string) {
    this.online();
    return this.read().records.filter((r) => r.user_id === this.id() && r.synced_at > since);
  }
  async me() { this.online(); return this.read().people[this.id()]; }
  private change(patch: Partial<Me>) {
    this.online();
    const store = this.read();
    store.people[this.id()] = { ...store.people[this.id()], ...patch };
    localStorage.setItem(KEY, JSON.stringify(store));
  }
  async setName(name: string) { this.change({ name }); }
  async setGoal(_week: string, goal: number) { this.change({ goal }); }
  async pullWorkouts(since: string) {
    this.online();
    return this.read().workouts.filter((r) => r.user_id === this.id() && r.synced_at > since);
  }
  async pullSets(since: string) {
    this.online();
    return this.read().sets.filter((r) => r.user_id === this.id() && r.synced_at > since);
  }
  async sharedWeeks() {
    this.online();
    const me = this.id();
    const { workouts, people } = this.read();
    const goal = (mine: boolean) => Object.entries(people).find(([id]) => (id === me) === mine)![1].goal;
    const now = weekStart(localDate());
    const hit = (mine: boolean, week: string) => workouts.filter((w) =>
      (w.user_id === me) === mine && !w.deleted && weekStart(w.local_date) === week).length >= goal(mine);
    const weeks: SharedWeek[] = [];
    for (let w = addDays(now, -35); w <= now; w = addDays(w, 7)) {
      weeks.push({ week_start: w, me_hit: hit(true, w), partner_hit: hit(false, w) });
    }
    return weeks;
  }
  async partnerName() {
    const me = this.id();
    return Object.entries(this.read().people).find(([id]) => id !== me)?.[1].name ?? null;
  }
}

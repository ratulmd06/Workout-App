import type { Cloud, CloudRecord, CloudSet, CloudWorkout, Me } from "./cloud";
import type { PlannedExercise } from "../data/programs";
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
const KEY = "demo-cloud-8";
const SESSION = "demo-session";

/** A sample program for the made-up people. Real accounts start with none. */
const lift = (series: string, exerciseId: string, count: number, reps: [number, number], rest: number, warmups = 0): PlannedExercise => ({
  series, exerciseId, sets: [
    ...Array.from({ length: warmups }, () => ({ type: "WRM" as const, reps: [10, 10] as [number, number], rest: 60 })),
    ...Array.from({ length: count }, () => ({ type: "WRK" as const, reps, rest })),
  ],
});
const SAMPLE: { id: string; title: string; exercises: PlannedExercise[] }[] = [
  { id: "sample-push-a", title: "Push A", exercises: [lift("A", "incline_db", 3, [8, 10], 150, 2), lift("B", "machine_shoulder", 3, [8, 12], 90), lift("C1", "lateral", 3, [12, 15], 15), lift("C2", "pushdown", 3, [10, 12], 60)] },
  { id: "sample-pull-a", title: "Pull A", exercises: [lift("A", "row", 3, [8, 10], 150, 2), lift("B", "pulldown", 3, [10, 12], 90), lift("C1", "cable_rear", 3, [12, 15], 15), lift("C2", "db_curl", 3, [10, 12], 60)] },
  { id: "sample-legs-a", title: "Legs A", exercises: [lift("A", "squat", 3, [6, 8], 180, 2), lift("B", "rdl", 3, [8, 10], 120), lift("C", "leg_ext", 3, [12, 15], 60), lift("D", "seat_calf", 4, [12, 15], 45)] },
  { id: "sample-push-b", title: "Push B", exercises: [lift("A", "machine_shoulder", 3, [8, 10], 150, 2), lift("B", "plate_press", 3, [8, 12], 90), lift("C", "cable_fly", 3, [12, 15], 60), lift("D", "rope_ext", 3, [10, 12], 60)] },
];
const held = (series: string, exerciseId: string, count: number, seconds: number, rest: number): PlannedExercise => ({
  series, exerciseId, sets: Array.from({ length: count }, () => ({ type: "WRK" as const, reps: [seconds, seconds] as [number, number], rest, timed: true })),
});
const ON_DEMAND = [
  { id: "sample-hotel", title: "Hotel Room Circuit", exercises: [held("A", "jump_squat", 3, 30, 30), held("B", "pushup", 3, 40, 40), held("C", "ab_wheel", 3, 30, 30)], onDemand: { level: "Beginner", order: 1, tags: ["Under 40 min", "Light Equipment"], about: "No gym, no problem." } },
  { id: "sample-arms", title: "Quick Arms", exercises: [lift("A", "close_bench", 3, [8, 10], 90), lift("B", "incline_curl", 3, [10, 12], 60), lift("C", "rope_pushdown", 3, [12, 15], 45), lift("D", "hammer", 3, [12, 15], 45)], onDemand: { level: "Intermediate", order: 2, tags: ["Arms", "Under 40 min"] } },
];
const SAMPLE_PROGRAM = { name: "Sample Split", level: "Intermediate", group: "Physique", rounds: 4, days: ["sample-push-a", "sample-pull-a", "rest", "sample-legs-a", "sample-push-b", "rest", "rest"] };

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
          id, user_id: p.id, title: SAMPLE[i].title, program_id: "program:sample",
          day_id: SAMPLE[i].id, started_at: at, finished_at: `${day}T18:02:00.000Z`,
          local_date: day, deleted: false, updated_at: at, synced_at: at,
        });
        const main = SAMPLE[i].exercises[0].exerciseId;
        const weight = [75, 145, 205, 95][i] - week * 5;
        for (let n = 0; n < 3; n++) {
          store.sets.push({
            id: `${id}-${n}`, user_id: p.id, workout_id: id, exercise_id: main, position: n, set_type: "WRK",
            reps: 8, weight, unit: "lb", done_at: at, note: "", deleted: false, updated_at: at, synced_at: at,
          });
        }
      }
    }
    const add = (id: string, kind: CloudRecord["kind"], day: string | null, data: object) =>
      store.records.push({ id, kind, day, data, user_id: p.id, deleted: false, updated_at: `${addDays(monday, -40)}T00:00:00.000Z`, synced_at: `${addDays(monday, -40)}T00:00:00.000Z` });
    for (const { id, ...workout } of [...SAMPLE, ...ON_DEMAND]) add(id, "routine", null, workout);
    add("program:sample", "setting", null, { value: SAMPLE_PROGRAM });
    add("setting:plan", "setting", null, { value: { programId: "program:sample", level: "Intermediate", startedOn: `${monday}T00:00:00.000Z` } });
    const alex = p.name === "Alex";
    add("setting:profile", "setting", null, { value: alex ? { birth: "1996-04-12", heightCm: 180.3, level: "Intermediate", goal: "Build Muscle" } : { birth: "1998-09-03", heightCm: 167.6, level: "Beginner", goal: "Get Stronger" } });
    add("setting:backupLater", "setting", null, { value: addDays(localDate(), 14) });
    for (let i = 1; i <= 36; i++) {
      const day = addDays(localDate(), -i);
      if (i % 3 === 0) add(`weigh-${i}`, "weigh", day, { weight: Math.round(((alex ? 184 : 146) + i * 0.12 + (i % 2 ? 0.4 : -0.3)) * 10) / 10, unit: "lb", at: `${day}T13:00:00.000Z` });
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
  async email() { return DEMO_PEOPLE.find((p) => p.id === this.id())?.email ?? null; }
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

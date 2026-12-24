import type { SetRow, WorkoutRow } from "./db";
import { addDays, weekStart } from "./dates";
import { best, type Lift, toUnit, type Unit, volume } from "./metrics";

export interface Facts {
  workouts: number; volumeLb: number; seconds: number; foodDays: number; weighDays: number;
  bestFoodRun: number; bestGoalRun: number; earlyWorkouts: number; lateWorkouts: number; programs: number; routines: number; records: number;
}

/** Longest run of days (or weeks, with step 7) in a row. */
export function longestRun(days: Iterable<string>, step = 1): number {
  const set = new Set(days);
  let longest = 0;
  for (const d of set) {
    if (set.has(addDays(d, -step))) continue;
    let n = 1;
    while (set.has(addDays(d, n * step))) n += 1;
    longest = Math.max(longest, n);
  }
  return longest;
}

/** Days in a row up to today. Today only counts once it is done. */
export function currentRun(days: Iterable<string>, today: string): number {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) { n += 1; d = addDays(d, -1); }
  return n;
}

export const toLift = (s: SetRow): Lift => ({ weight: s.weight!, reps: s.reps!, unit: s.unit });

export function facts(workouts: WorkoutRow[], sets: SetRow[], foodDays: string[], weighDays: string[], goal: number, programs: number, routines: number): Facts {
  const perWeek = new Map<string, number>();
  for (const w of workouts) perWeek.set(weekStart(w.local_date), (perWeek.get(weekStart(w.local_date)) ?? 0) + 1);
  const hour = (w: WorkoutRow) => new Date(w.started_at).getHours();
  const seen = new Map<string, number>();
  let records = 0;
  for (const s of sets.filter((x) => x.set_type !== "WRM").sort((a, b) => a.done_at!.localeCompare(b.done_at!))) {
    const max = best([toLift(s)], "lb").heaviest;
    const old = seen.get(s.exercise_id);
    if (old !== undefined && max > old + 0.01) records += 1;
    seen.set(s.exercise_id, Math.max(old ?? 0, max));
  }
  return {
    workouts: workouts.length,
    volumeLb: volume(sets.map(toLift), "lb"),
    seconds: workouts.reduce((n, w) => n + Math.max(0, Date.parse(w.finished_at!) - Date.parse(w.started_at)) / 1000, 0),
    foodDays: new Set(foodDays).size, weighDays: new Set(weighDays).size,
    bestFoodRun: longestRun(foodDays),
    bestGoalRun: longestRun([...perWeek].filter(([, n]) => n >= goal).map(([w]) => w), 7),
    earlyWorkouts: workouts.filter((w) => hour(w) < 7).length,
    lateWorkouts: workouts.filter((w) => hour(w) >= 21).length,
    programs, routines, records,
  };
}

export interface Medal { id: string; name: string; how: string; xp: number; need: number; have: (f: Facts) => number }
const count = (n: number, name: string, xp: number): Medal => ({ id: `w${n}`, name, how: n === 1 ? "Finish your first workout" : `Finish ${n} workouts`, xp, need: n, have: (f) => f.workouts });
export const MEDALS: Medal[] = [
  count(1, "First Rep", 25), count(5, "Warmed Up", 100), count(10, "Double Digits", 200), count(25, "Regular", 400),
  count(50, "Fifty Strong", 800), count(100, "Century", 1500), count(200, "Iron Habit", 3000), count(300, "Fixture", 5000),
  { id: "goal1", name: "On Target", how: "Hit your weekly goal", xp: 100, need: 1, have: (f) => f.bestGoalRun },
  { id: "goal4", name: "Solid Month", how: "Hit your weekly goal 4 weeks in a row", xp: 500, need: 4, have: (f) => f.bestGoalRun },
  { id: "goal12", name: "Quarter Turn", how: "Hit your weekly goal 12 weeks in a row", xp: 2000, need: 12, have: (f) => f.bestGoalRun },
  { id: "early", name: "First Light", how: "Start a workout before 7 AM", xp: 100, need: 1, have: (f) => f.earlyWorkouts },
  { id: "late", name: "Last Lights", how: "Start a workout after 9 PM", xp: 100, need: 1, have: (f) => f.lateWorkouts },
  { id: "pr10", name: "Moving Up", how: "Beat your heaviest lift 10 times", xp: 300, need: 10, have: (f) => f.records },
  { id: "vol100", name: "Hundred Thousand", how: "Lift 100,000 lb in total", xp: 500, need: 100_000, have: (f) => f.volumeLb },
  { id: "vol1m", name: "Million Pounder", how: "Lift 1,000,000 lb in total", xp: 3000, need: 1_000_000, have: (f) => f.volumeLb },
  { id: "program", name: "Seen Through", how: "Finish a program", xp: 1000, need: 1, have: (f) => f.programs },
  { id: "routine", name: "Architect", how: "Build your own workout", xp: 50, need: 1, have: (f) => f.routines },
  { id: "food1", name: "First Bite", how: "Log food on 1 day", xp: 50, need: 1, have: (f) => f.foodDays },
  { id: "food7", name: "Full Plate", how: "Log food 7 days in a row", xp: 250, need: 7, have: (f) => f.bestFoodRun },
  { id: "food30", name: "Dialed In", how: "Log food 30 days in a row", xp: 1000, need: 30, have: (f) => f.bestFoodRun },
  { id: "weigh10", name: "Scale Check", how: "Weigh in on 10 days", xp: 200, need: 10, have: (f) => f.weighDays },
];
export const xp = (f: Facts) => MEDALS.reduce((n, m) => n + (m.have(f) >= m.need ? m.xp : 0), 0);

export const show = (weight: number, from: Unit, to: Unit) => Math.round(toUnit(weight, from, to) * 10) / 10;

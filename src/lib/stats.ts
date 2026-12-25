import { isLift } from "../data/programs";
import type { SetRow, WorkoutRow } from "./db";
import { addDays, weekStart } from "./dates";
import { best, type Lift, toUnit, type Unit, volume } from "./metrics";

export interface Facts {
  workouts: number; volumeLb: number; seconds: number; weighDays: number;
  bestGoalRun: number; earlyWorkouts: number; lateWorkouts: number; programs: number; routines: number; records: number;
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

export const toLift = (s: SetRow): Lift => ({ weight: s.weight!, reps: s.reps!, unit: s.unit });

export function facts(workouts: WorkoutRow[], sets: SetRow[], weighDays: string[], goal: number, programs: number, routines: number): Facts {
  const perWeek = new Map<string, number>();
  for (const w of workouts) perWeek.set(weekStart(w.local_date), (perWeek.get(weekStart(w.local_date)) ?? 0) + 1);
  const hour = (w: WorkoutRow) => new Date(w.started_at).getHours();
  const seen = new Map<string, number>();
  let records = 0;
  for (const s of sets.filter(isLift).sort((a, b) => a.done_at!.localeCompare(b.done_at!))) {
    const max = best([toLift(s)], "lb").heaviest;
    const old = seen.get(s.exercise_id);
    if (old !== undefined && max > old + 0.01) records += 1;
    seen.set(s.exercise_id, Math.max(old ?? 0, max));
  }
  return {
    workouts: workouts.length,
    volumeLb: volume(sets.map(toLift), "lb"),
    seconds: workouts.reduce((n, w) => n + Math.max(0, Date.parse(w.finished_at!) - Date.parse(w.started_at)) / 1000, 0),
    weighDays: new Set(weighDays).size,
    bestGoalRun: longestRun([...perWeek].filter(([, n]) => n >= goal).map(([w]) => w), 7),
    earlyWorkouts: workouts.filter((w) => hour(w) < 7).length,
    lateWorkouts: workouts.filter((w) => hour(w) >= 21).length,
    programs, routines, records,
  };
}

/** Map.groupBy, which older iPhones don't have. */
export function groupBy<T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item), group = groups.get(key);
    if (group) group.push(item); else groups.set(key, [item]);
  }
  return groups;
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
  { id: "weigh10", name: "Scale Check", how: "Weigh in on 10 days", xp: 200, need: 10, have: (f) => f.weighDays },
];
export const xp = (f: Facts) => MEDALS.reduce((n, m) => n + (m.have(f) >= m.need ? m.xp : 0), 0);

export const show = (weight: number, from: Unit, to: Unit) => Math.round(toUnit(weight, from, to) * 10) / 10;

/** Working sets per main muscle since a day, most first. Holds count, warm-ups don't. */
export function setsPerMuscle(workouts: WorkoutRow[], sets: SetRow[], since: string, muscleOf: (exerciseId: string) => string): [string, number][] {
  const recent = new Set(workouts.filter((w) => w.local_date >= since).map((w) => w.id));
  const count = new Map<string, number>();
  for (const s of sets) {
    const muscle = muscleOf(s.exercise_id);
    if (muscle && s.set_type !== "WRM" && recent.has(s.workout_id)) count.set(muscle, (count.get(muscle) ?? 0) + 1);
  }
  return [...count].sort(([a, n], [b, m]) => m - n || a.localeCompare(b));
}

export interface Top { exerciseId: string; day: string; estMax: number; /** How much it beat the best of earlier days by. Null the first time. */ gain: number | null }
/** The best estimated 1-rep max of every lift and the day it was set, newest first. */
export function topLifts(workouts: WorkoutRow[], sets: SetRow[], unit: Unit): Top[] {
  const dayOf = new Map(workouts.map((w) => [w.id, w.local_date]));
  const byLift = groupBy(sets.filter(isLift), (s) => s.exercise_id);
  return [...byLift].flatMap(([exerciseId, rows]) => {
    const days = [...groupBy(rows, (s) => dayOf.get(s.workout_id)!)].sort(([a], [b]) => a.localeCompare(b));
    let top: Top | null = null;
    for (const [day, lifts] of days) {
      const { estMax } = best(lifts.map(toLift), unit);
      if (estMax > (top?.estMax ?? 0) + 0.01) top = { exerciseId, day, estMax, gain: top && estMax - top.estMax };
    }
    return top ? [top] : [];
  }).sort((a, b) => b.day.localeCompare(a.day) || b.estMax - a.estMax);
}

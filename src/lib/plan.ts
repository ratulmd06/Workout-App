import { exerciseInfo } from "../data/exercises";
import { type Day, type Phase, program, type Program } from "../data/programs";
import { addDays } from "./dates";
import type { LocalDb } from "./db";
import { all, type Planned, type Routine, setSetting, setting } from "./records";
import type { Plan } from "./session";

/** One day of a program. `number` counts from the start of its phase, and `day` is null on a rest day. */
export interface ProgramDay { day: Day | null; number: number; week: number; phase: Phase }
export interface NextUp extends ProgramDay { day: Day; done: boolean }

export const programDays = (p: Program): ProgramDay[] => p.phases.flatMap((phase) => phase.schedule.map((id, i) => ({
  day: phase.days.find((d) => d.id === id) ?? null, number: i + 1, week: phase.weeks[0] + Math.floor(i / 7), phase,
})));

/** The next workout in order. Missing a day shifts the plan instead of skipping work. */
export function nextUp(p: Program, finished: number): NextUp {
  const workouts = programDays(p).filter((d) => d.day !== null) as (ProgramDay & { day: Day })[];
  return { ...workouts[Math.min(finished, workouts.length - 1)], done: finished >= workouts.length };
}

/** Days behind you, rest days included. */
export const daysDone = (p: Program, next: NextUp) => next.done ? programDays(p).length : programDays(p).findIndex((d) => d.phase === next.phase && d.number === next.number);

export function programLength(p: Program): string {
  const weeks = p.phases.at(-1)!.weeks[1];
  return `${weeks} ${weeks === 1 ? "week" : "weeks"}${p.phases.length > 1 ? `, ${p.phases.length} phases` : ""}`;
}

/** Starts from the first day, or from the first day of a phase. Finished workouts stay in the logs. */
export async function startPlan(db: LocalDb, p: Program, phase = p.phases[0]) {
  const skip = programDays(p).filter((d) => d.day && p.phases.indexOf(d.phase) < p.phases.indexOf(phase)).length;
  await setSetting(db, "plan", { programId: p.id, level: "Intermediate", startedOn: new Date().toISOString(), skip } satisfies Plan);
}

/** Leaves the program. Nothing that was logged is touched. */
export const endPlan = (db: LocalDb) => setSetting(db, "plan", null);

const LIFT_SECONDS = 40;
/** Sets, a rough length in minutes, and the muscles a workout trains, most used first. */
export function dayFacts(day: Day) {
  const sets = day.exercises.flatMap((e) => e.sets);
  const seconds = sets.reduce((n, s) => n + (s.timed ? s.reps[1] : LIFT_SECONDS) + s.rest, 0);
  const used = day.exercises.map((e) => exerciseInfo(e.exerciseId));
  return {
    exercises: day.exercises.length, sets: sets.length, minutes: Math.ceil(seconds / 300) * 5,
    muscles: [...new Set([...used.map((e) => e.primary), ...used.flatMap((e) => e.secondary)])].filter(Boolean),
    equipment: [...new Set(used.map((e) => e.equipment))].filter(Boolean),
  };
}

/** "4", or "3–5" when it differs. */
export const span = (values: number[]) => {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return low === high ? `${low}` : `${low}–${high}`;
};

export const routineDay = (id: string, r: Routine): Day => ({ id, title: r.title, exercises: r.exercises });

/** The workout behind a calendar entry, or null if it was deleted since. */
export async function plannedDay(db: LocalDb, p: Planned): Promise<{ day: Day; programId: string | null } | null> {
  if (p.routineId) {
    const r = (await all(db, "routine")).find((x) => x.id === p.routineId);
    return r ? { day: routineDay(r.id, r.data), programId: null } : null;
  }
  const day = p.programId ? program(p.programId)?.phases.flatMap((x) => x.days).find((d) => d.id === p.dayId) : undefined;
  return day ? { day, programId: p.programId! } : null;
}

export async function finishedInPlan(db: LocalDb, plan: Plan): Promise<number> {
  return (plan.skip ?? 0) + await db.workouts.where("local_date").aboveOrEqual(addDays(plan.startedOn.slice(0, 10), -1)).filter((w) => w.program_id === plan.programId && w.finished_at !== null && !w.deleted && w.started_at >= plan.startedOn).count();
}

/** Remembers a finished program once, for the totals and medals. */
export async function noteFinishedProgram(db: LocalDb) {
  const plan = await setting<Plan | null>(db, "plan", null);
  const prog = plan && program(plan.programId);
  if (!plan || !prog || !nextUp(prog, await finishedInPlan(db, plan)).done) return;
  const key = `${plan.programId}@${plan.startedOn}`;
  const list = await setting<string[]>(db, "finishedPrograms", []);
  if (!list.includes(key)) await setSetting(db, "finishedPrograms", [...list, key]);
}

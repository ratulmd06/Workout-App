import { type Day, daysPerWeek, type Phase, program, type Program } from "../data/programs";
import type { LocalDb } from "./db";
import { all, type Planned, type Routine, setSetting, setting } from "./records";
import type { Plan } from "./session";

export interface NextUp { day: Day; phase: Phase; week: number; done: boolean }

/** The next workout in order. Missing a day shifts the plan instead of skipping work. */
export function nextUp(program: Program, plan: Plan, finished: number): NextUp {
  const perWeek = daysPerWeek(program, plan.level);
  const total = perWeek * program.weeks;
  const at = Math.min(finished, total - 1);
  const week = Math.floor(at / perWeek) + 1;
  const phase = program.phases[plan.level].find((p) => week >= p.weeks[0] && week <= p.weeks[1])!;
  const order = program.schedule[plan.level].filter((d) => d !== "rest");
  return { day: phase.days.find((d) => d.id === order[at % perWeek])!, phase, week, done: finished >= total };
}

export const routineDay = (id: string, r: Routine): Day => ({ id, title: r.title, exercises: r.exercises });

/** The workout behind a calendar entry, or null if it was deleted since. */
export async function plannedDay(db: LocalDb, p: Planned, phase = 0): Promise<{ day: Day; programId: string | null } | null> {
  if (p.routineId) {
    const r = (await all(db, "routine")).find((x) => x.id === p.routineId);
    return r ? { day: routineDay(r.id, r.data), programId: null } : null;
  }
  const day = p.programId && p.level ? program(p.programId)?.phases[p.level][phase]?.days.find((d) => d.id === p.dayId) : undefined;
  return day ? { day, programId: p.programId! } : null;
}

export async function finishedInPlan(db: LocalDb, plan: Plan): Promise<number> {
  return db.workouts.filter((w) => w.program_id === plan.programId && w.finished_at !== null && !w.deleted && w.started_at >= plan.startedOn).count();
}

/** Remembers a finished program once, for the totals and medals. */
export async function noteFinishedProgram(db: LocalDb) {
  const plan = await setting<Plan | null>(db, "plan", null);
  const prog = plan && program(plan.programId);
  if (!plan || !prog || !nextUp(prog, plan, await finishedInPlan(db, plan)).done) return;
  const key = `${plan.programId}@${plan.startedOn}`;
  const list = await setting<string[]>(db, "finishedPrograms", []);
  if (!list.includes(key)) await setSetting(db, "finishedPrograms", [...list, key]);
}

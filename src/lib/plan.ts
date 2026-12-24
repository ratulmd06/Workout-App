import { type Day, daysPerWeek, type Phase, type Program } from "../data/programs";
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

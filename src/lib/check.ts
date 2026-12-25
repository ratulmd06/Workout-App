import { SET_NAMES } from "../data/programs";
import type { Kind } from "./db";

/**
 * Checks the shape of rows that come from outside this phone: the cloud or a
 * backup file. One damaged entry must never stop a screen from opening.
 */
type Any = Record<string, unknown>;
const obj = (v: unknown): v is Any => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (...v: unknown[]) => v.every((x) => typeof x === "string");
const numbers = (...v: unknown[]) => v.every((x) => typeof x === "number" && Number.isFinite(x));
const list = (v: unknown, ok: (x: unknown) => boolean) => Array.isArray(v) && v.every(ok);
const time = (v: unknown) => typeof v === "string" && !Number.isNaN(Date.parse(v));
const date = (v: unknown) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && time(v);
const unit = (v: unknown) => v === "lb" || v === "kg";
const setType = (v: unknown) => typeof v === "string" && Object.hasOwn(SET_NAMES, v);
const base = (r: unknown): r is Any => obj(r) && text(r.id) && typeof r.deleted === "boolean" && time(r.updated_at);

export const goodWorkout = (r: unknown) => base(r) && text(r.title) && time(r.started_at) && date(r.local_date) && (r.finished_at === null || time(r.finished_at));
/** Postgres sends a weight as text or a number, depending on the client. */
export const goodSet = (r: unknown) => base(r) && text(r.workout_id, r.exercise_id) && numbers(r.position) && setType(r.set_type) && unit(r.unit)
  && (r.done_at === null || (time(r.done_at) && numbers(r.reps) && r.weight !== null && Number.isFinite(Number(r.weight))));

const nutrients = (d: Any) => text(d.name, d.serving) && numbers(d.kcal, d.protein, d.carbs, d.fat);
const food = (d: unknown) => obj(d) && nutrients(d) && numbers(d.qty, d.hour);
const planned = (e: unknown) => obj(e) && text(e.series, e.exerciseId) && (e.note === undefined || text(e.note)) && Array.isArray(e.sets) && e.sets.length > 0
  && list(e.sets, (s) => obj(s) && setType(s.type) && numbers(s.rest) && Array.isArray(s.reps) && s.reps.length === 2 && numbers(...s.reps));

function goodSetting(id: string, v: unknown): boolean {
  if (id.startsWith("program:")) return obj(v) && text(v.name) && numbers(v.rounds) && (v.rounds as number) >= 1 && list(v.days, (d) => text(d)) && (v.moved === undefined || list(v.moved, (d) => text(d))) && (v.level === undefined || text(v.level)) && (v.about === undefined || text(v.about)) && (v.group === undefined || text(v.group))
    && (v.later === undefined || list(v.later, (x) => obj(x) && numbers(x.rounds) && (x.rounds as number) >= 1 && list(x.days, (d) => text(d)) && (x.moved === undefined || list(x.moved, (d) => text(d)))));
  if (id.startsWith("details:")) return obj(v) && Object.values(v).every(obj);
  switch (id) {
    case "setting:plan": return v === null || (obj(v) && text(v.programId) && time(v.startedOn) && (v.skip === undefined || numbers(v.skip)));
    case "setting:openWorkout": return v === null || (obj(v) && goodWorkout(v.workout) && list(v.sets, goodSet));
    case "setting:body": return v === null || (obj(v) && text(v.sex, v.birth, v.activity, v.goal) && numbers(v.heightCm));
    case "setting:macros": return v === null || (obj(v) && numbers(v.kcal, v.protein, v.carbs, v.fat));
    case "setting:finishedPrograms": case "setting:favorites": return list(v, (x) => text(x));
    case "setting:dashboard": return obj(v) && list(v.order, (x) => text(x)) && list(v.off, (x) => text(x));
    case "setting:todayChanges": return v === null || (obj(v) && date(v.date) && obj(v.days) && Object.values(v.days).every((d) => list(d, planned)));
    case "setting:profile": return obj(v) && (v.birth === undefined || date(v.birth)) && (v.heightCm === undefined || numbers(v.heightCm)) && (v.level === undefined || text(v.level)) && (v.goal === undefined || text(v.goal)) && (v.weighDays === undefined || list(v.weighDays, (x) => numbers(x)));
    case "setting:unit": return unit(v);
    default: return true;
  }
}

const KINDS: Record<Kind, (d: Any, r: Any) => boolean> = {
  weigh: (d, r) => date(r.day) && numbers(d.weight) && unit(d.unit) && time(d.at),
  food: (d, r) => date(r.day) && food(d),
  savedFood: (d) => nutrients(d) && (d.items === undefined || list(d.items, food)),
  routine: (d) => text(d.title) && list(d.exercises, planned) && (d.onDemand === undefined || (obj(d.onDemand) && text(d.onDemand.level) && numbers(d.onDemand.order) && list(d.onDemand.tags, (x) => text(x)))),
  exercise: (d) => text(d.name, d.primary, d.equipment) && list(d.secondary, (x) => text(x)) && (d.how === undefined || text(d.how)) && (d.move === undefined || text(d.move)),
  planned: (d, r) => date(r.day) && text(d.title),
  setting: (d, r) => goodSetting(r.id as string, d.value),
};
export const goodRecord = (r: unknown) => base(r) && obj(r.data) && typeof r.kind === "string" && Object.hasOwn(KINDS, r.kind) && KINDS[r.kind as Kind](r.data, r);

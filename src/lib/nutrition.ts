import { toUnit, type Unit } from "./metrics";
import type { Body, Food, Macros, Nutrients } from "./records";

export type Sex = "male" | "female";
export const ACTIVITY = {
  sedentary: { label: "Sedentary", hint: "Little walking, no lifting", factor: 1.2 },
  light: { label: "Lightly active", hint: "Lifting 1–3 days a week", factor: 1.375 },
  moderate: { label: "Moderately active", hint: "Lifting 3–5 days a week", factor: 1.55 },
  very: { label: "Very active", hint: "Lifting 5–6 days and lots of steps", factor: 1.725 },
  extreme: { label: "Extremely active", hint: "Two sessions a day or a physical job", factor: 1.9 },
} as const;
export type Activity = keyof typeof ACTIVITY;
export const GOALS = {
  cut: { label: "Cut", change: -500 },
  recomp: { label: "Recomp", change: -250 },
  maintain: { label: "Maintain", change: 0 },
  perform: { label: "Perform", change: 100 },
  bulk: { label: "Lean bulk", change: 200 },
} as const;
export type Goal = keyof typeof GOALS;

export function ageOn(birth: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  return today.slice(5) < birth.slice(5) ? years - 1 : years;
}

export interface Targets extends Macros { resting: number; maintenance: number; change: number }

/** Harris-Benedict resting calories × activity + goal. Protein 1.2 g/lb, fat 30%, carbs the rest. */
export function targets(body: Body, weight: number, unit: Unit, today: string): Targets {
  const kg = toUnit(weight, unit, "kg");
  const age = ageOn(body.birth, today);
  const resting = body.sex === "male"
    ? 66.5 + 13.75 * kg + 5.003 * body.heightCm - 6.755 * age
    : 655.1 + 9.563 * kg + 1.85 * body.heightCm - 4.676 * age;
  const maintenance = resting * ACTIVITY[body.activity].factor;
  const change = GOALS[body.goal].change;
  // Never suggest eating below resting needs.
  const kcal = Math.round(Math.max(resting, maintenance + change));
  const fat = Math.round((kcal * 0.3) / 9);
  // For a heavy person on a small target, protein must still leave room.
  const protein = Math.round(Math.min(toUnit(weight, unit, "lb") * 1.2, (kcal * 0.45) / 4));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, resting: Math.round(resting), maintenance: Math.round(maintenance), change };
}

export const macroCalories = (p: number, c: number, f: number, alcohol = 0) => Math.round(p * 4 + c * 4 + f * 9 + alcohol * 7);

const FIELDS = ["kcal", "protein", "carbs", "fat", "fiber", "sugar", "sodium"] as const;
export function scale(n: Nutrients, qty: number): Nutrients {
  const out = {} as Nutrients;
  for (const f of FIELDS) if (n[f] !== undefined) out[f] = Math.round(n[f] * qty * 10) / 10;
  return out;
}
/** Food rows hold amounts for one serving. The quantity is applied here. */
export function total(foods: Pick<Food, "qty" | (typeof FIELDS)[number]>[]): Required<Nutrients> {
  const out: Required<Nutrients> = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 };
  for (const food of foods) for (const f of FIELDS) out[f] += (food[f] ?? 0) * food.qty;
  return out;
}

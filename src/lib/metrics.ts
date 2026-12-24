export type Unit = "lb" | "kg";
const KG_PER_LB = 0.45359237;

export function toUnit(weight: number, from: Unit, to: Unit): number {
  if (from === to) return weight;
  return from === "lb" ? weight * KG_PER_LB : weight / KG_PER_LB;
}

/** Estimated 1-rep max. Above 12 reps the estimate is too loose to be useful. */
export function estimatedMax(weight: number, reps: number): number | null {
  if (weight <= 0 || reps < 1 || reps > 12) return null;
  return reps === 1 ? weight : weight / (1 - 0.025 * reps);
}

export interface Lift { weight: number; reps: number; unit: Unit }

export function volume(lifts: Lift[], unit: Unit): number {
  return lifts.reduce((sum, l) => sum + toUnit(l.weight, l.unit, unit) * l.reps, 0);
}

export interface Best { estMax: number; heaviest: number }

export function best(lifts: Lift[], unit: Unit): Best {
  let estMax = 0;
  let heaviest = 0;
  for (const l of lifts) {
    if (l.reps < 1) continue;
    const w = toUnit(l.weight, l.unit, unit);
    heaviest = Math.max(heaviest, w);
    estMax = Math.max(estMax, estimatedMax(w, l.reps) ?? 0);
  }
  return { estMax, heaviest };
}

/** Which records a new lift breaks, compared with everything before it. */
export function newRecords(lift: Lift, before: Lift[]): ("Estimated 1RM" | "Heaviest lift")[] {
  const old = best(before, lift.unit);
  const now = best([lift], lift.unit);
  const margin = 0.01; // unit conversion noise is not a record
  const out: ("Estimated 1RM" | "Heaviest lift")[] = [];
  if (now.estMax > old.estMax + margin) out.push("Estimated 1RM");
  if (now.heaviest > old.heaviest + margin) out.push("Heaviest lift");
  return out;
}

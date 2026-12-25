import type { Unit } from "./metrics";

/** Kept with the other settings, so it is private and syncs. Every part is optional. */
export interface Profile { birth?: string; heightCm?: number; level?: string; goal?: string; /** Days to step on the scale, 0 for Sunday to 6 for Saturday. */ weighDays?: number[] }

export const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;
export const GOALS = ["Build Muscle", "Lose Fat", "Get Stronger", "Stay Fit"] as const;
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function ageOn(birth: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  return today.slice(5) < birth.slice(5) ? years - 1 : years;
}

export const goodAge = (birth: string, today: string) => { const age = birth ? ageOn(birth, today) : -1; return age >= 10 && age <= 110; };
export const goodWeight = (n: number | null): n is number => n !== null && n >= 20 && n <= 1500;

const CM_PER_INCH = 2.54;
export const toFeet = (cm: number) => { const inches = Math.round(cm / CM_PER_INCH); return { ft: Math.floor(inches / 12), in: inches % 12 }; };
export const fromFeet = (ft: number, inches: number) => Math.round((ft * 12 + inches) * CM_PER_INCH * 10) / 10;
export function heightText(cm: number, unit: Unit): string {
  if (unit === "kg") return `${Math.round(cm)} cm`;
  const h = toFeet(cm);
  return `${h.ft} ft ${h.in} in`;
}

export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
/** Monday first, the way the week runs in the app. */
export const weighDaysText = (days: number[]) => days.length === 7 ? "Every day" : [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d)).map((d) => WEEKDAYS[d]).join(", ");

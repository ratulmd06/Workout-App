export type SetType = "WRM" | "WRK" | "DRP" | "RPS" | "CS" | "BO" | "DNS" | "PK" | "VMA" | "MID" | "PFI";
export const SET_NAMES: Record<SetType, string> = {
  WRM: "Warm-Up", WRK: "Working", DRP: "Drop", RPS: "Rest-Pause", CS: "Cluster", BO: "Back-Off",
  DNS: "Density", PK: "Peak", VMA: "Variable Muscle Action", MID: "Mid-Range Hold + Reps", PFI: "Pre-Fatigue Hold + Reps",
};

export const SET_HELP: Record<SetType, string> = {
  WRM: "A light set to get ready. It doesn't count toward records.",
  WRK: "A normal hard set.",
  DRP: "Straight after your last set, cut the weight by about 20% and keep going.",
  RPS: "Rest 15 seconds after your last set, then do more reps with the same weight.",
  CS: "Split a heavy set into small groups of reps with 10 to 20 seconds between them.",
  BO: "Lower the weight after the heavy sets and do more reps.",
  DNS: "Pick a total number of reps and reach it with as few short rests as you can.",
  PK: "The heaviest set of the day.",
  VMA: "Do your reps, then hold the hardest position.",
  MID: "Hold halfway, then finish with full reps.",
  PFI: "Hold a stretch under load until it's tough, then do as many reps as you can.",
};

export interface PlannedSet { type: SetType; reps: [number, number]; rest: number }
export interface PlannedExercise { series: string; exerciseId: string; tempo?: string; sets: PlannedSet[] }
export interface Day { id: string; title: string; exercises: PlannedExercise[] }
export interface Phase { name: string; weeks: [number, number]; focus: string; days: Day[] }
/** Made from a person's own workouts, see lib/ownPrograms.ts. The app ships with no programs of its own. */
export interface Program {
  id: string; name: string;
  /** Times through the schedule. */
  weeks: number;
  /** The days in order. "rest" is a rest day. */
  schedule: string[];
  phases: Phase[];
}

let mine: Program[] = [];
/** The signed-in person's programs. */
export function setOwnPrograms(list: Program[]) { mine = list; }
export const program = (id: string) => mine.find((p) => p.id === id);
/** One pass through the schedule. It can be longer or shorter than a week. */
export const roundName = (p: Program) => (p.schedule.length === 7 ? "Week" : "Round");
/** 0 to 0 means as many as possible. */
export const repsText = ([low, high]: [number, number]) => (high === 0 ? "Max" : low === high ? `${low}` : `${low}-${high}`);
export const daysPerRound = (p: Program) => p.schedule.filter((d) => d !== "rest").length;

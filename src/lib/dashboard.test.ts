import { describe, expect, it } from "vitest";
import { goodRecord } from "./check";
import { arranged, PARTS } from "./dashboard";
import type { SetRow, WorkoutRow } from "./db";
import { setsPerMuscle, topLifts } from "./stats";

const workout = (id: string, local_date: string) => ({ id, local_date }) as WorkoutRow;
const set = (workout_id: string, exercise_id: string, weight: number, reps: number, more: Partial<SetRow> = {}) =>
  ({ workout_id, exercise_id, weight, reps, unit: "lb", set_type: "WRK", target: "8", ...more }) as SetRow;
const workouts = [workout("old", "2026-12-14"), workout("mid", "2026-12-21"), workout("new", "2026-12-23")];

describe("the dashboard", () => {
  it("keeps the chosen order, drops unknown parts and adds new ones at the end", () => {
    const all = PARTS.map(([id]) => id);
    expect(arranged({ order: [], off: [] })).toEqual(all);
    const mixed = arranged({ order: ["medals", "nonsense", "habits", "medals"], off: [] });
    expect(mixed.slice(0, 2)).toEqual(["medals", "habits"]);
    expect([...mixed].sort()).toEqual([...all].sort());
  });
  it("only takes a sound layout from a backup", () => {
    const record = (value: unknown) => ({ id: "setting:dashboard", kind: "setting", day: null, deleted: false, updated_at: "2026-12-24T00:00:00.000Z", data: { value } });
    expect(goodRecord(record({ order: ["habits"], off: [] }))).toBe(true);
    expect(goodRecord(record({ order: "habits", off: [] }))).toBe(false);
    expect(goodRecord(record(null))).toBe(false);
  });
  it("counts this week's working sets by muscle", () => {
    const muscle = (id: string) => ({ bench: "Chest", fly: "Chest", row: "Back", plank: "Core" })[id] ?? "";
    const sets = [set("old", "row", 100, 8), set("mid", "bench", 100, 8), set("new", "fly", 20, 12), set("new", "bench", 50, 12, { set_type: "WRM" }),
      set("new", "plank", 0, 40, { target: "40s" }), set("new", "gone", 10, 10)];
    expect(setsPerMuscle(workouts, sets, "2026-12-21", muscle)).toEqual([["Chest", 2], ["Core", 1]]);
  });
  it("finds the day of each lift's best and what it beat", () => {
    const sets = [set("new", "bench", 100, 8), set("old", "bench", 95, 8), set("mid", "bench", 100, 8), set("old", "row", 150, 8), set("new", "plank", 0, 40, { target: "40s" })];
    const [bench, row, ...rest] = topLifts(workouts, sets, "lb");
    expect(rest).toEqual([]);
    expect(bench).toMatchObject({ exerciseId: "bench", day: "2026-12-21", estMax: 125 });
    expect(bench.gain).toBeCloseTo(6.25);
    expect(row).toMatchObject({ exerciseId: "row", day: "2026-12-14", gain: null });
  });
});

import { describe, expect, it } from "vitest";
import { addDays, weekStart } from "./dates";
import { estimatedMax, newRecords, volume } from "./metrics";
import { sharedStreak, type SharedWeek } from "./streak";

const MON = "2026-12-21";
/** "b" both hit, "m" only me, "-" nobody; the last letter is this week. */
const weeks = (code: string): SharedWeek[] => [...code].map((c, i) => ({
  week_start: addDays(MON, 7 * (i - code.length + 1)), me_hit: c !== "-", partner_hit: c === "b",
}));
const streak = (code: string) => { const { current, longest, freezes } = sharedStreak(weeks(code), MON); return { current, longest, freezes }; };

describe("shared streak", () => {
  it("grows only when both hit the goal", () => {
    expect(streak("bbb")).toEqual({ current: 3, longest: 3, freezes: 1 });
  });
  it("does not punish a week that isn't over", () => {
    expect(streak("bb-").current).toBe(2);
    expect(streak("bbm").current).toBe(2);
  });
  it("uses a freeze for a missed week, then resets", () => {
    expect(streak("bbm-")).toEqual({ current: 2, longest: 2, freezes: 0 });
    expect(streak("bbmm-")).toEqual({ current: 0, longest: 2, freezes: 0 });
  });
  it("earns a freeze every four weeks in a row, up to two", () => {
    expect(streak("bbbb").freezes).toBe(2);
    expect(streak("bbbbbbbb").freezes).toBe(2);
  });
  it("keeps freezes when there is no streak to protect", () => {
    expect(streak("---").freezes).toBe(1);
  });
  it("handles no data", () => {
    expect(sharedStreak([], MON).current).toBe(0);
  });
});

describe("dates", () => {
  it("starts weeks on Monday, across a year end", () => {
    expect(weekStart("2026-12-27")).toBe("2026-12-21");
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
  });
});

describe("numbers", () => {
  it("matches the reference values", () => {
    expect(estimatedMax(100, 8)).toBeCloseTo(125);
    expect(Math.round(estimatedMax(100, 12)!)).toBe(143);
  });
  it("gives a single its own weight and skips long sets", () => {
    expect(estimatedMax(100, 1)).toBe(100);
    expect(estimatedMax(100, 13)).toBeNull();
  });
  it("adds volume across units", () => {
    expect(volume([{ weight: 100, reps: 10, unit: "lb" }, { weight: 45.359237, reps: 10, unit: "kg" }], "lb")).toBeCloseTo(2000);
  });
  it("reports records only when beaten", () => {
    const old = [{ weight: 100, reps: 8, unit: "lb" as const }];
    expect(newRecords({ weight: 100, reps: 8, unit: "lb" }, old)).toEqual([]);
    expect(newRecords({ weight: 100, reps: 9, unit: "lb" }, old)).toEqual(["Estimated 1RM"]);
    expect(newRecords({ weight: 45.36, reps: 8, unit: "kg" }, old)).toEqual([]);
    expect(newRecords({ weight: 105, reps: 1, unit: "lb" }, old)).toEqual(["Heaviest lift"]);
  });
});

import { exercise } from "../data/exercises";
import { describe, expect, it } from "vitest";
import { daysPerWeek, LEVELS, PROGRAMS } from "../data/programs";
import { addDays, weekStart } from "./dates";
import { estimatedMax, newRecords, volume } from "./metrics";
import { nextUp } from "./plan";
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

describe("push, pull and legs stay apart", () => {
  const allowed = {
    push: ["Chest", "Shoulders", "Triceps"],
    pull: ["Back", "Lower Back", "Rear Delts", "Traps", "Biceps", "Forearms"],
    legs: ["Quads", "Hamstrings", "Glutes", "Calves", "Abductors", "Adductors", "Anterior Tibialis", "Core"],
  };
  it.each(["ppl", "ppl_variety"])("%s", (id) => {
    for (const phases of Object.values(PROGRAMS.find((p) => p.id === id)!.phases)) for (const phase of phases) for (const day of phase.days) {
      const group = allowed[day.id.split("_")[0] as keyof typeof allowed];
      for (const e of day.exercises) expect(group, `${day.id} ${e.exerciseId}`).toContain(exercise(e.exerciseId).primary);
    }
  });
});

describe("programs", () => {
  it.each(PROGRAMS.flatMap((p) => LEVELS.map((l) => [p.name, l, p] as const)))("%s, %s is complete", (_n, level, p) => {
    expect(p.phases[level].map((x) => x.weeks)).toEqual([[1, Math.ceil(p.weeks / 2)], [Math.ceil(p.weeks / 2) + 1, p.weeks]]);
    for (const phase of p.phases[level]) {
      for (const day of phase.days) {
        expect(day.exercises.length).toBeGreaterThanOrEqual(3);
        const names = day.exercises.map((e) => e.exerciseId);
        expect(new Set(names).size, `${day.id} repeats an exercise`).toBe(names.length);
        for (const e of day.exercises) for (const s of e.sets) {
          expect(s.reps[0]).toBeGreaterThan(0);
          expect(s.reps[1]).toBeGreaterThanOrEqual(s.reps[0]);
        }
      }
    }
    for (let n = 0; n < daysPerWeek(p, level) * p.weeks; n++) {
      const next = nextUp(p, { programId: p.id, level, startedOn: "" }, n);
      expect(next.day).toBeDefined();
      expect(next.done).toBe(false);
    }
    expect(nextUp(p, { programId: p.id, level, startedOn: "" }, daysPerWeek(p, level) * p.weeks).done).toBe(true);
  });
  it("asks more of higher levels", () => {
    for (const p of PROGRAMS) {
      const sets = LEVELS.map((l) => p.schedule[l].filter((d) => d !== "rest")
        .reduce((n, id) => n + p.phases[l][0].days.find((d) => d.id === id)!.exercises.reduce((m, e) => m + e.sets.length, 0), 0));
      expect(sets[0]).toBeLessThan(sets[1]);
      expect(sets[1]).toBeLessThan(sets[2]);
    }
  });
  it("covers every type, length and training frequency", () => {
    expect(PROGRAMS.map((p) => [p.id, p.style, p.weeks, daysPerWeek(p, "Advanced")])).toEqual([
      ["ppl", "Physique", 3, 6], ["bro", "Physique", 3, 5], ["arnold", "Physique", 4, 6], ["lean45", "Physique", 6, 5], ["recomp", "Physique", 6, 5],
      ["ppl_variety", "Physique", 5, 6], ["bro_variety", "Physique", 4, 6],
      ["powerbuild", "Performance", 2, 5], ["athletic", "Performance", 3, 5], ["short", "Performance", 6, 5],
      ["stage", "Show Prep", 6, 6], ["peak3", "Show Prep", 3, 5], ["show4", "Show Prep", 4, 5],
    ]);
  });
});

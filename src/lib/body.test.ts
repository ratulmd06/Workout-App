import { describe, expect, it } from "vitest";
import { EXERCISES } from "../data/exercises";
import { HOW } from "../data/how";
import { facts, longestRun, MEDALS, xp } from "./stats";

describe("runs and medals", () => {
  it("finds the longest run of days or weeks", () => {
    expect(longestRun(["2026-01-01", "2025-12-31", "2026-01-05"])).toBe(2);
    expect(longestRun(["2026-12-07", "2026-12-14", "2026-12-28"], 7)).toBe(2);
  });
  it("starts at zero and has no duplicate medals", () => {
    const empty = facts([], [], [], 4, 0, 0);
    expect(xp(empty)).toBe(0);
    expect(new Set(MEDALS.map((m) => m.id)).size).toBe(MEDALS.length);
  });
});

describe("instructions", () => {
  it.each(EXERCISES.map((e) => [e.name, e.how] as const))("%s has a short, clear one", (_name, how) => {
    expect(how).toBeTruthy();
    expect(how!.length).toBeLessThanOrEqual(300);
    expect(how!.endsWith(".")).toBe(true);
  });
  it("has none for exercises that don't exist", () => {
    expect([...HOW.keys()].filter((id) => !EXERCISES.some((e) => e.id === id))).toEqual([]);
  });
});

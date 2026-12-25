import { describe, expect, it } from "vitest";
import { EXERCISES } from "../data/exercises";
import { HOW } from "../data/how";
import { MOBILITY } from "./mobility";
import { buildStage } from "./stage";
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
  it.each(EXERCISES.map((e) => [e.name, e.how] as const))("%s has five clear steps", (_name, how) => {
    const steps = how!.split("\n");
    expect(steps).toHaveLength(5);
    expect(steps.map((s) => s.split(": ")[0])).toEqual(["Set up", "Get ready", expect.any(String), expect.any(String), "Watch out for"]);
    for (const step of steps) expect(step).toMatch(/^[A-Z][^:.]{2,30}: [A-Z].{15,190}\.$/);
  });
  it("has none for exercises that don't exist", () => {
    expect([...HOW.keys()].filter((id) => !EXERCISES.some((e) => e.id === id))).toEqual([]);
  });
});

describe("animations", () => {
  it.each([...EXERCISES.map((e) => [e.name, e.move, e.primary] as const), ...Object.keys(MOBILITY).map((code) => [code, code, "Hips"] as const)])("%s has one that stays in the room", (_name, move, muscle) => {
    const stage = buildStage(move!, muscle)!;
    expect(stage).toBeDefined();
    for (const part of [0, 0.3, 0.6, 0.9]) {
      stage.show(part * stage.length, 1);
      stage.world.traverse((o) => { for (const n of o.matrix.elements) expect(Number.isFinite(n)).toBe(true); });
      expect(stage.camera.position.length()).toBeLessThan(12);
    }
    stage.dispose();
  });
  it("shows nothing for a code it doesn't know", () => { expect(buildStage("nonsense", "Chest")).toBeUndefined(); });
});

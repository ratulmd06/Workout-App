import { describe, expect, it } from "vitest";
import { FOODS } from "../data/foods";
import { ageOn, macroCalories, scale, targets, total } from "./nutrition";
import type { Body } from "./records";
import { currentRun, facts, longestRun, MEDALS, xp } from "./stats";

const body: Body = { sex: "male", birth: "2001-01-01", heightCm: 175.26, activity: "moderate", goal: "cut" };

describe("targets", () => {
  it("lands within 1% of the reference screen", () => {
    const t = targets(body, 200, "lb", "2026-12-24");
    expect(Math.abs(t.resting - 2017)).toBeLessThan(21);
    expect(Math.abs(t.kcal - 2626)).toBeLessThan(27);
    expect(t.protein).toBe(240);
    expect(Math.abs(t.fat - 88)).toBeLessThanOrEqual(1);
    expect(Math.abs(t.carbs - 219)).toBeLessThanOrEqual(2);
  });
  it("gives the same answer in kilograms", () => {
    expect(targets(body, 90.718474, "kg", "2026-12-24")).toEqual(targets(body, 200, "lb", "2026-12-24"));
  });
  it("never goes below resting calories or below zero carbs", () => {
    const small = targets({ sex: "female", birth: "1960-01-01", heightCm: 150, activity: "sedentary", goal: "cut" }, 400, "lb", "2026-12-24");
    expect(small.kcal).toBeGreaterThanOrEqual(small.resting);
    expect(small.carbs).toBeGreaterThanOrEqual(0);
    const light = targets({ sex: "female", birth: "1960-01-01", heightCm: 150, activity: "sedentary", goal: "cut" }, 100, "lb", "2026-12-24");
    expect(light.kcal).toBe(light.resting);
  });
  it("counts age from the birthday", () => {
    expect(ageOn("2001-12-24", "2026-12-23")).toBe(24);
    expect(ageOn("2001-12-24", "2026-12-24")).toBe(25);
  });
});

describe("food", () => {
  it("adds up servings and alcohol", () => {
    const egg = FOODS[0];
    expect(scale(egg, 2).kcal).toBe(144);
    expect(total([{ ...egg, qty: 2 }, { ...egg, qty: 0.5 }]).protein).toBeCloseTo(15.75);
    expect(macroCalories(10, 10, 10, 10)).toBe(240);
  });
  it.each(FOODS.map((f) => [f.name, f] as const))("%s has calories that fit its macros", (_name, f) => {
    const fromMacros = macroCalories(f.protein, f.carbs, f.fat);
    // Fiber and rounding explain small gaps. A large one is a typo.
    expect(Math.abs(fromMacros - f.kcal)).toBeLessThanOrEqual(Math.max(12, f.kcal * 0.25));
  });
});

describe("runs and medals", () => {
  it("counts days in a row, and forgives today until it's over", () => {
    expect(currentRun(["2026-12-22", "2026-12-23"], "2026-12-24")).toBe(2);
    expect(currentRun(["2026-12-22", "2026-12-23", "2026-12-24"], "2026-12-24")).toBe(3);
    expect(currentRun(["2026-12-22"], "2026-12-24")).toBe(0);
    expect(longestRun(["2026-01-01", "2025-12-31", "2026-01-05"])).toBe(2);
    expect(longestRun(["2026-12-07", "2026-12-14", "2026-12-28"], 7)).toBe(2);
  });
  it("starts at zero and has no duplicate medals", () => {
    const empty = facts([], [], [], [], 4, 0, 0);
    expect(xp(empty)).toBe(0);
    expect(new Set(MEDALS.map((m) => m.id)).size).toBe(MEDALS.length);
  });
});

import { describe, expect, it } from "vitest";
import { goodRecord } from "./check";
import { ageOn, fromFeet, heightText, weekday, weighDaysText } from "./profile";

describe("profile", () => {
  it("counts a birthday from the day itself", () => {
    expect([ageOn("2000-12-26", "2026-12-25"), ageOn("2000-12-25", "2026-12-25")]).toEqual([25, 26]);
  });
  it("keeps every height in feet and inches when it is read back", () => {
    for (let ft = 4; ft < 8; ft++) for (let i = 0; i < 12; i++) expect(heightText(fromFeet(ft, i), "lb")).toBe(`${ft} ft ${i} in`);
    expect(heightText(fromFeet(5, 9), "kg")).toBe("175 cm");
  });
  it("names the weigh-in days from Monday on", () => {
    expect([weighDaysText([0, 5, 1]), weighDaysText([0, 1, 2, 3, 4, 5, 6]), weekday("2026-12-25")]).toEqual(["Mon, Fri, Sun", "Every day", 5]);
  });
  it("refuses a damaged profile", () => {
    const row = (value: unknown) => ({ id: "setting:profile", kind: "setting", day: null, deleted: false, updated_at: "2026-12-25T00:00:00Z", data: { value } });
    expect(goodRecord(row({ birth: "2000-01-01", heightCm: 175.3, level: "Advanced", weighDays: [1] }))).toBe(true);
    expect(goodRecord(row({ weighDays: "Monday" }))).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { computeDailyProgress } from "./daily-progress-calc";

const targets = { targetCalories: 2200, lowerBound: 2000, upperBound: 2500 };

describe("computeDailyProgress", () => {
  it("sums macros and calories across entries", () => {
    const p = computeDailyProgress(
      [
        { calories: 500, protein: 30, carbs: 40, fat: 20 },
        { calories: 300, protein: 20, carbs: 30, fat: 10 },
      ],
      { targetCalories: 1000, lowerBound: 500, upperBound: 1500 },
    );
    expect(p.consumedCalories).toBe(800);
    expect(p.consumedProtein).toBe(50);
    expect(p.consumedCarbs).toBe(70);
    expect(p.consumedFat).toBe(30);
    expect(p.withinBounds).toBe(true);
    expect(p.remainingToTarget).toBe(200);
  });

  it("treats missing macros as zero", () => {
    const p = computeDailyProgress([{ calories: 400, protein: null, carbs: null, fat: null }], targets);
    expect(p.consumedCalories).toBe(400);
    expect(p.consumedProtein).toBe(0);
  });

  it("is inclusive at both corridor edges", () => {
    expect(computeDailyProgress([{ calories: 2000, protein: 0, carbs: 0, fat: 0 }], targets).withinBounds).toBe(true);
    expect(computeDailyProgress([{ calories: 2500, protein: 0, carbs: 0, fat: 0 }], targets).withinBounds).toBe(true);
  });

  it("reports when the upper edge is exceeded", () => {
    const p = computeDailyProgress([{ calories: 2600, protein: 0, carbs: 0, fat: 0 }], targets);
    expect(p.withinBounds).toBe(false);
    expect(p.overUpper).toBe(100);
    expect(p.remainingToTarget).toBe(-400);
  });
});

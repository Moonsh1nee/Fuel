import { describe, expect, it } from "vitest";
import { computeBmr, computeDailyTargets, type DailyTargetInput } from "./nutrition-goals-calc";

const base: DailyTargetInput = {
  sex: "MALE",
  ageYears: 30,
  heightCm: 180,
  weightKg: 80,
  activityLevel: "MODERATE",
  goalType: "MAINTAIN",
  goalRateKgPerWeek: 0,
};

describe("computeBmr", () => {
  it("uses the Mifflin-St Jeor male formula", () => {
    // 10*80 + 6.25*180 - 5*30 + 5 = 1780
    expect(computeBmr(base)).toBe(1780);
  });

  it("uses the Mifflin-St Jeor female formula", () => {
    // 10*60 + 6.25*165 - 5*30 - 161 = 1320.25 -> 1320
    expect(computeBmr({ ...base, sex: "FEMALE", heightCm: 165, weightKg: 60 })).toBe(1320);
  });
});

describe("computeDailyTargets", () => {
  it("applies the weekly deficit and bounds on LOSE", () => {
    // bmr 1780, tdee 2759, 0.5 kg/wk -> 550 kcal/day, target 2209
    const t = computeDailyTargets({ ...base, goalType: "LOSE", goalRateKgPerWeek: 0.5 });
    expect(t.bmr).toBe(1780);
    expect(t.tdee).toBe(2759);
    expect(t.targetCalories).toBe(2209);
    expect(t.lowerBound).toBe(2209);
    expect(t.upperBound).toBe(2759);
  });

  it("applies the weekly surplus and bounds on GAIN", () => {
    // bmr 1780, tdee 2448 (LIGHT 1.375), 0.5 kg/wk -> 550, target 2998
    const t = computeDailyTargets({ ...base, activityLevel: "LIGHT", goalType: "GAIN", goalRateKgPerWeek: 0.5 });
    expect(t.tdee).toBe(2448);
    expect(t.targetCalories).toBe(2998);
    expect(t.lowerBound).toBe(2448);
    expect(t.upperBound).toBe(2998);
  });

  it("wraps maintenance in a +/-100 kcal corridor", () => {
    const t = computeDailyTargets({ ...base, sex: "FEMALE", heightCm: 165, weightKg: 60 });
    expect(t.bmr).toBe(1320);
    expect(t.tdee).toBe(2046);
    expect(t.targetCalories).toBe(2046);
    expect(t.lowerBound).toBe(1946);
    expect(t.upperBound).toBe(2146);
  });

  it("never pushes the LOSE target below the safety floor", () => {
    // Extreme deficit: floor must win over tdee - deficit (which would be 126).
    const t = computeDailyTargets({
      ...base,
      weightKg: 50,
      activityLevel: "SEDENTARY",
      goalType: "LOSE",
      goalRateKgPerWeek: 1.5,
    });
    const safetyFloor = Math.max(t.bmr, 1500);
    expect(t.targetCalories).toBe(safetyFloor);
    expect(t.lowerBound).toBeLessThanOrEqual(t.targetCalories);
    expect(t.upperBound).toBeGreaterThanOrEqual(t.targetCalories);
  });

  it("keeps the corridor ordered and macros positive", () => {
    const t = computeDailyTargets({ ...base, goalType: "LOSE", goalRateKgPerWeek: 0.75 });
    expect(t.lowerBound).toBeLessThanOrEqual(t.targetCalories);
    expect(t.targetCalories).toBeLessThanOrEqual(t.upperBound);
    expect(t.proteinGrams).toBeGreaterThan(0);
    expect(t.carbsGrams).toBeGreaterThan(0);
    expect(t.fatGrams).toBeGreaterThan(0);
  });
});

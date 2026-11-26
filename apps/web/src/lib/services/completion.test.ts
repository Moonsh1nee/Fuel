import { expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
import * as diary from "./food-log.service";
import { foodLogCreateSchema } from "./food-log.service";
import { profileSchema, weightLogSchema } from "./goal.service";
import * as ai from "./ai.service";

const nutrition = { caloriesPer100g: 200, proteinPer100g: 10, carbsPer100g: null, fatPer100g: 0, alcoholPer100g: null };
const selected = { id: "item-1", grams: 200 };

it("keeps calendar days as keys and rejects impossible dates and unbounded totals", () => {
  const food = { mealType: "LUNCH", name: "rice", date: "2024-02-29" };
  expect(foodLogCreateSchema.parse(food).date).toBe("2024-02-29");
  expect(foodLogCreateSchema.safeParse({ ...food, date: "2026-02-29" }).success).toBe(false);
  expect(foodLogCreateSchema.safeParse({ ...food, calories: 1e12 }).success).toBe(false);
});

it("rejects future weights and birthdays", () => {
  expect(weightLogSchema.safeParse({ date: "2099-01-01", weightKg: 65 }).success).toBe(false);
  expect(profileSchema.safeParse({ birthDate: "2099-01-01", heightCm: 175, sex: "MALE",
    activityLevel: "LIGHT", goalType: "MAINTAIN", goalRateKgPerWeek: 0 }).success).toBe(false);
});

it("scales the stored matched snapshot, preserving unknown and zero", () => {
  expect(ai.confirmedNutrition(nutrition, selected)).toMatchObject({ calories: 400, protein: 20, carbs: null, fat: 0 });
  expect(ai.confirmedNutrition(nutrition, { ...selected, grams: 50 }).calories).toBe(100);
  expect(() => ai.confirmedNutrition(nutrition, { ...selected, manualPer100g: nutrition })).toThrow();
});

it("allows unknown and explicit manual nutrition for unresolved candidates", () => {
  expect(ai.confirmedNutrition(null, selected).calories).toBeNull();
  expect(ai.confirmedNutrition(null, { ...selected, manualPer100g: nutrition }).calories).toBe(400);
});

it("accepts a selected day and distinct existing item ids", () => {
  const body = { date: "2026-11-26", mealType: "LUNCH", items: [selected] };
  expect(ai.confirmEstimateSchema.safeParse(body).success).toBe(true);
  expect(ai.confirmEstimateSchema.safeParse({ ...body, items: [selected, selected] }).success).toBe(false);
  expect(ai.confirmEstimateSchema.safeParse({ ...body, date: "2026-02-31" }).success).toBe(false);
});

it("uses the best successful frame and distinguishes upstream failure", async () => {
  const good = { items: [{ name: "rice", estimatedWeightGrams: 50, confidence: "high" as const }] };
  const recognize = vi.fn().mockRejectedValueOnce(new Error("upstream")).mockResolvedValueOnce(good);
  await expect(ai.bestFrame([1, 2], recognize)).resolves.toEqual(good);
  await expect(ai.bestFrame([1], async () => { throw Error("upstream"); })).rejects.toThrow("AI_PROVIDER_FAILED");
});

it("reports empty and incomplete days without a calorie corridor verdict, and counts alcohol in grams", () => {
  const goals = { targetCalories: 1800, lowerBound: 1700, upperBound: 1900 };
  const fields = { calories: 0, protein: 0, carbs: 0, fat: 0, alcoholGrams: 5 };
  expect(diary.summarizeDay([], goals)).toMatchObject({ progress: null, partial: false });
  expect(diary.summarizeDay([fields, { ...fields, calories: null }], goals)).toMatchObject({
    progress: null, partial: true, summary: { totalAlcohol: 10, totalCalories: 0 },
  });
  expect(diary.summarizeDay([fields], goals).progress?.consumedCalories).toBe(0);
});

it("accepts a civil day already reached east of UTC and rejects days still in the future everywhere", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-11-25T21:00:00Z")); // Midnight in Volgograd.
    const weight = (date: string) => weightLogSchema.safeParse({ date, weightKg: 65 }).success;
    expect(weight("2026-11-26")).toBe(true);
    expect(weight("2026-11-27")).toBe(false);

    vi.setSystemTime(new Date("2026-11-25T09:59:59Z")); // 23:59:59 in UTC+14.
    expect(weight("2026-11-26")).toBe(false);
    vi.setSystemTime(new Date("2026-11-25T10:00:00Z"));
    expect(weight("2026-11-26")).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

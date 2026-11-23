import type { MacroEntry } from "./macro-summary-calc";

export interface DailyProgressTargets {
  targetCalories: number;
  lowerBound: number;
  upperBound: number;
}

export interface DailyProgress {
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
  consumedAlcohol: number;
  /** True when consumed calories sit inside [lowerBound, upperBound]. */
  withinBounds: boolean;
  targetCalories: number;
  lowerBound: number;
  upperBound: number;
  /** target - consumed; negative means the target was exceeded. */
  remainingToTarget: number;
  /** How far above the upper edge the day is; 0 while inside the corridor. */
  overUpper: number;
}

/**
 * Rolls up the day's food logs and compares the total against the calorie
 * corridor. Missing macros on an entry count as 0 (not "unknown") so a partial
 * log still produces a usable total.
 */
export function computeDailyProgress(
  entries: MacroEntry[],
  targets: DailyProgressTargets,
): DailyProgress {
  let consumedCalories = 0;
  let consumedProtein = 0;
  let consumedCarbs = 0;
  let consumedFat = 0;
  let consumedAlcohol = 0;

  for (const entry of entries) {
    consumedCalories += entry.calories ?? 0;
    consumedProtein += entry.protein ?? 0;
    consumedCarbs += entry.carbs ?? 0;
    consumedFat += entry.fat ?? 0;
    consumedAlcohol += entry.alcohol ?? 0;
  }

  return {
    consumedCalories,
    consumedProtein,
    consumedCarbs,
    consumedFat,
    consumedAlcohol,
    withinBounds: consumedCalories >= targets.lowerBound && consumedCalories <= targets.upperBound,
    targetCalories: targets.targetCalories,
    lowerBound: targets.lowerBound,
    upperBound: targets.upperBound,
    remainingToTarget: targets.targetCalories - consumedCalories,
    overUpper: Math.max(0, consumedCalories - targets.upperBound),
  };
}

export type Sex = "MALE" | "FEMALE";
export type ActivityLevel = "SEDENTARY" | "LIGHT" | "MODERATE" | "VERY_ACTIVE" | "EXTRA";
export type GoalType = "LOSE" | "MAINTAIN" | "GAIN";

export interface DailyTargetInput {
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
  /** Target rate, kg per week. Used for LOSE/GAIN; ignored for MAINTAIN. */
  goalRateKgPerWeek: number;
}

export interface DailyTargets {
  bmr: number;
  tdee: number;
  targetCalories: number;
  /** Lower edge of the daily calorie corridor. */
  lowerBound: number;
  /** Upper edge of the daily calorie corridor. */
  upperBound: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  VERY_ACTIVE: 1.725,
  EXTRA: 1.9,
};

// Macro split as a fraction of target calories. Protein is slightly higher on
// a cut to preserve lean mass; fat stays at a metabolically reasonable floor.
const MACRO_SPLIT: Record<GoalType, { protein: number; fat: number; carbs: number }> = {
  LOSE: { protein: 0.3, fat: 0.3, carbs: 0.4 },
  MAINTAIN: { protein: 0.25, fat: 0.3, carbs: 0.45 },
  GAIN: { protein: 0.25, fat: 0.25, carbs: 0.5 },
};

const KCAL_PER_KG_FAT = 7700;
const DAYS_PER_WEEK = 7;
const PROTEIN_KCAL_PER_G = 4;
const CARBS_KCAL_PER_G = 4;
const FAT_KCAL_PER_G = 9;

/** Mifflin-St Jeor basal metabolic rate, rounded to whole kcal. */
export function computeBmr(input: Pick<DailyTargetInput, "sex" | "ageYears" | "heightCm" | "weightKg">): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.ageYears;
  return Math.round(input.sex === "MALE" ? base + 5 : base - 161);
}

/**
 * Computes the maintenance TDEE and a safe daily calorie corridor.
 *
 * - LOSE: lower = target = TDEE - weekly deficit, upper = TDEE.
 * - MAINTAIN: a narrow +/-100 kcal band around TDEE.
 * - GAIN: lower = TDEE, upper = target = TDEE + weekly surplus.
 *
 * A safety floor (at least BMR, and at least 1200/1500 kcal by sex) prevents
 * the target from being pushed into an unsafe deficit.
 */
export function computeDailyTargets(input: DailyTargetInput): DailyTargets {
  const bmr = computeBmr(input);
  const tdee = Math.round(bmr * ACTIVITY_FACTORS[input.activityLevel]);
  const safetyFloor = Math.max(bmr, input.sex === "FEMALE" ? 1200 : 1500);
  const weeklyAdjustment = Math.round((input.goalRateKgPerWeek * KCAL_PER_KG_FAT) / DAYS_PER_WEEK);

  let targetCalories: number;
  let lowerBound: number;
  let upperBound: number;

  if (input.goalType === "LOSE") {
    targetCalories = Math.max(safetyFloor, tdee - weeklyAdjustment);
    lowerBound = targetCalories;
    upperBound = Math.max(targetCalories, tdee);
  } else if (input.goalType === "GAIN") {
    targetCalories = tdee + weeklyAdjustment;
    lowerBound = tdee;
    upperBound = targetCalories;
  } else {
    targetCalories = Math.max(safetyFloor, tdee);
    lowerBound = Math.max(safetyFloor, tdee - 100);
    upperBound = tdee + 100;
  }

  // Guarantee a well-ordered corridor even for extreme inputs.
  lowerBound = Math.min(lowerBound, targetCalories);
  upperBound = Math.max(upperBound, targetCalories);

  const split = MACRO_SPLIT[input.goalType];

  return {
    bmr,
    tdee,
    targetCalories,
    lowerBound,
    upperBound,
    proteinGrams: Math.round((targetCalories * split.protein) / PROTEIN_KCAL_PER_G),
    fatGrams: Math.round((targetCalories * split.fat) / FAT_KCAL_PER_G),
    carbsGrams: Math.round((targetCalories * split.carbs) / CARBS_KCAL_PER_G),
  };
}

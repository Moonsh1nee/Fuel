import { scaleMacrosByGrams, type MacrosPer100g } from "@fuel/shared";

export function accountKey(userId: string, ...parts: string[]) {
  return ["account", userId, ...parts];
}

export function parseFuelLink(value: string): string | null {
  const match = /^(?:fuel:\/\/|\/)(food|recipe)\/([A-Za-z0-9_-]{1,128})$/.exec(value);
  return match ? "/" + match[1] + "/" + match[2] : null;
}

export function nextDay(day: string, offset: number): string {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export interface ProfileInput {
  sex: "MALE" | "FEMALE";
  birthDate: string;
  heightCm: number;
  activityLevel: "SEDENTARY" | "LIGHT" | "MODERATE" | "VERY_ACTIVE" | "EXTRA";
  goalType: "LOSE" | "MAINTAIN" | "GAIN";
  goalRateKgPerWeek: number;
}

export function profileDraft(profile: ProfileInput | null) {
  return {
    sex: profile?.sex,
    birthDate: profile?.birthDate.slice(0, 10) ?? "",
    heightCm: profile?.heightCm.toString() ?? "",
    activityLevel: profile?.activityLevel,
    goalType: profile?.goalType,
    goalRateKgPerWeek: profile?.goalRateKgPerWeek.toString() ?? "",
  };
}

export const nutrientLabels = {
  caloriesPer100g: "Калории, ккал",
  proteinPer100g: "Белки, г",
  fatPer100g: "Жиры, г",
  carbsPer100g: "Углеводы, г",
  alcoholPer100g: "Алкоголь, г",
};
export const nutrientKeys = Object.keys(nutrientLabels) as (keyof MacrosPer100g)[];

export interface Candidate {
  id: string;
  name: string;
  estimatedWeightGrams: number;
  confidence: "high" | "medium" | "low";
  status: "matched" | "manual";
  source?: "reference" | "custom" | "off";
  per100g: MacrosPer100g | null;
}

type NutritionDraft = Record<keyof MacrosPer100g, string>;

export function nutritionDraft(values: MacrosPer100g | null) {
  const draft = {} as NutritionDraft;
  for (const key of nutrientKeys) draft[key] = values?.[key]?.toString() ?? "";
  return draft;
}

function readNutrients(draft: NutritionDraft, per100g: boolean) {
  const values: MacrosPer100g = { caloriesPer100g: null, proteinPer100g: null, carbsPer100g: null, fatPer100g: null };
  for (const key of nutrientKeys) {
    const text = draft[key].trim();
    const value = decimal(text);
    const calorie = key === "caloriesPer100g";
    const maximum = per100g ? (calorie ? 1000 : 100) : (calorie ? 100000 : 10000);
    if (text && (!Number.isFinite(value) || value > maximum || (!per100g && calorie && !Number.isInteger(value)))) return null;
    values[key] = text ? value : null;
  }
  return values;
}

export function readFoodPortion(draft: NutritionDraft, grams: string | null) {
  const values = readNutrients(draft, grams !== null);
  if (!values) return null;
  if (grams === null) return {
    calories: values.caloriesPer100g, protein: values.proteinPer100g, fat: values.fatPer100g,
    carbs: values.carbsPer100g, alcohol: values.alcoholPer100g ?? null,
  };
  const weight = decimal(grams);
  return weight > 0 && weight <= 10000 ? scaleMacrosByGrams(values, weight) : null;
}

export function editCandidate(candidate: Candidate) {
  return { candidate, name: candidate.name, grams: String(candidate.estimatedWeightGrams), manual: nutritionDraft(candidate.per100g) };
}

export type CandidateDraft = ReturnType<typeof editCandidate>;

export function decimal(text: string): number {
  const normalized = text.trim().replace(",", ".");
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) ? Number(normalized) : NaN;
}

export interface ConfirmItem {
  id: string;
  name: string;
  grams: number;
  manualPer100g?: MacrosPer100g;
}

export function prepareCandidate(draft: CandidateDraft) {
  const grams = decimal(draft.grams);
  const name = draft.name.trim();
  if (!name || name.length > 200 || !Number.isFinite(grams) || grams <= 0 || grams > 10000) return null;
  const input: ConfirmItem = { id: draft.candidate.id, name, grams };
  let per100g = draft.candidate.per100g;
  if (draft.candidate.status === "manual") {
    per100g = readNutrients(draft.manual, true);
    if (!per100g) return null;
    input.manualPer100g = per100g;
  }
  if (!per100g) return null;
  return { input, scaled: scaleMacrosByGrams(per100g, grams) };
}

export const meals = {
  BREAKFAST: "Завтрак", LUNCH: "Обед", DINNER: "Ужин", SNACK: "Перекус",
};
export type Meal = keyof typeof meals;

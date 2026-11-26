import type { MacrosPer100g } from "@fuel/shared";

export const meals = { BREAKFAST: "Завтрак", LUNCH: "Обед", DINNER: "Ужин", SNACK: "Перекус" } as const;
export type Meal = keyof typeof meals;
export function defaultMeal(): Meal {
  const hour = new Date().getHours();
  if (hour < 11) return "BREAKFAST";
  if (hour < 16) return "LUNCH";
  return hour < 22 ? "DINNER" : "SNACK";
}

export const nutrientFields = [
  ["caloriesPer100g","Ккал"], ["proteinPer100g","Белки, г"], ["fatPer100g","Жиры, г"],
  ["carbsPer100g","Углеводы, г"], ["alcoholPer100g","Алкоголь, г"],
] as const;
export const blankPer100g: MacrosPer100g = {
  caloriesPer100g:null, proteinPer100g:null, carbsPer100g:null, fatPer100g:null, alcoholPer100g:null,
};

export function moveDay(day: string, offset: number): string {
  const next = new Date(day + "T12:00:00Z");
  next.setUTCDate(next.getUTCDate() + offset);
  return next.toISOString().slice(0, 10);
}
const formatter = new Intl.DateTimeFormat("ru-RU", {day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
export function dayCaption(day: string, today: string) {
  const prefix = day === today ? "Сегодня, " : day === moveDay(today,-1) ? "Вчера, " : "";
  return prefix + formatter.format(new Date(day + "T12:00:00Z"));
}
export function metric(values: (number | undefined | null)[]) {
  const known = values.filter((v): v is number => v != null);
  return { value: known.length ? known.reduce((a,b) => a+b, 0) : null, complete: known.length > 0 && known.length === values.length };
}
export interface AiItem {
  id: string;
  name: string;
  grams: string;
  confidence: "high" | "medium" | "low";
  status: "manual" | "matched";
  source?: "custom" | "reference" | "off";
  per100g: MacrosPer100g;
}
export function aiConfirmation(item: AiItem) {
  return { id:item.id, name:item.name.trim(), grams:Number(item.grams),
    ...(item.status === "manual" ? {manualPer100g:item.per100g} : {}),
  };
}

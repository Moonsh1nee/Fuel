import { findReferenceFood, type ReferenceFood } from "@fuel/shared";
import type { NormalizedFood } from "@/lib/food-search";

/** Minimal shape of a user's own custom food needed for matching. */
export interface CustomFoodCandidate {
  id: string;
  name: string;
}

export interface MatchResult {
  status: "matched" | "manual";
  normalizedName: string;
  /** Set when the item resolved to one of the user's own products. */
  customFoodId?: string;
  /** Set when the item resolved to the built-in reference table (staples). */
  referenceFood?: ReferenceFood;
  /** Set when the item resolved to an Open Food Facts hit. */
  offFood?: NormalizedFood;
}

/** Lowercase, trim, strip diacritics, collapse whitespace. */
export function normalizeFoodName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Pure matching decision for one AI-estimated component:
 *   1. an exact/loose match against the user's own foods wins,
 *   2. then the built-in reference table of everyday staples (OFF has poor
 *      coverage for generic dishes like "рис отварной"),
 *   3. then the first Open Food Facts hit that actually carries calories,
 *   4. otherwise "manual" (the user confirms/edits by hand).
 *
 * Kept free of IO so it can be unit-tested and reused by the AI service.
 */
export function matchCandidates(
  itemName: string,
  customFoods: CustomFoodCandidate[],
  offResults: NormalizedFood[],
): MatchResult {
  const normalizedName = normalizeFoodName(itemName);

  const exact = customFoods.find((food) => normalizeFoodName(food.name) === normalizedName);
  if (exact) {
    return { status: "matched", normalizedName, customFoodId: exact.id };
  }

  const loose = customFoods.find((food) => {
    const foodName = normalizeFoodName(food.name);
    return foodName.includes(normalizedName) || normalizedName.includes(foodName);
  });
  if (loose) {
    return { status: "matched", normalizedName, customFoodId: loose.id };
  }

  const reference = findReferenceFood(itemName);
  if (reference) {
    return { status: "matched", normalizedName, referenceFood: reference };
  }

  // Prefer an OFF hit that actually carries calories: a product page with no
  // nutrition data would silently log "matched, unknown kcal". If none has
  // data, fall through to manual so the user fills it in.
  const usable = offResults.find((food) => food.caloriesPer100g !== null);
  if (usable) {
    return { status: "matched", normalizedName, offFood: usable };
  }

  return { status: "manual", normalizedName };
}

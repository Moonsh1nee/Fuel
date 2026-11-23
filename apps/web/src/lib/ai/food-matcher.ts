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
 *   1. an exact normalized match against the user's own foods wins,
 *   2. then a loose containment match ("basmati rice" ~ "rice"),
 *   3. otherwise the top Open Food Facts result,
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

  if (offResults.length > 0) {
    return { status: "matched", normalizedName, offFood: offResults[0] };
  }

  return { status: "manual", normalizedName };
}

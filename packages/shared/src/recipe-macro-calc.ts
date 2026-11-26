import { scaleComponentTotals, type MacrosPer100g, type ScaledMacros } from "./serving-calc";

export interface RecipeIngredientInput {
  grams: number;
  per100g: MacrosPer100g;
}

/**
 * Sums each ingredient's absolute macros, then divides by the recipe's
 * SERVING COUNT - not by weight (unlike computeCompositeMacros, which
 * normalizes to per-100g of combined weight). A recipe is divided into N
 * portions regardless of how much each portion weighs.
 *
 * Alcohol is null when no ingredient carries alcohol data.
 */
export function computeRecipeMacrosPerServing(
  ingredients: RecipeIngredientInput[],
  servings: number,
): ScaledMacros {

  if (ingredients.length === 0 || servings <= 0) {
    return { calories: null, protein: null, carbs: null, fat: null, alcohol: null };
  }

  return scaleComponentTotals(ingredients, 1 / servings);
}

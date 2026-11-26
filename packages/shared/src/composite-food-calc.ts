import { scaleComponentTotals, type MacrosPer100g } from "./serving-calc";

export interface CompositeComponentInput {
  grams: number;
  per100g: MacrosPer100g;
}

export interface CompositeTotals {
  totalGrams: number;
  per100g: MacrosPer100g;
}

/**
 * Sums each component's absolute macros (scaled by its own grams), then
 * converts the total back to "per 100g of the combined food" so the result
 * can be stored/used exactly like any other per-100g source.
 *
 * Alcohol is reported as null when no component carries alcohol data, so
 * "unknown" stays distinct from a real 0 g alcohol.
 */
export function computeCompositeMacros(components: CompositeComponentInput[]): CompositeTotals {
  const totalGrams = components.reduce((sum, c) => sum + c.grams, 0);

  if (totalGrams === 0) {
    return {
      totalGrams: 0,
      per100g: {
        caloriesPer100g: null,
        proteinPer100g: null,
        carbsPer100g: null,
        fatPer100g: null,
        alcoholPer100g: null,
      },
    };
  }

  const scaled = scaleComponentTotals(components, 100 / totalGrams);
  return { totalGrams, per100g: {
    caloriesPer100g: scaled.calories, proteinPer100g: scaled.protein, carbsPer100g: scaled.carbs,
    fatPer100g: scaled.fat, alcoholPer100g: scaled.alcohol,
  } };
}

import { sumAbsoluteMacros, type MacrosPer100g } from "./serving-calc";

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
  const hasAlcohol = components.some((c) => (c.per100g.alcoholPer100g ?? null) !== null);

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

  const absolute = sumAbsoluteMacros(components);

  const factor = 100 / totalGrams;
  return {
    totalGrams,
    per100g: {
      caloriesPer100g: Math.round(absolute.calories * factor),
      proteinPer100g: Math.round(absolute.protein * factor * 10) / 10,
      carbsPer100g: Math.round(absolute.carbs * factor * 10) / 10,
      fatPer100g: Math.round(absolute.fat * factor * 10) / 10,
      alcoholPer100g: hasAlcohol ? Math.round(absolute.alcohol * factor * 10) / 10 : null,
    },
  };
}

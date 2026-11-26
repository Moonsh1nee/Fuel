/**
 * Normalizes Open Food Facts API product responses into the shape Fuel's
 * food-log form needs. Ported from HabitForge's `_normalize_off_product`.
 */

export interface OffProduct {
  code?: string;
  product_name?: string;
  nutriments?: {
    "energy-kcal_100g"?: number;
    proteins_100g?: number;
    carbohydrates_100g?: number;
    fat_100g?: number;
    alcohol_100g?: number;
  };
}

export interface NormalizedFood {
  barcode: string | null;
  name: string;
  caloriesPer100g: number | null;
  proteinPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  /** Optional 4th macro; present when the source knows about alcohol. */
  alcoholPer100g?: number | null;
}

function measured(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10000 ? value : null;
}

export function normalizeOffProduct(product: OffProduct): NormalizedFood | null {
  const name = product.product_name?.trim();
  if (!name) return null;

  const nutriments = product.nutriments ?? {};
  return {
    barcode: product.code ?? null,
    name,
    caloriesPer100g: measured(nutriments["energy-kcal_100g"]),
    proteinPer100g: measured(nutriments.proteins_100g),
    carbsPer100g: measured(nutriments.carbohydrates_100g),
    fatPer100g: measured(nutriments.fat_100g),
    alcoholPer100g: measured(nutriments.alcohol_100g),
  };
}

export function normalizeOffProducts(products: OffProduct[]): NormalizedFood[] {
  return products
    .map(normalizeOffProduct)
    .filter((product): product is NormalizedFood => product !== null);
}

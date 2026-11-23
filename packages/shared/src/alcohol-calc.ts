/** Density of ethanol, g/ml. Used to turn ABV% + volume into grams of alcohol. */
const ETHANOL_DENSITY = 0.789;

/**
 * Grams of pure alcohol in a drink of `volumeMl` at `abvPercent`
 * (e.g. 40 for 40% ABV). Rounded to 1 decimal, matching the Float fields.
 */
export function alcoholGramsFromAbv(volumeMl: number, abvPercent: number): number {
  if (volumeMl <= 0 || abvPercent <= 0) return 0;
  return Math.round(volumeMl * (abvPercent / 100) * ETHANOL_DENSITY * 10) / 10;
}

export interface CocktailComponent {
  name: string;
  volumeMl: number;
  /** ABV % for an alcoholic component; omit for mixers. */
  abvPercent?: number;
  caloriesPer100g?: number;
  proteinPer100g?: number;
  carbsPer100g?: number;
  fatPer100g?: number;
  alcoholPer100g?: number;
}

export interface CocktailTemplate {
  name: string;
  components: CocktailComponent[];
}

/**
 * Built-in starting points for common drinks. "Водка с соком" is the canonical
 * example of a cocktail that must count as ONE composite food, so the template
 * carries all components with their volumes/macros.
 */
export const COCKTAIL_TEMPLATES: CocktailTemplate[] = [
  {
    name: "Водка с соком",
    components: [
      { name: "Водка", volumeMl: 50, abvPercent: 40, caloriesPer100g: 231, alcoholPer100g: 33 },
      {
        name: "Сок апельсиновый",
        volumeMl: 150,
        caloriesPer100g: 45,
        proteinPer100g: 0.7,
        carbsPer100g: 10.4,
        fatPer100g: 0.2,
      },
    ],
  },
  {
    name: "Пиво светлое",
    components: [
      {
        name: "Пиво светлое",
        volumeMl: 500,
        abvPercent: 5,
        caloriesPer100g: 43,
        proteinPer100g: 0.5,
        carbsPer100g: 3.6,
        fatPer100g: 0,
        alcoholPer100g: 3.9,
      },
    ],
  },
];

/**
 * Built-in reference table of common foods (per 100 g).
 *
 * Why it exists: Open Food Facts is a *packaged-goods* database — searching it
 * for generic dishes ("рис отварной", "курица") returns nothing usable, which
 * made AI photo estimates resolve to zero calories. This table covers everyday
 * staples deterministically and for free, and is consulted BEFORE OFF.
 *
 * Values are rounded reference figures (average cooked product), not brand data.
 */

export interface ReferenceFood {
  name: string;
  /** Alternative names/word forms used for matching. */
  aliases?: string[];
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  /** 4th macro, grams per 100 g (alcohol). */
  alcoholPer100g?: number;
}

export const REFERENCE_FOODS: ReferenceFood[] = [
  // --- grains & sides ---
  { name: "рис отварной", aliases: ["рис", "белый рис", "рис со специями", "плов"], caloriesPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3 },
  { name: "гречка отварная", aliases: ["гречка", "греча", "гречневая каша"], caloriesPer100g: 110, proteinPer100g: 3.9, carbsPer100g: 21.3, fatPer100g: 1 },
  { name: "макароны отварные", aliases: ["макароны", "паста", "спагетти", "вермишель"], caloriesPer100g: 131, proteinPer100g: 5, carbsPer100g: 25, fatPer100g: 1.1 },
  { name: "картофель отварной", aliases: ["картошка", "картофель", "пюре"], caloriesPer100g: 87, proteinPer100g: 2, carbsPer100g: 17, fatPer100g: 0.1 },
  { name: "картофель жареный", aliases: ["жареная картошка", "фри"], caloriesPer100g: 312, proteinPer100g: 3.8, carbsPer100g: 41, fatPer100g: 15 },
  { name: "овсянка на воде", aliases: ["овсянка", "овсяная каша", "геркулес", "овсяные хлопья"], caloriesPer100g: 88, proteinPer100g: 3, carbsPer100g: 15, fatPer100g: 1.7 },
  { name: "хлеб белый", aliases: ["хлеб", "батон", "булка"], caloriesPer100g: 265, proteinPer100g: 8, carbsPer100g: 49, fatPer100g: 3.2 },
  { name: "хлеб ржаной", aliases: ["чёрный хлеб", "бородинский"], caloriesPer100g: 210, proteinPer100g: 6.6, carbsPer100g: 34, fatPer100g: 1.2 },

  // --- meat, fish, eggs ---
  { name: "куриная грудка", aliases: ["курица", "куриное филе", "грудка", "курятина"], caloriesPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 },
  { name: "куриное бедро", aliases: ["бедро", "ножка куриная", "голень"], caloriesPer100g: 209, proteinPer100g: 26, carbsPer100g: 0, fatPer100g: 11 },
  { name: "индейка", aliases: ["индюшатина", "индюшка"], caloriesPer100g: 189, proteinPer100g: 29, carbsPer100g: 0, fatPer100g: 7 },
  { name: "говядина", aliases: ["стейк", "красное мясо"], caloriesPer100g: 250, proteinPer100g: 26, carbsPer100g: 0, fatPer100g: 15 },
  { name: "свинина", aliases: ["свиная шея", "бекон"], caloriesPer100g: 242, proteinPer100g: 27, carbsPer100g: 0, fatPer100g: 14 },
  { name: "фарш мясной", aliases: ["котлета", "котлеты", "тефтели"], caloriesPer100g: 260, proteinPer100g: 18, carbsPer100g: 5, fatPer100g: 19 },
  { name: "лосось", aliases: ["семга", "сёмга", "красная рыба"], caloriesPer100g: 208, proteinPer100g: 20, carbsPer100g: 0, fatPer100g: 13 },
  { name: "тунец", aliases: ["рыба"], caloriesPer100g: 132, proteinPer100g: 28, carbsPer100g: 0, fatPer100g: 1 },
  { name: "яйцо куриное", aliases: ["яйца", "яйцо", "варёное яйцо", "омлет", "яичница"], caloriesPer100g: 155, proteinPer100g: 13, carbsPer100g: 1.1, fatPer100g: 11 },

  // --- dairy ---
  { name: "молоко 2.5%", aliases: ["молоко"], caloriesPer100g: 52, proteinPer100g: 2.9, carbsPer100g: 4.7, fatPer100g: 2.5 },
  { name: "кефир", aliases: ["ряженка", "айран"], caloriesPer100g: 40, proteinPer100g: 3, carbsPer100g: 4, fatPer100g: 1 },
  { name: "творог 5%", aliases: ["творог"], caloriesPer100g: 121, proteinPer100g: 17, carbsPer100g: 1.8, fatPer100g: 5 },
  { name: "сыр твёрдый", aliases: ["сыр", "пармезан", "чеддер"], caloriesPer100g: 350, proteinPer100g: 25, carbsPer100g: 1.3, fatPer100g: 28 },
  { name: "йогурт натуральный", aliases: ["йогурт"], caloriesPer100g: 61, proteinPer100g: 3.5, carbsPer100g: 4.7, fatPer100g: 3.3 },
  { name: "сметана 20%", aliases: ["сметана"], caloriesPer100g: 206, proteinPer100g: 2.8, carbsPer100g: 3.2, fatPer100g: 20 },

  // --- vegetables & fruit ---
  { name: "помидор", aliases: ["томат", "помидоры"], caloriesPer100g: 18, proteinPer100g: 0.9, carbsPer100g: 3.9, fatPer100g: 0.2 },
  { name: "огурец", aliases: ["огурцы"], caloriesPer100g: 15, proteinPer100g: 0.8, carbsPer100g: 2.8, fatPer100g: 0.1 },
  { name: "морковь", aliases: ["морковка"], caloriesPer100g: 41, proteinPer100g: 0.9, carbsPer100g: 9.6, fatPer100g: 0.2 },
  { name: "капуста", aliases: ["капуста белокочанная"], caloriesPer100g: 25, proteinPer100g: 1.3, carbsPer100g: 5.8, fatPer100g: 0.1 },
  { name: "брокколи", aliases: ["цветная капуста"], caloriesPer100g: 34, proteinPer100g: 2.8, carbsPer100g: 7, fatPer100g: 0.4 },
  { name: "лук", aliases: ["луковица"], caloriesPer100g: 40, proteinPer100g: 1.1, carbsPer100g: 9.3, fatPer100g: 0.1 },
  { name: "салат листовой", aliases: ["зелень", "салат", "руккола", "шпинат"], caloriesPer100g: 15, proteinPer100g: 1.4, carbsPer100g: 2.9, fatPer100g: 0.2 },
  { name: "банан", aliases: ["бананы"], caloriesPer100g: 89, proteinPer100g: 1.1, carbsPer100g: 22.8, fatPer100g: 0.3 },
  { name: "яблоко", aliases: ["яблоки"], caloriesPer100g: 52, proteinPer100g: 0.3, carbsPer100g: 13.8, fatPer100g: 0.2 },
  { name: "апельсин", aliases: ["цитрусовые", "мандарин"], caloriesPer100g: 47, proteinPer100g: 0.9, carbsPer100g: 11.8, fatPer100g: 0.1 },
  { name: "авокадо", caloriesPer100g: 160, proteinPer100g: 2, carbsPer100g: 8.5, fatPer100g: 14.7 },

  // --- legumes, nuts, fats ---
  { name: "фасоль отварная", aliases: ["бобовые", "фасоль", "чечевица", "горох"], caloriesPer100g: 127, proteinPer100g: 8.7, carbsPer100g: 22.8, fatPer100g: 0.5 },
  { name: "грецкий орех", aliases: ["орехи", "орех"], caloriesPer100g: 654, proteinPer100g: 15, carbsPer100g: 14, fatPer100g: 65 },
  { name: "миндаль", caloriesPer100g: 579, proteinPer100g: 21, carbsPer100g: 22, fatPer100g: 50 },
  { name: "оливки", aliases: ["маслины", "оливки"], caloriesPer100g: 145, proteinPer100g: 1, carbsPer100g: 6, fatPer100g: 15 },
  { name: "масло растительное", aliases: ["оливковое масло", "подсолнечное масло", "масло"], caloriesPer100g: 884, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 100 },
  { name: "масло сливочное", aliases: ["сливочное масло"], caloriesPer100g: 748, proteinPer100g: 0.5, carbsPer100g: 0.8, fatPer100g: 82.5 },
  { name: "майонез", caloriesPer100g: 627, proteinPer100g: 2.4, carbsPer100g: 3.9, fatPer100g: 67 },
  { name: "соус томатный", aliases: ["кетчуп", "соус"], caloriesPer100g: 82, proteinPer100g: 1.3, carbsPer100g: 7, fatPer100g: 0.5 },

  // --- sweet & drinks ---
  { name: "сахар", aliases: ["сахарный песок"], caloriesPer100g: 398, proteinPer100g: 0, carbsPer100g: 99.7, fatPer100g: 0 },
  { name: "мёд", aliases: ["мед"], caloriesPer100g: 304, proteinPer100g: 0.3, carbsPer100g: 82, fatPer100g: 0 },
  { name: "сок апельсиновый", aliases: ["сок", "апельсиновый сок"], caloriesPer100g: 45, proteinPer100g: 0.7, carbsPer100g: 10.4, fatPer100g: 0.2 },
  { name: "кофе с молоком", aliases: ["латте", "капучино", "кофе"], caloriesPer100g: 25, proteinPer100g: 1, carbsPer100g: 2.5, fatPer100g: 1 },
  { name: "вода", aliases: ["чай без сахара", "чай"], caloriesPer100g: 0, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 0 },

  // --- alcohol (4th macro) ---
  { name: "водка", aliases: ["водка"], caloriesPer100g: 231, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 0, alcoholPer100g: 33 },
  { name: "пиво светлое", aliases: ["пиво"], caloriesPer100g: 43, proteinPer100g: 0.5, carbsPer100g: 3.6, fatPer100g: 0, alcoholPer100g: 3.9 },
  { name: "вино красное", aliases: ["вино", "сухое вино"], caloriesPer100g: 85, proteinPer100g: 0.1, carbsPer100g: 2.6, fatPer100g: 0, alcoholPer100g: 10.5 },
];

/** Lowercase, strip punctuation, collapse whitespace. */
function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string): string[] {
  const normalized = normalize(value);
  return normalized ? normalized.split(" ") : [];
}

/** True when `needle` appears as a contiguous run of whole words in `haystack`. */
function containsWordSequence(haystack: string[], needle: string[]): boolean {
  if (needle.length === 0 || needle.length > haystack.length) return false;
  for (let start = 0; start + needle.length <= haystack.length; start += 1) {
    let matched = true;
    for (let offset = 0; offset < needle.length; offset += 1) {
      if (haystack[start + offset] !== needle[offset]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

/**
 * Finds a reference food for a free-form name, or null.
 *
 * Matching is word-based, never raw substring: "протеиновый батончик" must not
 * resolve to bread via the alias "батон". A key matches when its words appear
 * as a contiguous run of whole words in the query (or the query's words appear
 * in the key, so "картофель" still finds "картофель отварной").
 *
 * Longest key wins, so "куриное бедро" beats "курица" and "картофель жареный"
 * beats "картофель".
 */
export function findReferenceFood(name: string): ReferenceFood | null {
  const queryTokens = tokenize(name);
  // Short queries are meaningless here: "я" would otherwise match "яйца".
  if (normalize(name).length < 3) return null;

  let best: { food: ReferenceFood; keyLength: number } | null = null;

  for (const food of REFERENCE_FOODS) {
    const keys = [food.name, ...(food.aliases ?? [])];
    for (const key of keys) {
      if (key.length < 3) continue;
      const keyTokens = tokenize(key);
      const matches =
        containsWordSequence(queryTokens, keyTokens) || containsWordSequence(keyTokens, queryTokens);
      if (!matches) continue;
      if (!best || key.length > best.keyLength) {
        best = { food, keyLength: key.length };
      }
    }
  }

  return best?.food ?? null;
}

/**
 * Type-ahead search over the reference table for the food picker UI.
 * An empty query returns everyday staples so the list is useful on focus.
 * Substring matching is intentional here: this backs a search box, where
 * "кур" should already suggest chicken.
 */
export function searchReferenceFoods(query: string, limit = 8): ReferenceFood[] {
  const needle = normalize(query);

  if (needle.length === 0) return REFERENCE_FOODS.slice(0, limit);

  const scored = REFERENCE_FOODS.map((food) => {
    const keys = [food.name, ...(food.aliases ?? [])].map(normalize);
    let best = -1;
    for (const key of keys) {
      if (key === needle) best = Math.max(best, 100);
      else if (key.startsWith(needle)) best = Math.max(best, 60);
      else if (key.includes(needle)) best = Math.max(best, 30);
    }
    return { food, score: best };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((entry) => entry.food);
}

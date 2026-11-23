import { normalizeOffProducts, type NormalizedFood, type OffProduct } from "@/lib/food-search";

const OFF_SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";

/** Searches Open Food Facts and returns normalized per-100g products. */
export async function searchOffFoods(query: string, pageSize = 5): Promise<NormalizedFood[]> {
  const url = new URL(OFF_SEARCH_URL);
  url.searchParams.set("search_terms", query);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", String(pageSize));

  const response = await fetch(url);
  if (!response.ok) return [];

  const data = (await response.json()) as { products?: OffProduct[] };
  return normalizeOffProducts(data.products ?? []);
}

import { ApiError } from "@/lib/api/api-error";
import { deadline } from "@/lib/deadline";
import { normalizeOffProducts, type NormalizedFood, type OffProduct } from "@/lib/food-search";

const OFF_SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";

/** Searches Open Food Facts and returns normalized per-100g products. */
export async function searchOffFoods(query: string, pageSize = 5, signal?: AbortSignal): Promise<NormalizedFood[]> {
  const url = new URL(OFF_SEARCH_URL);
  url.searchParams.set("search_terms", query);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", String(pageSize));

  try {
    const response = await fetch(url, { signal: deadline(3500, signal) });
    if (!response.ok) throw new ApiError(502, "OFF_UNAVAILABLE");
    const data = (await response.json()) as { products?: OffProduct[] };
    return normalizeOffProducts(data.products ?? []);
  } catch {
    throw new ApiError(502, "OFF_UNAVAILABLE");
  }
}

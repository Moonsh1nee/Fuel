import { ApiError } from "@/lib/api/api-error";
import { normalizeOffProduct, type NormalizedFood, type OffProduct } from "@/lib/food-search";

const OFF_PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product";

/** Looks up a single Open Food Facts product by barcode. */
export async function lookupOffBarcode(barcode: string): Promise<NormalizedFood> {
  const url = `${OFF_PRODUCT_URL}/${encodeURIComponent(barcode)}.json`;

  let response: Response;
  try {
    response = await fetch(url, { next: { revalidate: 86400 } });
  } catch {
    throw new ApiError(502, "OFF_UNAVAILABLE");
  }
  if (!response.ok) throw new ApiError(502, "OFF_UNAVAILABLE");

  const data = (await response.json()) as { status?: number; product?: OffProduct };
  if (data.status !== 1 || !data.product) throw new ApiError(404, "NOT_FOUND");

  const normalized = normalizeOffProduct(data.product);
  if (!normalized) throw new ApiError(404, "NOT_FOUND");

  return normalized;
}

import { deadline } from "@/lib/deadline";
import { ApiError } from "@/lib/api/api-error";
import { normalizeOffProduct, type NormalizedFood, type OffProduct } from "@/lib/food-search";

const OFF_PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product";

export async function lookupOffBarcode(barcode: string, signal?: AbortSignal): Promise<NormalizedFood> {
  const url = `${OFF_PRODUCT_URL}/${encodeURIComponent(barcode)}.json`;
  try {
    const response = await fetch(url, { signal: deadline(5000, signal), next: { revalidate: 86400 } });
    if (response.status === 404) throw new ApiError(404, "NOT_FOUND");
    if (!response.ok) throw new ApiError(502, "OFF_UNAVAILABLE");

    const data = (await response.json()) as { status?: number; product?: OffProduct };
    const product = data.status === 1 && data.product ? normalizeOffProduct(data.product) : null;
    if (!product) throw new ApiError(404, "NOT_FOUND");
    return product;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(502, "OFF_UNAVAILABLE");
  }
}

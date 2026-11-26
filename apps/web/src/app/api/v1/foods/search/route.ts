import { requireApiUser } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";
import { searchOffFoods } from "@/lib/off-search";

/** GET /api/v1/foods/search?q=... - Open Food Facts lookup for the mobile client. */
export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireApiUser(request);
    const query = new URL(request.url).searchParams.get("q")?.trim();
    if (!query) return { results: [] };
    if (query.length > 200) throw new ApiError(400, "INVALID_QUERY");
    return { results: await searchOffFoods(query, 20, request.signal) };
  });
}

import { requireApiOrSessionUser } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";
import { confirmEstimate } from "@/lib/services/ai.service";

/**
 * POST /api/v1/ai/confirm
 * Body: { estimateId, mealType?, items: [{ name, grams, calories?, protein?,
 * carbs?, fat?, alcohol? }] }. Writes FoodLog rows and marks the estimate
 * confirmed. IDOR-safe: only the caller's own estimate can be confirmed.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiOrSessionUser(request);

    const body = (await request.json().catch(() => null)) as
      | (Record<string, unknown> & { estimateId?: unknown })
      | null;
    if (!body || typeof body !== "object") throw new ApiError(400, "INVALID_BODY");

    const { estimateId, ...rest } = body;
    if (typeof estimateId !== "string" || estimateId.length === 0) {
      throw new ApiError(400, "ESTIMATE_ID_REQUIRED");
    }

    return confirmEstimate(userId, estimateId, rest);
  });
}

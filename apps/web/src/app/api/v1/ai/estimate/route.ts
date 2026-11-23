import { requireApiOrSessionUser } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";
import { checkRateLimit } from "@/lib/rate-limit";
import { estimateMeal } from "@/lib/services/ai.service";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/**
 * POST /api/v1/ai/estimate (multipart/form-data, field "image")
 * Sends the photo to the vision model, resolves components to authoritative
 * macros and returns editable candidates. 503 when the AI key is not set.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiOrSessionUser(request);

    const { allowed } = checkRateLimit(`ai-estimate:${userId}`, {
      capacity: 30,
      refillIntervalMs: 60_000,
    });
    if (!allowed) throw new ApiError(429, "RATE_LIMITED");

    const form = await request.formData();
    const file = form.get("image");
    if (!(file instanceof File)) throw new ApiError(400, "IMAGE_REQUIRED");
    if (file.size > MAX_IMAGE_BYTES) throw new ApiError(413, "IMAGE_TOO_LARGE");

    const imageBytes = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "image/jpeg";

    return estimateMeal(userId, imageBytes, mimeType);
  });
}

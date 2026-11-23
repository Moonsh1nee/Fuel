import { requireApiOrSessionUser } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";
import { checkRateLimit } from "@/lib/rate-limit";
import { estimateMeal, estimateMealFromFrames } from "@/lib/services/ai.service";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_FRAMES = 6;

function toBuffer(file: File): Promise<Buffer> {
  return file.arrayBuffer().then((buffer) => Buffer.from(buffer));
}

/**
 * POST /api/v1/ai/estimate (multipart/form-data)
 *  - field "image": a single photo, or
 *  - fields "frames" (repeated): up to 6 video frames extracted client-side.
 * Returns editable candidates with authoritative macros. 503 when the AI key
 * is not configured.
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

    const frames = form.getAll("frames").filter((entry): entry is File => entry instanceof File);
    if (frames.length > 0) {
      if (frames.length > MAX_FRAMES) throw new ApiError(413, "TOO_MANY_FRAMES");
      for (const frame of frames) {
        if (frame.size > MAX_IMAGE_BYTES) throw new ApiError(413, "IMAGE_TOO_LARGE");
      }

      const resolved = await Promise.all(
        frames.map(async (frame) => ({
          bytes: await toBuffer(frame),
          mimeType: frame.type || "image/jpeg",
        })),
      );
      return estimateMealFromFrames(userId, resolved);
    }

    const file = form.get("image");
    if (!(file instanceof File)) throw new ApiError(400, "IMAGE_REQUIRED");
    if (file.size > MAX_IMAGE_BYTES) throw new ApiError(413, "IMAGE_TOO_LARGE");

    return estimateMeal(userId, await toBuffer(file), file.type || "image/jpeg");
  });
}

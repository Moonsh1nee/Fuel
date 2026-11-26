import { deadline, withinDeadline } from "@/lib/deadline";
import { requireApiOrSessionUser } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";
import { checkRateLimit } from "@/lib/rate-limit";
import { boundedForm, imageMime } from "@/lib/ai/upload";
import { estimateMealFromFrames } from "@/lib/services/ai.service";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const signal = deadline(52_000, request.signal);
    try {
      return await withinDeadline(signal, () => estimateFromRequest(request, signal));
    } catch (error) {
      if (signal.aborted) throw new ApiError(504, "AI_DEADLINE");
      throw error;
    }
  });
}

async function estimateFromRequest(request: Request, signal: AbortSignal) {
  const userId = await requireApiOrSessionUser(request);
  signal.throwIfAborted();
  if (!checkRateLimit("ai-upload:" + userId, { capacity: 8, refillIntervalMs: 30_000 }).allowed) {
    throw new ApiError(429, "RATE_LIMITED");
  }
  const form = await boundedForm(request, undefined, signal);
  const photos = form.getAll("image");
  const frames = form.getAll("frames");
  if (frames.length > 3) throw new ApiError(413, "TOO_MANY_FRAMES");
  if ((photos.length && frames.length) || photos.length > 1 ||
      [...form.keys()].some(key => key !== "frames" && key !== "image")) throw new ApiError(400, "INVALID_UPLOAD");
  const files = frames.length ? frames : photos;
  if (!files.length) throw new ApiError(400, "IMAGE_REQUIRED");
  const images = await Promise.all(files.map(async file => {
    if (typeof file === "string" || !file.size) throw new ApiError(400, "IMAGE_REQUIRED");
    if (file.size > 8 * 1024 * 1024) throw new ApiError(413, "IMAGE_TOO_LARGE");
    const bytes = Buffer.from(await file.arrayBuffer());
    return { bytes, mimeType: imageMime(bytes, file.type) };
  }));
  signal.throwIfAborted();
  return estimateMealFromFrames(userId, images, signal);
}

import { ApiError } from "@/lib/api/api-error";
import { createClaudeEstimator, type VisionEstimator } from "./vision-estimator";

export const AI_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5";

/**
 * Returns the configured vision estimator, or throws a clear 503 so the API
 * reports "AI is not configured" instead of a confusing 500. The key is read
 * lazily (not at import time) so the app still builds/runs without it.
 */
export function getEstimator(): VisionEstimator {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new ApiError(503, "AI_NOT_CONFIGURED");
  return createClaudeEstimator(apiKey, AI_MODEL);
}

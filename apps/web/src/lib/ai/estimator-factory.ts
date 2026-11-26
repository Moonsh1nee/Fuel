import { ApiError } from "@/lib/api/api-error";
import { createClaudeEstimator, type VisionEstimator } from "./vision-estimator";
import { createPolzaEstimator } from "./polza-estimator";

export const AI_MODEL = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5";
export const POLZA_MODEL = process.env.POLZA_MODEL ?? "openai/gpt-6-luna";
export const POLZA_BASE_URL = process.env.POLZA_BASE_URL ?? "https://polza.ai/api/v1";

export type AiProvider = "polza" | "anthropic";

/**
 * Picks the configured vision provider.
 *
 * Polza.ai wins when its key is present (single aggregator key, RUB billing),
 * then a direct Anthropic key. Keys are read lazily so the app builds and runs
 * without any AI configured — the endpoint then answers 503 AI_NOT_CONFIGURED
 * instead of crashing.
 */
export function resolveProvider(env: Record<string, string | undefined> = process.env): AiProvider | null {
  if (env.POLZA_API_KEY) return "polza";
  if (env.ANTHROPIC_API_KEY) return "anthropic";
  return null;
}

export function getEstimator(): VisionEstimator {
  const provider = resolveProvider();

  if (provider === "polza") {
    return createPolzaEstimator({
      apiKey: process.env.POLZA_API_KEY as string,
      model: POLZA_MODEL,
      baseUrl: POLZA_BASE_URL,
    });
  }

  if (provider === "anthropic") {
    return createClaudeEstimator(process.env.ANTHROPIC_API_KEY as string, AI_MODEL);
  }

  throw new ApiError(503, "AI_NOT_CONFIGURED");
}

/** Provider + model actually used for a request, stored in the audit row. */
export function describeProvider(): { provider: AiProvider; model: string } {
  const provider = resolveProvider();
  if (provider === "polza") return { provider, model: POLZA_MODEL };
  if (provider === "anthropic") return { provider, model: AI_MODEL };
  throw new ApiError(503, "AI_NOT_CONFIGURED");
}

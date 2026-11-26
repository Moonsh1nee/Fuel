import { deadline } from "@/lib/deadline";
import { MEAL_ESTIMATION_PROMPT, parseEstimate, type EstimateResult } from "./estimate";
import { MEAL_TOOL_DESCRIPTION, MEAL_TOOL_NAME, MEAL_TOOL_PARAMETERS } from "./meal-tool";

export interface VisionEstimator {
  estimateMeal(imageBytes: Buffer, mimeType: string, signal?: AbortSignal): Promise<EstimateResult>;
}

interface AnthropicContentBlock {
  type: string;
  input?: unknown;
}

interface AnthropicResponse {
  content?: AnthropicContentBlock[];
}

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";

const MEAL_TOOL = {
  name: MEAL_TOOL_NAME,
  description: MEAL_TOOL_DESCRIPTION,
  input_schema: MEAL_TOOL_PARAMETERS,
} as const;

/**
 * Claude-backed vision estimator. Uses the Messages API's tool-use to force a
 * structured payload (no free-form JSON guessing). Transport is plain fetch so
 * no SDK dependency is needed.
 */
export function createClaudeEstimator(apiKey: string, model = "claude-haiku-4-5"): VisionEstimator {
  return {
    async estimateMeal(imageBytes: Buffer, mimeType: string, signal?: AbortSignal): Promise<EstimateResult> {
      const response = await fetch(ANTHROPIC_URL, {
        method: "POST",
        signal: deadline(14_000, signal),
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": ANTHROPIC_VERSION,
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          tools: [MEAL_TOOL],
          tool_choice: { type: "tool", name: MEAL_TOOL_NAME },
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: { type: "base64", media_type: mimeType, data: imageBytes.toString("base64") },
                },
                { type: "text", text: MEAL_ESTIMATION_PROMPT },
              ],
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`AI request failed with status ${response.status}`);
      }

      const body = (await response.json()) as AnthropicResponse;
      const toolUse = (body.content ?? []).find((block) => block.type === "tool_use");
      if (!toolUse) {
        throw new Error("AI returned no structured result");
      }

      return parseEstimate(toolUse.input);
    },
  };
}

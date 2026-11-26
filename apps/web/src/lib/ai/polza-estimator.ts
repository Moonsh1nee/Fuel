import { deadline } from "@/lib/deadline";
import { MEAL_ESTIMATION_PROMPT, parseEstimate, type EstimateResult } from "./estimate";
import {
  MEAL_TOOL_DESCRIPTION,
  MEAL_TOOL_NAME,
  MEAL_TOOL_PARAMETERS,
} from "./meal-tool";

export interface VisionEstimator {
  estimateMeal(imageBytes: Buffer, mimeType: string, signal?: AbortSignal): Promise<EstimateResult>;
}

export interface OpenAiToolCall {
  function?: { name?: string; arguments?: string };
}

export interface OpenAiChatResponse {
  choices?: Array<{
    message?: {
      tool_calls?: OpenAiToolCall[];
      content?: string | null;
    };
  }>;
}

/**
 * Extracts the structured meal payload from an OpenAI-compatible response.
 *
 * Tool-call arguments arrive as a JSON *string*. Some providers instead emit
 * plain JSON in `content`, so that is accepted as a fallback. Anything that
 * does not parse as the strict schema is rejected here rather than downstream.
 */
export function parseOpenAiMealResponse(body: OpenAiChatResponse): EstimateResult {
  const message = body.choices?.[0]?.message;
  if (!message) throw new Error("AI returned no choices");

  const toolCall = message.tool_calls?.find((call) => call.function?.name === MEAL_TOOL_NAME);
  const rawArguments = toolCall?.function?.arguments;

  if (rawArguments) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawArguments);
    } catch {
      throw new Error("AI returned malformed tool arguments");
    }
    return parseEstimate(parsed);
  }

  if (message.content) {
    const match = /\{[\s\S]*\}/.exec(message.content);
    if (match) return parseEstimate(JSON.parse(match[0]));
  }

  throw new Error("AI returned no structured result");
}

export interface PolzaEstimatorOptions {
  apiKey: string;
  model: string;
  baseUrl?: string;
}

/**
 * Polza.ai adapter — an OpenAI-compatible aggregator (RUB billing, no VPN),
 * so one key reaches GPT/Claude/Gemini-class vision models. Transport is plain
 * fetch; no SDK dependency.
 */
export function createPolzaEstimator({
  apiKey,
  model,
  baseUrl = "https://polza.ai/api/v1",
}: PolzaEstimatorOptions): VisionEstimator {
  return {
    async estimateMeal(imageBytes: Buffer, mimeType: string, signal?: AbortSignal): Promise<EstimateResult> {
      const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        signal: deadline(14_000, signal),
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: MEAL_ESTIMATION_PROMPT },
                {
                  type: "image_url",
                  image_url: { url: `data:${mimeType};base64,${imageBytes.toString("base64")}` },
                },
              ],
            },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: MEAL_TOOL_NAME,
                description: MEAL_TOOL_DESCRIPTION,
                parameters: MEAL_TOOL_PARAMETERS,
              },
            },
          ],
          tool_choice: { type: "function", function: { name: MEAL_TOOL_NAME } },
        }),
      });

      if (!response.ok) {
        throw new Error("AI provider returned HTTP " + response.status);
      }

      return parseOpenAiMealResponse((await response.json()) as OpenAiChatResponse);
    },
  };
}

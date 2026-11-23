import { describe, expect, it } from "vitest";
import { parseOpenAiMealResponse, type OpenAiChatResponse } from "./polza-estimator";

function toolCallResponse(args: unknown): OpenAiChatResponse {
  return {
    choices: [
      {
        message: {
          tool_calls: [{ function: { name: "record_meal", arguments: JSON.stringify(args) } }],
        },
      },
    ],
  };
}

describe("parseOpenAiMealResponse", () => {
  it("parses tool-call arguments into estimate items", () => {
    const result = parseOpenAiMealResponse(
      toolCallResponse({
        items: [
          { name: "рис отварной", estimatedWeightGrams: 150.4, confidence: "high" },
          { name: "куриная грудка", estimatedWeightGrams: 120, confidence: "medium" },
        ],
      }),
    );

    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toEqual({
      name: "рис отварной",
      estimatedWeightGrams: 150,
      confidence: "high",
    });
  });

  it("ignores invented calorie fields", () => {
    const result = parseOpenAiMealResponse(
      toolCallResponse({
        items: [{ name: "бургер", estimatedWeightGrams: 200, confidence: "low", calories: 550 }],
      }),
    );
    expect(result.items[0]).not.toHaveProperty("calories");
  });

  it("falls back to JSON embedded in content", () => {
    const result = parseOpenAiMealResponse({
      choices: [
        {
          message: {
            content: 'Вот результат: {"items":[{"name":"суп","estimatedWeightGrams":250,"confidence":"medium"}]}',
          },
        },
      ],
    });
    expect(result.items[0].name).toBe("суп");
  });

  it("throws on malformed tool arguments", () => {
    expect(() =>
      parseOpenAiMealResponse({
        choices: [{ message: { tool_calls: [{ function: { name: "record_meal", arguments: "{oops" } }] } }],
      }),
    ).toThrow();
  });

  it("throws when the response has no choices", () => {
    expect(() => parseOpenAiMealResponse({})).toThrow();
  });
});

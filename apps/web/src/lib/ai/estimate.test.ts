import { describe, expect, it } from "vitest";
import { parseEstimate } from "./estimate";
import { createClaudeEstimator } from "./vision-estimator";

describe("parseEstimate", () => {
  it("parses structured items and rounds weights", () => {
    const result = parseEstimate({
      items: [
        { name: "  рис отварной ", estimatedWeightGrams: 99.6, confidence: "high" },
        { name: "куриная грудка", estimatedWeightGrams: 150, confidence: "medium" },
      ],
    });

    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toEqual({ name: "рис отварной", estimatedWeightGrams: 100, confidence: "high" });
  });

  it("strips invented calorie fields instead of trusting them", () => {
    const result = parseEstimate({
      items: [{ name: "бургер", estimatedWeightGrams: 200, confidence: "low", calories: 550, protein: 20 }],
    });

    expect(result.items[0]).not.toHaveProperty("calories");
    expect(result.items[0]).not.toHaveProperty("protein");
    expect(Object.keys(result.items[0]).sort()).toEqual(["confidence", "estimatedWeightGrams", "name"]);
  });

  it("rejects an invalid payload", () => {
    expect(() => parseEstimate({ items: [{ name: "", estimatedWeightGrams: 0, confidence: "high" }] })).toThrow();
    expect(() => parseEstimate({ items: [] })).toThrow();
  });
});

describe("createClaudeEstimator", () => {
  it("returns a callable estimator without network access", () => {
    const estimator = createClaudeEstimator("test-key");
    expect(typeof estimator.estimateMeal).toBe("function");
  });
});

it("rejects oversized provider output before resolution", () => {
  const item = { name: "food", estimatedWeightGrams: 42, confidence: "medium" };
  expect(() => parseEstimate({ items: Array(25).fill(item) })).toThrow();
  expect(() => parseEstimate({ items: [{ ...item, estimatedWeightGrams: 10001 }] })).toThrow();
});

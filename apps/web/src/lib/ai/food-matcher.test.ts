import { describe, expect, it } from "vitest";
import { matchCandidates, normalizeFoodName, type CustomFoodCandidate } from "./food-matcher";

const custom: CustomFoodCandidate = { id: "cf1", name: "Овсянка с бананом" };

const off = {
  barcode: "4600000000000",
  name: "Куриная грудка",
  caloriesPer100g: 165,
  proteinPer100g: 31,
  carbsPer100g: 0,
  fatPer100g: 3.6,
  alcoholPer100g: null,
};

describe("normalizeFoodName", () => {
  it("lowercases, trims, strips diacritics and collapses spaces", () => {
    expect(normalizeFoodName("  Crème  Brûlée ")).toBe("creme brulee");
  });
});

describe("matchCandidates", () => {
  it("matches an own custom food by normalized name", () => {
    const result = matchCandidates("Овсянка  с бананом", [custom], []);
    expect(result.status).toBe("matched");
    expect(result.customFoodId).toBe("cf1");
  });

  it("falls back to the top OFF result", () => {
    const result = matchCandidates("куриная грудка", [], [off]);
    expect(result.status).toBe("matched");
    expect(result.offFood?.barcode).toBe("4600000000000");
  });

  it("returns manual when nothing matches (never throws)", () => {
    const result = matchCandidates("что-то странное", [custom], []);
    expect(result.status).toBe("manual");
    expect(result.customFoodId).toBeUndefined();
    expect(result.offFood).toBeUndefined();
  });

  it("prefers the user's own food over an OFF hit", () => {
    const result = matchCandidates("овсянка с бананом", [custom], [off]);
    expect(result.customFoodId).toBe("cf1");
    expect(result.offFood).toBeUndefined();
  });
});

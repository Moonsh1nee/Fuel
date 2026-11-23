import { describe, expect, it } from "vitest";
import { matchCandidates, normalizeFoodName, type CustomFoodCandidate } from "./food-matcher";

const custom: CustomFoodCandidate = { id: "cf1", name: "Овсянка с бананом" };

const off = {
  barcode: "4600000000000",
  name: "Протеиновый батончик",
  caloriesPer100g: 380,
  proteinPer100g: 30,
  carbsPer100g: 40,
  fatPer100g: 8,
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

  it("prefers the user's own food over everything else", () => {
    const result = matchCandidates("овсянка с бананом", [custom], [off]);
    expect(result.customFoodId).toBe("cf1");
    expect(result.offFood).toBeUndefined();
    expect(result.referenceFood).toBeUndefined();
  });

  it("matches a staple from the built-in reference table", () => {
    const result = matchCandidates("рис со специями (похоже на бирьяни)", [], []);
    expect(result.status).toBe("matched");
    expect(result.referenceFood?.name).toBe("рис отварной");
    expect(result.offFood).toBeUndefined();
  });

  it("prefers the reference table over OFF for generic dishes", () => {
    const result = matchCandidates("курица, кусочки/голень", [], [off]);
    expect(result.referenceFood?.name).toBe("куриная грудка");
    expect(result.offFood).toBeUndefined();
  });

  it("falls back to the top OFF result for unknown branded items", () => {
    const result = matchCandidates("протеиновый батончик", [], [off]);
    expect(result.status).toBe("matched");
    expect(result.offFood?.barcode).toBe("4600000000000");
  });

  it("skips OFF hits without calories and picks a usable one", () => {
    const empty = { ...off, barcode: "000", caloriesPer100g: null };
    const result = matchCandidates("протеиновый батончик", [], [empty, off]);
    expect(result.status).toBe("matched");
    expect(result.offFood?.barcode).toBe("4600000000000");
  });

  it("stays manual when nothing matches (never throws)", () => {
    const result = matchCandidates("что-то странное", [custom], []);
    expect(result.status).toBe("manual");
    expect(result.customFoodId).toBeUndefined();
    expect(result.referenceFood).toBeUndefined();
    expect(result.offFood).toBeUndefined();
  });

  it("stays manual when no OFF hit has calories", () => {
    const empty = { ...off, barcode: "000", caloriesPer100g: null };
    const result = matchCandidates("нечто непонятное", [], [empty]);
    expect(result.status).toBe("manual");
    expect(result.offFood).toBeUndefined();
  });
});

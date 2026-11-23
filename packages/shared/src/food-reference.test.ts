import { describe, expect, it } from "vitest";
import { findReferenceFood, searchReferenceFoods } from "./food-reference";

describe("findReferenceFood", () => {
  it("matches a plain staple name", () => {
    expect(findReferenceFood("рис отварной")?.caloriesPer100g).toBe(130);
  });

  it("matches through aliases", () => {
    expect(findReferenceFood("курица, кусочки/голень")?.name).toBe("куриная грудка");
    expect(findReferenceFood("гречка")?.name).toBe("гречка отварная");
  });

  it("prefers the longest matching key", () => {
    // "картофель" alone is boiled, but "картофель жареный" is a different food.
    expect(findReferenceFood("картофель жареный")?.name).toBe("картофель жареный");
    expect(findReferenceFood("картофель")?.name).toBe("картофель отварной");
    expect(findReferenceFood("куриное бедро")?.name).toBe("куриное бедро");
  });

  it("handles dish phrases that contain a known food", () => {
    expect(findReferenceFood("рис со специями (похоже на бирьяни)")?.name).toBe("рис отварной");
    expect(findReferenceFood("птица запечённая (целая курица)")?.name).toBe("куриная грудка");
  });

  it("carries alcohol for drinks", () => {
    expect(findReferenceFood("водка")?.alcoholPer100g).toBe(33);
    expect(findReferenceFood("водка")?.caloriesPer100g).toBe(231);
  });

  it("returns null for unknown or too-short input", () => {
    expect(findReferenceFood("что-то непонятное")).toBeNull();
    expect(findReferenceFood("") ).toBeNull();
    expect(findReferenceFood("я") ).toBeNull();
  });

  it("does not match inside a longer word (батончик is not батон)", () => {
    expect(findReferenceFood("протеиновый батончик")).toBeNull();
    expect(findReferenceFood("батон")).not.toBeNull();
  });

  it("matches a short food name used as a whole word in a dish", () => {
    expect(findReferenceFood("рис с приправами (бирьяни)")?.name).toBe("рис отварной");
    expect(findReferenceFood("рисовый уксус")).toBeNull();
  });
});

describe("searchReferenceFoods", () => {
  it("returns everyday staples for an empty query", () => {
    const results = searchReferenceFoods("");
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(8);
  });

  it("suggests staples by partial word", () => {
    const names = searchReferenceFoods("кур").map((food) => food.name);
    expect(names).toContain("куриная грудка");
  });

  it("ranks an exact name first", () => {
    expect(searchReferenceFoods("банан")[0].name).toBe("банан");
  });

  it("respects the limit and returns nothing for junk", () => {
    expect(searchReferenceFoods("а", 3).length).toBeLessThanOrEqual(3);
    expect(searchReferenceFoods("щщщщ")).toEqual([]);
  });
});

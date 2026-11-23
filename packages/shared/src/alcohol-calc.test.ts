import { describe, expect, it } from "vitest";
import { alcoholGramsFromAbv, COCKTAIL_TEMPLATES } from "./alcohol-calc";

describe("alcoholGramsFromAbv", () => {
  it("computes grams of pure alcohol for 40% ABV", () => {
    // 50 ml * 40% * 0.789 g/ml = 15.78 g -> 15.8
    expect(alcoholGramsFromAbv(50, 40)).toBe(15.8);
  });

  it("returns 0 for non-alcoholic or empty input", () => {
    expect(alcoholGramsFromAbv(200, 0)).toBe(0);
    expect(alcoholGramsFromAbv(0, 40)).toBe(0);
  });
});

describe("COCKTAIL_TEMPLATES", () => {
  it("includes a vodka+juice composite with two components", () => {
    const template = COCKTAIL_TEMPLATES.find((c) => c.name === "Водка с соком");
    expect(template).toBeDefined();
    expect(template!.components.length).toBeGreaterThanOrEqual(2);
    expect(template!.components[0].abvPercent).toBe(40);
  });
});

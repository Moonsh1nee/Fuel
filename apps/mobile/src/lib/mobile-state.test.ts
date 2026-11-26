import { describe, expect, it } from "vitest";
import { nutritionDraft, readFoodPortion, nextDay, parseFuelLink, accountKey, profileDraft, editCandidate, prepareCandidate, type Candidate } from "./mobile-state";

describe("mobile account and QR navigation", () => {
  it("isolates identical resources by current account", () => {
    expect(accountKey("a", "day", "2026-01-01")).not.toEqual(accountKey("b", "day", "2026-01-01"));
    expect(accountKey("a", "day", "2026-01-01").slice(0, -1)).toEqual(accountKey("a", "day"));
  });
  it("keeps only expected Fuel destinations across login", () => {
    expect(parseFuelLink("fuel://recipe/abc-123")).toBe("/recipe/abc-123");
    expect(parseFuelLink("/food/item1")).toBe("/food/item1");
    for (const url of ["https://outside.com", "fuel://login", "fuel://food/../settings", "/recipe/one?x=2", "/food/a/b"]) {
      expect(parseFuelLink(url)).toBeNull();
    }
  });
});

describe("diary dates and stored profile", () => {
  it("moves by calendar days over leap years and year boundaries", () => {
    expect(nextDay("2024-03-01", -1)).toBe("2024-02-29");
    expect(nextDay("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("preserves values submitted by a different client and leaves a new profile blank", () => {
    expect(profileDraft(null).heightCm).toBe("");
    expect(profileDraft({ sex:"FEMALE", birthDate:"1993-04-08T00:00:00.000Z", heightCm:164,
      activityLevel:"LIGHT", goalType:"GAIN", goalRateKgPerWeek:0.25 })).toEqual({
      sex:"FEMALE", birthDate:"1993-04-08", heightCm:"164", activityLevel:"LIGHT",
      goalType:"GAIN", goalRateKgPerWeek:"0.25"});
  });
});

describe("food diary nutrition editor", () => {
  it("keeps manual portion values, unknowns and a measured zero", () => {
    const draft = nutritionDraft(null);
    expect(readFoodPortion({ ...draft, caloriesPer100g: "0", proteinPer100g: "3,5" }, null)).toEqual({
      calories: 0, protein: 3.5, fat: null, carbs: null, alcohol: null,
    });
    expect(readFoodPortion({ ...draft, caloriesPer100g: "1.5" }, null)).toBeNull();
    expect(readFoodPortion({ ...draft, fatPer100g: "-1" }, null)).toBeNull();
  });
  it("allows completing nutrition from a label and scales the edited values to the selected grams", () => {
    const draft = nutritionDraft({ caloriesPer100g: 80, proteinPer100g: null, carbsPer100g: 0, fatPer100g: null });
    expect(readFoodPortion({ ...draft, proteinPer100g: "2,5" }, "200")).toEqual({
      calories: 160, protein: 5, carbs: 0, fat: null, alcohol: null,
    });
    expect(readFoodPortion(draft, "")).toBeNull();
    expect(readFoodPortion(draft, "10001")).toBeNull();
  });
});

describe("AI review", () => {
  const matched: Candidate = { id:"one", name:"Кефир", estimatedWeightGrams:100, confidence:"high",
    status:"matched", source:"reference", per100g:{caloriesPer100g:50, proteinPer100g:3, carbsPer100g:4, fatPer100g:null, alcoholPer100g:0} };
  it("rescales all available values and submits only user choices for matched food", () => {
    const draft = {...editCandidate(matched), grams:"200"};
    const item = prepareCandidate(draft);
    expect(item?.scaled).toEqual({calories:100, protein:6, carbs:8, fat:null, alcohol:0});
    expect(item?.input).toEqual({id:"one", name:"Кефир", grams:200});
    expect(prepareCandidate({...draft, grams:"50"})?.scaled.calories).toBe(25);
    expect(prepareCandidate({...draft, grams:""})).toBeNull();
  });
  it("preserves unknown, accepts measured zero and decimal commas in manual input", () => {
    const draft=editCandidate({...matched,status:"manual",per100g:null});
    const result=prepareCandidate({...draft, manual:{...draft.manual, proteinPer100g:"0", fatPer100g:"2,5"}});
    expect(result?.input.manualPer100g).toEqual({caloriesPer100g:null, proteinPer100g:0, fatPer100g:2.5, carbsPer100g:null, alcoholPer100g:null});
    expect(prepareCandidate({...draft,manual:{...draft.manual, fatPer100g:"-1"}})).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { dayCaption, metric, moveDay, aiConfirmation, blankPer100g, type AiItem } from "./diary-view";

describe("diary presentation", () => {
  it("distinguishes missing, partial and known zero totals", () => {
    expect(metric([])).toEqual({value:null, complete:false});
    expect(metric([null])).toEqual({value:null, complete:false});
    expect(metric([0])).toEqual({value:0, complete:true});
    expect(metric([null, 0, 12])).toEqual({value:12, complete:false});
  });
  it("formats historical dates across a year boundary", () => {
    expect(moveDay("2027-01-01", -1)).toBe("2026-12-31");
    expect(dayCaption("2026-12-31", "2027-01-01")).toContain("Вчера");
    expect(dayCaption("2026-12-30", "2027-01-01")).toContain("2026");
  });
  it("sends the stable item and raw portion, transmitting only manual reference values", () => {
    const item: AiItem = { id:"p1", name:"Рис", grams:"150", confidence:"high", status:"matched", source:"reference", per100g:{...blankPer100g, caloriesPer100g:170} };
    expect(aiConfirmation(item)).toEqual({id:"p1", name:"Рис", grams:150});
    expect(aiConfirmation({...item, status:"manual"}).manualPer100g?.caloriesPer100g).toBe(170);
  });
});

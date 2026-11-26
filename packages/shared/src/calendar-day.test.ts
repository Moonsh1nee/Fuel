import { it, expect } from "vitest";
import * as shared from "./index";

it("accepts real calendar dates and rejects rollover or timestamps", () => {
  expect(shared.isCalendarDay("2024-02-29")).toBe(true);
  expect(shared.isCalendarDay("2026-02-29")).toBe(false);
  expect(shared.isCalendarDay("2026-04-31")).toBe(false);
  expect(shared.isCalendarDay("2026-03-01T00:00:00Z")).toBe(false);
});

it("keeps selected civil days across UTC, GMT+3 and GMT-5", () => {
  const instant = new Date("2026-11-25T21:30:00Z");
  expect(shared.calendarDayInZone(instant, "UTC")).toBe("2026-11-25");
  expect(shared.calendarDayInZone(instant, "Europe/Volgograd")).toBe("2026-11-26");
  expect(shared.calendarDayInZone(new Date("2026-11-26T03:30:00Z"), "America/New_York")).toBe("2026-11-25");
  expect(shared.calendarDayDate("2026-11-26").toISOString()).toBe("2026-11-26T00:00:00.000Z");
});

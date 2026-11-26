import { calendarDayDate, isCalendarDay, localCalendarDay } from "@fuel/shared";
import { z } from "zod";

export const daySchema = z.string().refine(isCalendarDay, "Invalid calendar day");
export function dayKey(value: Date | string): string {
  return daySchema.parse(typeof value === "string" ? value : localCalendarDay(value));
}

/** Rows awaiting explicit legacy-zone backfill retain their UTC storage day. */
export function calendarRange(start: string, end: string) {
  return { OR: [
    { dayKey: { gte: start, lt: end } },
    { dayKey: null, date: { gte: calendarDayDate(start), lt: calendarDayDate(end) } },
  ] };
}
export function nextDay(day: string): string {
  const date = calendarDayDate(day);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

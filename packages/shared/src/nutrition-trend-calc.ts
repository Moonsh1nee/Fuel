import type { MacroEntry } from "./macro-summary-calc";
import { calendarDayDate, localCalendarDay } from "./calendar-day";

export interface DailyMacroPoint {
  dateLabel: string;
  calories: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  entriesCount: number;
  partial: boolean;
}

/** Missing measurements create gaps. Mixed days sum known measurements and flag the subtotal. */
export function buildDailyMacroTrend(
  entries: (MacroEntry & { date?: Date; dayKey?: string | null })[],
  start: Date | string, days: number,
): DailyMacroPoint[] {
  const byDay = new Map<string, MacroEntry[]>();
  for (const entry of entries) {
    const key = entry.dayKey ?? (entry.date && localCalendarDay(entry.date));
    if (!key) continue;
    const list = byDay.get(key) ?? [];
    list.push(entry);
    byDay.set(key, list);
  }

  const day = calendarDayDate(typeof start === "string" ? start : localCalendarDay(start));
  const points: DailyMacroPoint[] = [];
  for (let i = 0; i < days; i++) {
    const dateLabel = day.toISOString().slice(0, 10);
    const logs = byDay.get(dateLabel) ?? [];
    const point: DailyMacroPoint = { dateLabel, entriesCount: logs.length, partial: false, calories: null, protein: null, carbs: null, fat: null };
    for (const field of ["calories", "protein", "carbs", "fat"] as const) {
      for (const log of logs) {
        if (log[field] === null) point.partial = true;
        else point[field] = (point[field] ?? 0) + log[field];
      }
    }
    points.push(point);
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return points;
}

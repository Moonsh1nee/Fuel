import { z } from "zod";
import { calendarDayDate, computeDailyProgress, computeMacroSummary, type MacroEntry } from "@fuel/shared";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api/api-error";
import { calendarRange, dayKey, daySchema, nextDay } from "@/lib/calendar";
import { getDailyTargets } from "./goal.service";

export const mealTypeSchema = z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]);
const amount = z.number().min(0).max(10000).nullish();
export const foodLogCreateSchema = z.object({
  date: daySchema, mealType: mealTypeSchema, name: z.string().trim().min(1).max(200),
  calories: z.number().int().min(0).max(100000).nullish(),
  protein: amount, carbs: amount, fat: amount, alcoholGrams: amount, gramsLogged: amount,
  notes: z.string().max(500).nullish(),
});
export type FoodLogCreateInput = z.infer<typeof foodLogCreateSchema>;

function keyed<T extends { dayKey: string | null; date: Date }>(row: T) {
  return { ...row, dayKey: row.dayKey ?? row.date.toISOString().slice(0, 10) };
}

export async function listFoodLogs(userId: string, date: Date | string) {
  const day = dayKey(date);
  const rows = await prisma.foodLog.findMany({
    where: { userId, deletedAt: null, ...calendarRange(day, nextDay(day)) },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.map(keyed);
}

export async function listFoodLogsRange(userId: string, start: Date | string, end: Date | string) {
  const rows = await prisma.foodLog.findMany({
    where: { userId, deletedAt: null, ...calendarRange(dayKey(start), dayKey(end)) },
    orderBy: { date: "asc" },
  });
  return rows.map(keyed);
}

export async function recentFoodLogs(userId: string, limit = 12) {
  const rows = await prisma.foodLog.findMany({
    where: { userId, deletedAt: null }, take: z.number().int().min(1).max(50).parse(limit),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  return rows.map(keyed);
}

export async function createFoodLog(userId: string, input: unknown) {
  const { date, ...fields } = foodLogCreateSchema.parse(input);
  return keyed(await prisma.foodLog.create({ data: { ...fields, userId, dayKey: date, date: calendarDayDate(date) } }));
}

export async function updateFoodLog(userId: string, id: string, input: unknown) {
  const { date, ...fields } = foodLogCreateSchema.partial().strict().parse(input);
  const [row] = await prisma.foodLog.updateManyAndReturn({
    where: { id, userId, deletedAt: null },
    data: { ...fields, ...(date ? { dayKey: date, date: calendarDayDate(date) } : {}) },
  });
  if (!row) throw new ApiError(404, "NOT_FOUND");
  return keyed(row);
}

export async function deleteFoodLog(userId: string, id: string) {
  const { count } = await prisma.foodLog.updateMany({ where: { id, userId, deletedAt: null }, data: { deletedAt: new Date() } });
  if (!count) throw new ApiError(404, "NOT_FOUND");
}

export async function restoreFoodLog(userId: string, id: string) {
  const [row] = await prisma.foodLog.updateManyAndReturn({ where: { id, userId }, data: { deletedAt: null } });
  if (!row) throw new ApiError(404, "NOT_FOUND");
  return keyed(row);
}

export async function repeatFoodLog(userId: string, id: string, input: unknown) {
  const row = await prisma.foodLog.findFirst({ where: { id, userId, deletedAt: null } });
  if (!row) throw new ApiError(404, "NOT_FOUND");
  const target = z.object({ date: daySchema, mealType: mealTypeSchema }).parse(input);
  return createFoodLog(userId, { ...row, ...target });
}

export async function getDailyMacroSummary(userId: string, date: Date | string) {
  return summarizeDay(await listFoodLogs(userId, date), null).summary;
}

export function summarizeDay(logs: (MacroEntry & { alcoholGrams: number | null })[],
  targets: Parameters<typeof computeDailyProgress>[1] | null) {
  const entries = logs.map(log => ({ ...log, alcohol: log.alcoholGrams }));
  const partial = entries.some(row => [row.calories, row.protein, row.carbs, row.fat].includes(null));
  const caloriesKnown = entries.length > 0 && entries.every(row => row.calories !== null);
  return { summary: computeMacroSummary(entries), partial,
    progress: targets && caloriesKnown ? computeDailyProgress(entries, targets) : null };
}

export async function getDaySummary(userId: string, date: Date | string) {
  const [logs, targets] = await Promise.all([listFoodLogs(userId, date), getDailyTargets(userId, dayKey(date))]);
  return { logs, targets, ...summarizeDay(logs, targets) };
}

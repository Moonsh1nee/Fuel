import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { computeDailyProgress, computeMacroSummary } from "@fuel/shared";
import { getDailyTargets } from "@/lib/services/goal.service";

export const foodLogCreateSchema = z.object({
  date: z.coerce.date(),
  mealType: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]),
  name: z.string().min(1).max(200),
  calories: z.number().int().min(0).optional(),
  protein: z.number().min(0).optional(),
  carbs: z.number().min(0).optional(),
  fat: z.number().min(0).optional(),
  alcoholGrams: z.number().min(0).optional(),
  gramsLogged: z.number().min(0).optional(),
  notes: z.string().max(500).optional(),
});

export type FoodLogCreateInput = z.infer<typeof foodLogCreateSchema>;

function dayRange(date: Date): { start: Date; end: Date } {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

export async function listFoodLogs(userId: string, date: Date) {
  const { start, end } = dayRange(date);
  return prisma.foodLog.findMany({
    where: { userId, date: { gte: start, lt: end } },
    orderBy: { createdAt: "asc" },
  });
}

export async function listFoodLogsRange(userId: string, start: Date, end: Date) {
  return prisma.foodLog.findMany({
    where: { userId, date: { gte: start, lt: end } },
    orderBy: { date: "asc" },
  });
}

export async function createFoodLog(userId: string, input: unknown) {
  const data = foodLogCreateSchema.parse(input);
  return prisma.foodLog.create({ data: { ...data, userId } });
}

export async function deleteFoodLog(userId: string, id: string) {
  await prisma.foodLog.deleteMany({ where: { id, userId } });
}

export async function getDailyMacroSummary(userId: string, date: Date) {
  const logs = await listFoodLogs(userId, date);
  return computeMacroSummary(logs);
}

/**
 * Full day view: the logs, their macro summary, the caller's targets and the
 * progress of consumed calories against the corridor (null when the profile /
 * weight is incomplete).
 */
export async function getDaySummary(userId: string, date: Date) {
  const logs = await listFoodLogs(userId, date);
  const targets = await getDailyTargets(userId);
  return {
    logs,
    summary: computeMacroSummary(logs),
    targets,
    progress: targets ? computeDailyProgress(logs, targets) : null,
  };
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser as requireUserId } from "@/lib/auth-helpers";
import {
  recentFoodLogs, restoreFoodLog as restoreLog, updateFoodLog as updateLog, repeatFoodLog as repeatLog,
  createFoodLog as createFoodLogService,
  deleteFoodLog as deleteFoodLogService,
  getDailyMacroSummary as getDailyMacroSummaryService,
  listFoodLogs as listFoodLogsService,
  listFoodLogsRange as listFoodLogsRangeService,
} from "@/lib/services/food-log.service";

// --- Nutrition plans ---

const mealTypeSchema = z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]);

const nutritionPlanSchema = z.object({
  name: z.string().min(1).max(150),
  description: z.string().max(500).optional(),
  targetCalories: z.number().int().min(0).optional(),
  targetProtein: z.number().min(0).optional(),
  targetCarbs: z.number().min(0).optional(),
  targetFat: z.number().min(0).optional(),
});

export async function listNutritionPlans() {
  const userId = await requireUserId();
  return prisma.nutritionPlan.findMany({
    where: { userId },
    include: { meals: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function createNutritionPlan(input: unknown) {
  const userId = await requireUserId();
  const data = nutritionPlanSchema.parse(input);
  const plan = await prisma.nutritionPlan.create({ data: { ...data, userId } });
  revalidatePath("/nutrition");
  return plan;
}

export async function updateNutritionPlan(id: string, input: unknown) {
  const userId = await requireUserId();
  const data = nutritionPlanSchema.partial().parse(input);
  await prisma.nutritionPlan.updateMany({ where: { id, userId }, data });
  revalidatePath("/nutrition");
}

export async function deleteNutritionPlan(id: string) {
  const userId = await requireUserId();
  await prisma.nutritionPlan.deleteMany({ where: { id, userId } });
  revalidatePath("/nutrition");
}

export async function setActiveNutritionPlan(id: string) {
  const userId = await requireUserId();
  await prisma.$transaction(async tx => {
    // Two first-time selections must serialize even when there is no active plan to lock.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const selected = await tx.nutritionPlan.findFirst({ where: { id, userId }, select: { id: true } });
    if (!selected) throw new Error("Plan not found");

    await tx.nutritionPlan.updateMany({ where: { userId, isActive: true, id: { not: id } }, data: { isActive: false } });
    await tx.nutritionPlan.update({ where: { id, userId }, data: { isActive: true } });
  });
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
}

const mealTemplateSchema = z.object({
  mealType: mealTypeSchema,
  name: z.string().min(1).max(150),
  calories: z.number().int().min(0).optional(),
  protein: z.number().min(0).optional(),
  carbs: z.number().min(0).optional(),
  fat: z.number().min(0).optional(),
});

export async function createMealTemplate(planId: string, input: unknown) {
  const userId = await requireUserId();
  const plan = await prisma.nutritionPlan.findFirst({ where: { id: planId, userId } });
  if (!plan) throw new Error("Plan not found");

  const data = mealTemplateSchema.parse(input);
  const meal = await prisma.mealTemplate.create({ data: { ...data, planId } });
  revalidatePath("/nutrition");
  return meal;
}

export async function deleteMealTemplate(id: string) {
  const userId = await requireUserId();
  const meal = await prisma.mealTemplate.findFirst({
    where: { id },
    include: { plan: true },
  });
  if (!meal || meal.plan.userId !== userId) throw new Error("Not found");
  await prisma.mealTemplate.delete({ where: { id } });
  revalidatePath("/nutrition");
}

// --- Food log (delegates to the shared food-log service) ---

export async function listFoodLogs(date: Date | string) {
  const userId = await requireUserId();
  return listFoodLogsService(userId, date);
}

export async function listFoodLogsRange(start: Date | string, end: Date | string) {
  const userId = await requireUserId();
  return listFoodLogsRangeService(userId, start, end);
}

export async function createFoodLog(input: unknown) {
  const userId = await requireUserId();
  const log = await createFoodLogService(userId, input);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return log;
}

export async function deleteFoodLog(id: string) {
  const userId = await requireUserId();
  await deleteFoodLogService(userId, id);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
}

export async function getDailyMacroSummary(date: Date | string) {
  const userId = await requireUserId();
  return getDailyMacroSummaryService(userId, date);
}

export async function listRecentFoodLogs(limit = 12) {
  return recentFoodLogs(await requireUserId(), limit);
}
function refreshDiary() {
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
}
export async function restoreFoodLog(id: string) {
  const log = await restoreLog(await requireUserId(), id);
  refreshDiary();
  return log;
}
export async function updateFoodLog(id: string, input: unknown) {
  const log = await updateLog(await requireUserId(), id, input);
  refreshDiary();
  return log;
}
export async function repeatFoodLog(id: string, date: string, mealType: string) {
  const log = await repeatLog(await requireUserId(), id, { date, mealType });
  refreshDiary();
  return log;
}

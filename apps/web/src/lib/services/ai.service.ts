import { randomUUID } from "node:crypto";
import { deadline } from "@/lib/deadline";
import { daySchema } from "@/lib/calendar";
import { withProviderBudget } from "@/lib/ai/budget";
import { z } from "zod";
import { calendarDayDate, scaleMacrosByGrams, type MacrosPer100g } from "@fuel/shared";
import { ApiError } from "@/lib/api/api-error";
import { prisma } from "@/lib/prisma";
import { describeProvider, getEstimator } from "@/lib/ai/estimator-factory";
import { matchCandidates } from "@/lib/ai/food-matcher";
import type { EstimateItem, EstimateResult } from "@/lib/ai/estimate";
import { searchOffFoods } from "@/lib/off-search";

export interface ResolvedCandidate {
  id: string;
  name: string;
  estimatedWeightGrams: number;
  confidence: "high" | "medium" | "low";
  status: "matched" | "manual";
  /** Where the macros came from. */
  source?: "custom" | "reference" | "off";
  customFoodId?: string;
  barcode?: string;
  per100g: MacrosPer100g | null;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  alcohol?: number;
}

export interface EstimateResponse {
  estimateId: string;
  items: ResolvedCandidate[];
}

/**
 * Recognizes the meal via the vision model, then resolves each component
 * against the user's foods / Open Food Facts for authoritative macros. Every
 * result is persisted (AiEstimate + items) for later confirmation and auditing.
 */
export async function estimateMeal(
  userId: string,
  imageBytes: Buffer,
  mimeType: string,
  signal?: AbortSignal,
): Promise<EstimateResponse> {
  return estimateMealFromFrames(userId, [{ bytes: imageBytes, mimeType }], signal);
}

export interface VideoFrame { bytes: Buffer; mimeType: string }

/** One provider call at a time per reservation, including video. A failed frame can still incur cost. */
export async function bestFrame<T>(frames: T[], recognize: (frame: T) => Promise<EstimateResult>, signal?: AbortSignal) {
  let best: EstimateResult | null = null;
  let reachedProvider = false;
  for (const frame of frames) {
    signal?.throwIfAborted();
    try {
      const result = await recognize(frame);
      reachedProvider = true;
      if (!best || result.items.length > best.items.length) best = result;
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) reachedProvider = true;
    }
  }
  signal?.throwIfAborted();
  if (best?.items.length) return best;
  if (reachedProvider) throw new ApiError(422, "NOTHING_RECOGNIZED");
  throw new ApiError(502, "AI_PROVIDER_FAILED");
}

export async function estimateMealFromFrames(userId: string, frames: VideoFrame[], signal?: AbortSignal): Promise<EstimateResponse> {
  const estimator = getEstimator();
  const best = await withProviderBudget(userId, frames.length, () => bestFrame(
    frames, frame => estimator.estimateMeal(frame.bytes, frame.mimeType, signal), signal,
  ), signal);
  return resolveAndPersist(userId, best.items, signal);
}

/** Resolves recognized components to authoritative macros and persists the audit row. */
async function resolveAndPersist(
  userId: string,
  recognized: EstimateItem[],
  signal?: AbortSignal,
): Promise<EstimateResponse> {
  const customFoods = await prisma.customFood.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      caloriesPer100g: true,
      proteinPer100g: true,
      carbsPer100g: true,
      fatPer100g: true,
      alcoholPer100g: true,
    },
  });

  const offDeadline = deadline(7000, signal);
  async function resolve(item: EstimateItem): Promise<ResolvedCandidate> {
    signal?.throwIfAborted();
    let match = matchCandidates(item.name, customFoods, []);
    if (match.status === "manual" && !offDeadline.aborted) {
      const results = await searchOffFoods(item.name, 5, offDeadline).catch(() => []);
      match = matchCandidates(item.name, customFoods, results);
    }

    let per100g: MacrosPer100g | null = null;
    let customFoodId: string | undefined;
    let barcode: string | undefined;
    let source: ResolvedCandidate["source"];

    if (match.customFoodId) {
      const food = customFoods.find((f) => f.id === match.customFoodId);
      if (food) {
        per100g = {
          caloriesPer100g: food.caloriesPer100g,
          proteinPer100g: food.proteinPer100g,
          carbsPer100g: food.carbsPer100g,
          fatPer100g: food.fatPer100g,
          alcoholPer100g: food.alcoholPer100g,
        };
        customFoodId = food.id;
        source = "custom";
      }
    } else if (match.referenceFood) {
      const food = match.referenceFood;
      per100g = {
        caloriesPer100g: food.caloriesPer100g,
        proteinPer100g: food.proteinPer100g,
        carbsPer100g: food.carbsPer100g,
        fatPer100g: food.fatPer100g,
        alcoholPer100g: food.alcoholPer100g ?? null,
      };
      source = "reference";
    } else if (match.offFood) {
      const food = match.offFood;
      per100g = {
        caloriesPer100g: food.caloriesPer100g,
        proteinPer100g: food.proteinPer100g,
        carbsPer100g: food.carbsPer100g,
        fatPer100g: food.fatPer100g,
        alcoholPer100g: food.alcoholPer100g ?? null,
      };
      barcode = food.barcode ?? undefined;
      source = "off";
    }

    // An identified product can still have no measured nutrients.
    if (per100g && Object.values(per100g).every(value => value == null)) per100g = null;
    const scaled = per100g ? scaleMacrosByGrams(per100g, item.estimatedWeightGrams) : null;

    return {
      id: randomUUID(),
      name: item.name,
      estimatedWeightGrams: item.estimatedWeightGrams,
      confidence: item.confidence,
      status: per100g ? "matched" : "manual",
      source,
      customFoodId,
      barcode,
      per100g,
      calories: scaled?.calories ?? undefined,
      protein: scaled?.protein ?? undefined,
      carbs: scaled?.carbs ?? undefined,
      fat: scaled?.fat ?? undefined,
      alcohol: scaled?.alcohol ?? undefined,
    };
  }
  const items: ResolvedCandidate[] = [];
  for (let start = 0; start < recognized.length; start += 3) {
    items.push(...await Promise.all(recognized.slice(start, start + 3).map(resolve)));
  }
  signal?.throwIfAborted();

  const estimate = await prisma.aiEstimate.create({
    data: {
      userId,
      provider: describeProvider().provider,
      model: describeProvider().model,
      items: {
        create: items.map((item) => ({
          id: item.id,
          source: item.source ?? "manual",
          per100g: item.per100g ? { ...item.per100g } : undefined,
          name: item.name,
          estimatedWeightGrams: item.estimatedWeightGrams,
          confidence: item.confidence,
          status: item.status === "matched" ? "pending" : "manual",
          resolvedCustomFoodId: item.customFoodId ?? null,
          resolvedBarcode: item.barcode ?? null,
          resolvedCalories: item.calories ?? null,
          resolvedProtein: item.protein ?? null,
          resolvedCarbs: item.carbs ?? null,
          resolvedFat: item.fat ?? null,
          resolvedAlcohol: item.alcohol ?? null,
        })),
      },
    },
  });

  return { estimateId: estimate.id, items };
}

// The product library permits densities up to 10000 per 100 g. Its snapshots must remain confirmable.
const nutrient = z.number().min(0).max(10000).nullable();
const per100gSchema = z.object({
  caloriesPer100g: nutrient, proteinPer100g: nutrient, carbsPer100g: nutrient, fatPer100g: nutrient,
  alcoholPer100g: nutrient.optional(),
}).strict();
export const confirmItemSchema = z.object({
  id: z.string().min(1).max(128), name: z.string().trim().min(1).max(200).optional(),
  grams: z.number().positive().max(10000), manualPer100g: per100gSchema.optional(),
}).strict();
export const confirmEstimateSchema = z.object({
  date: daySchema, mealType: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]),
  items: z.array(confirmItemSchema).min(1).max(24)
    .refine(items => new Set(items.map(item => item.id)).size === items.length, "Duplicate candidate"),
}).strict();

export function confirmedNutrition(snapshot: MacrosPer100g | null, item: z.infer<typeof confirmItemSchema>) {
  if (snapshot && item.manualPer100g) throw new ApiError(400, "MATCHED_NUTRITION_OVERRIDE");
  const values = snapshot ?? item.manualPer100g ?? {
    caloriesPer100g: null, proteinPer100g: null, carbsPer100g: null, fatPer100g: null,
  };
  return scaleMacrosByGrams(values, item.grams);
}

export async function confirmEstimate(userId: string, estimateId: string, input: unknown) {
  const { date, mealType, items } = confirmEstimateSchema.parse(input);
  return prisma.$transaction(async tx => {
    const estimate = await tx.aiEstimate.findFirst({ where: { id: estimateId, userId }, include: { items: true } });
    if (!estimate) throw new ApiError(404, "ESTIMATE_NOT_FOUND");
    const selected = items.map(item => {
      const original = estimate.items.find(row => row.id === item.id);
      if (!original) throw new ApiError(400, "UNKNOWN_ESTIMATE_ITEM");
      return { item, original };
    });
    // PostgreSQL rechecks this predicate after a competing UPDATE commits.
    const claim = await tx.aiEstimate.updateMany({
      where: { id: estimateId, userId, confirmedAt: null }, data: { confirmedAt: new Date(), confirmedCount: items.length },
    });
    if (!claim.count) {
      const prior = await tx.aiEstimate.findUniqueOrThrow({ where: { id: estimateId }, select: { confirmedCount: true } });
      if (prior.confirmedCount === null) throw new ApiError(409, "LEGACY_ESTIMATE_CONFIRMED");
      return { created: prior.confirmedCount };
    }
    const logs = selected.map(({ item, original }) => {
      // Legacy pending estimates only kept rounded absolute totals. Recover their original density.
      const legacy = (value: number | null) => value === null || original.estimatedWeightGrams <= 0
        ? null : value * 100 / original.estimatedWeightGrams;
      const snapshot = original.per100g ? per100gSchema.parse(original.per100g)
        : !original.source && original.status === "pending" ? {
          caloriesPer100g: legacy(original.resolvedCalories), proteinPer100g: legacy(original.resolvedProtein),
          carbsPer100g: legacy(original.resolvedCarbs), fatPer100g: legacy(original.resolvedFat),
          alcoholPer100g: legacy(original.resolvedAlcohol),
        } : null;
      const macros = confirmedNutrition(snapshot, item);
      return { userId, dayKey: date, date: calendarDayDate(date), mealType, name: item.name ?? original.name,
        aiItemId: item.id, gramsLogged: item.grams, calories: macros.calories, protein: macros.protein,
        carbs: macros.carbs, fat: macros.fat, alcoholGrams: macros.alcohol };
    });
    await tx.foodLog.createMany({ data: logs });
    await tx.aiEstimateItem.updateMany({ where: { estimateId }, data: { status: "rejected" } });
    for (const { item } of selected) {
      await tx.aiEstimateItem.update({ where: { id: item.id }, data: { status: "confirmed", manualPer100g: item.manualPer100g } });
    }
    return { created: logs.length };
  }, { isolationLevel: "ReadCommitted" });
}

import { z } from "zod";
import { scaleMacrosByGrams, type MacrosPer100g } from "@fuel/shared";
import { ApiError } from "@/lib/api/api-error";
import { prisma } from "@/lib/prisma";
import { describeProvider, getEstimator } from "@/lib/ai/estimator-factory";
import { matchCandidates } from "@/lib/ai/food-matcher";
import type { EstimateItem } from "@/lib/ai/estimate";
import { searchOffFoods } from "@/lib/off-search";

export interface ResolvedCandidate {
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
): Promise<EstimateResponse> {
  const estimator = getEstimator(); // throws AI_NOT_CONFIGURED (503) if unset
  const recognized = await estimator.estimateMeal(imageBytes, mimeType);
  return resolveAndPersist(userId, recognized.items);
}

export interface VideoFrame {
  bytes: Buffer;
  mimeType: string;
}

/**
 * Video estimation: the client extracts a few frames and uploads them here.
 * Each frame is estimated, and the frame with the most recognized components
 * wins (a blurry opening frame typically yields fewer). Frames that fail are
 * skipped rather than failing the whole request.
 */
export async function estimateMealFromFrames(
  userId: string,
  frames: VideoFrame[],
): Promise<EstimateResponse> {
  const estimator = getEstimator();

  const results = await Promise.all(
    frames.map((frame) =>
      estimator
        .estimateMeal(frame.bytes, frame.mimeType)
        .catch(() => ({ items: [] as EstimateItem[] })),
    ),
  );

  const best = results.reduce(
    (current, candidate) => (candidate.items.length > current.items.length ? candidate : current),
    { items: [] as EstimateItem[] },
  );

  if (best.items.length === 0) throw new ApiError(422, "NOTHING_RECOGNIZED");

  return resolveAndPersist(userId, best.items);
}

/** Resolves recognized components to authoritative macros and persists the audit row. */
async function resolveAndPersist(
  userId: string,
  recognized: EstimateItem[],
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

  const items: ResolvedCandidate[] = [];

  for (const item of recognized) {
    const offResults = await searchOffFoods(item.name).catch(() => []);
    const match = matchCandidates(item.name, customFoods, offResults);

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

    const scaled = per100g ? scaleMacrosByGrams(per100g, item.estimatedWeightGrams) : null;

    items.push({
      name: item.name,
      estimatedWeightGrams: item.estimatedWeightGrams,
      confidence: item.confidence,
      status: match.status,
      source,
      customFoodId,
      barcode,
      per100g,
      calories: scaled?.calories ?? undefined,
      protein: scaled?.protein ?? undefined,
      carbs: scaled?.carbs ?? undefined,
      fat: scaled?.fat ?? undefined,
      alcohol: scaled?.alcohol ?? undefined,
    });
  }

  const estimate = await prisma.aiEstimate.create({
    data: {
      userId,
      provider: describeProvider().provider,
      model: describeProvider().model,
      items: {
        create: items.map((item) => ({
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

// `nullish` (not just optional): mobile clients serialize absent macros as
// JSON null, which a plain `.optional()` would reject with a 400.
export const confirmItemSchema = z.object({
  name: z.string().min(1).max(200),
  grams: z.number().positive(),
  calories: z.number().int().min(0).nullish(),
  protein: z.number().min(0).nullish(),
  carbs: z.number().min(0).nullish(),
  fat: z.number().min(0).nullish(),
  alcohol: z.number().min(0).nullish(),
});

export const confirmEstimateSchema = z.object({
  mealType: z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"]).default("SNACK"),
  items: z.array(confirmItemSchema).min(1),
});

/**
 * Writes the confirmed (and possibly user-edited) candidates as FoodLog rows
 * and marks the audit estimate as confirmed. Only the caller's own estimate
 * can be confirmed (IDOR-safe).
 */
export async function confirmEstimate(userId: string, estimateId: string, input: unknown) {
  const { mealType, items } = confirmEstimateSchema.parse(input);

  const estimate = await prisma.aiEstimate.findFirst({ where: { id: estimateId, userId } });
  if (!estimate) throw new ApiError(404, "ESTIMATE_NOT_FOUND");

  const date = new Date();

  const logs = await prisma.$transaction(
    items.map((item) =>
      prisma.foodLog.create({
        data: {
          userId,
          date,
          mealType,
          name: item.name,
          gramsLogged: item.grams,
          calories: item.calories ?? undefined,
          protein: item.protein ?? undefined,
          carbs: item.carbs ?? undefined,
          fat: item.fat ?? undefined,
          alcoholGrams: item.alcohol ?? undefined,
        },
      }),
    ),
  );

  await prisma.aiEstimateItem.updateMany({ where: { estimateId }, data: { status: "confirmed" } });

  return { created: logs.length };
}

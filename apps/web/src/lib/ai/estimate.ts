import { ApiError } from "@/lib/api/api-error";
import { z } from "zod";

export type Confidence = "high" | "medium" | "low";

export interface EstimateItem {
  name: string;
  estimatedWeightGrams: number;
  confidence: Confidence;
}

export interface EstimateResult {
  items: EstimateItem[];
}

/**
 * Strict output contract for the vision model. It deliberately has NO calorie
 * or macro fields: the model only recognizes ingredients and estimates their
 * weight, and authoritative nutrition comes from the food database. zod's
 * default "strip" behaviour means any extra field the model invents (e.g.
 * `calories`) is discarded rather than trusted.
 */
export const estimateItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  estimatedWeightGrams: z.number().min(1).max(10000),
  confidence: z.enum(["high", "medium", "low"]),
});

export const estimateResponseSchema = z.object({
  items: z.array(estimateItemSchema).min(1).max(24),
});

/** Normalizes a raw model payload into a safe EstimateResult. Throws on invalid shape. */
export function parseEstimate(raw: unknown): EstimateResult {
  if (z.object({ items: z.array(z.unknown()).length(0) }).safeParse(raw).success) throw new ApiError(422, "NOTHING_RECOGNIZED");
  const parsed = estimateResponseSchema.parse(raw);
  return {
    items: parsed.items.map((item) => ({
      name: item.name.trim(),
      estimatedWeightGrams: Math.round(item.estimatedWeightGrams),
      confidence: item.confidence,
    })),
  };
}

export const MEAL_ESTIMATION_PROMPT = `Ты — помощник по питанию. На фото еда.
Разбей блюдо на ОТДЕЛЬНЫЕ ингредиенты/компоненты (например: "рис отварной", "куриная грудка", "соус").
Для каждого компонента оцени съеденный вес в граммах и уверенность (high/medium/low).
Не указывай калории и БЖУ — их рассчитает система по базе продуктов, твоя задача только распознать состав и вес.
Если на фото напиток — разбей на составляющие (например, "водка", "сок").
Верни результат через инструмент record_meal.`;

/**
 * JSON Schema for the `record_meal` tool, shared by every provider adapter.
 * Deliberately has no calorie/macro fields: the model recognizes ingredients
 * and estimates weights only, authoritative nutrition comes from the database.
 */
export const MEAL_TOOL_NAME = "record_meal";

export const MEAL_TOOL_DESCRIPTION =
  "Record estimated meal components (name + weight in grams + confidence). Never return calories or macros.";

export const MEAL_TOOL_PARAMETERS = {
  type: "object",
  properties: {
    items: {
      type: "array", maxItems: 24,
      description: "Separate ingredients/components of the meal or drink.",
      items: {
        type: "object",
        properties: {
          name: { type: "string", maxLength: 200, description: "Ingredient name, e.g. 'рис отварной'" },
          estimatedWeightGrams: { type: "number", minimum: 1, maximum: 10000, description: "Estimated eaten weight in grams" },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
        required: ["name", "estimatedWeightGrams", "confidence"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
} as const;

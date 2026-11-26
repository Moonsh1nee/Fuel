BEGIN;
-- Rebuild only incomplete derived nutrients. Ingredient records, food logs and AI snapshots retain their original values.
WITH coverage AS (
  SELECT "customFoodId" AS id,
    bool_and("caloriesPer100g" IS NOT NULL) AS calories_known,
    bool_and("proteinPer100g" IS NOT NULL) AS protein_known,
    bool_and("carbsPer100g" IS NOT NULL) AS carbs_known,
    bool_and("fatPer100g" IS NOT NULL) AS fat_known
  FROM "CustomFoodComponent"
  GROUP BY "customFoodId"
)
UPDATE "CustomFood" parent SET
  "caloriesPer100g" = CASE WHEN coverage.calories_known THEN parent."caloriesPer100g" END,
  "proteinPer100g" = CASE WHEN coverage.protein_known THEN parent."proteinPer100g" END,
  "carbsPer100g" = CASE WHEN coverage.carbs_known THEN parent."carbsPer100g" END,
  "fatPer100g" = CASE WHEN coverage.fat_known THEN parent."fatPer100g" END
FROM coverage
WHERE parent.id = coverage.id AND NOT (calories_known AND protein_known AND carbs_known AND fat_known);

WITH coverage AS (
  SELECT "recipeId" AS id,
    bool_and("caloriesPer100g" IS NOT NULL) AS calories_known,
    bool_and("proteinPer100g" IS NOT NULL) AS protein_known,
    bool_and("carbsPer100g" IS NOT NULL) AS carbs_known,
    bool_and("fatPer100g" IS NOT NULL) AS fat_known
  FROM "RecipeIngredient"
  GROUP BY "recipeId"
)
UPDATE "Recipe" parent SET
  "caloriesPerServing" = CASE WHEN coverage.calories_known THEN parent."caloriesPerServing" END,
  "proteinPerServing" = CASE WHEN coverage.protein_known THEN parent."proteinPerServing" END,
  "carbsPerServing" = CASE WHEN coverage.carbs_known THEN parent."carbsPerServing" END,
  "fatPerServing" = CASE WHEN coverage.fat_known THEN parent."fatPerServing" END
FROM coverage
WHERE parent.id = coverage.id AND NOT (calories_known AND protein_known AND carbs_known AND fat_known);
COMMIT;

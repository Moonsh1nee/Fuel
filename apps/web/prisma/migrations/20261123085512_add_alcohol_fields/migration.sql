-- AlterTable
ALTER TABLE "CustomFood" ADD COLUMN     "alcoholPer100g" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "CustomFoodComponent" ADD COLUMN     "alcoholPer100g" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "FoodLog" ADD COLUMN     "alcoholGrams" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Recipe" ADD COLUMN     "alcoholPerServing" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "RecipeIngredient" ADD COLUMN     "alcoholPer100g" DOUBLE PRECISION;

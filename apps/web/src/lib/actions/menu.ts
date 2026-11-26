"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser as requireUserId } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { buildMonthMenu, type MealType as GenMealType, type RecipeCandidate } from "@fuel/shared";
import { calendarRange } from "@/lib/calendar";
import { mulberry32 } from "@fuel/shared";
import { computeShoppingList, type ShoppingListIngredientInput } from "@fuel/shared";


const DEFAULT_MEAL_SLOTS: GenMealType[] = ["BREAKFAST", "LUNCH", "DINNER"];
const DEFAULT_COOLDOWN_DAYS = 3;

function monthRange(year: number, month: number) {
  z.number().int().min(1).max(12).parse(month);
  z.number().int().min(1900).max(2200).parse(year);
  const start = new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10); // first day of next month, exclusive upper bound
  return { start, end };
}

export async function listMenuEntries(year: number, month: number) {
  const userId = await requireUserId();
  const { start, end } = monthRange(year, month);
  return prisma.menuEntry.findMany({
    where: { userId, ...calendarRange(start, end) },
    include: { recipe: true },
    orderBy: { date: "asc" },
  });
}

const generateOptionsSchema = z.object({
  planId: z.string().optional(),
  mealSlots: z.array(z.enum(["BREAKFAST", "LUNCH", "DINNER", "SNACK"])).min(1).max(4).refine(slots => new Set(slots).size === slots.length).optional(),
});

export interface GenerateMonthMenuResult {
  entriesCreated: number;
  warnings: { mealType: GenMealType; reason: string; poolSize: number }[];
}

export async function generateMonthMenu(
  year: number,
  month: number,
  options?: unknown,
): Promise<GenerateMonthMenuResult> {
  const userId = await requireUserId();
  const { planId, mealSlots } = generateOptionsSchema.parse(options ?? {});
  const slots = mealSlots ?? DEFAULT_MEAL_SLOTS;

  let targets: { calories: number | null; protein: number | null; carbs: number | null; fat: number | null } | null =
    null;
  if (planId) {
    const plan = await prisma.nutritionPlan.findFirst({ where: { id: planId, userId } });
    if (!plan) throw new Error("Plan not found");
    targets = {
      calories: plan.targetCalories,
      protein: plan.targetProtein,
      carbs: plan.targetCarbs,
      fat: plan.targetFat,
    };
  }

  const recipes = await prisma.recipe.findMany({ where: { userId, mealType: { in: slots } } });

  const recipesBySlot: Partial<Record<GenMealType, RecipeCandidate[]>> = {};
  for (const slot of slots) {
    recipesBySlot[slot] = recipes
      .filter((r) => r.mealType === slot)
      .map((r) => ({
        id: r.id,
        caloriesPerServing: r.caloriesPerServing,
        proteinPerServing: r.proteinPerServing,
        carbsPerServing: r.carbsPerServing,
        fatPerServing: r.fatPerServing,
      }));
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const result = buildMonthMenu({
    daysInMonth,
    mealSlots: slots,
    recipesBySlot,
    targets,
    cooldownDays: DEFAULT_COOLDOWN_DAYS,
    rng: mulberry32(Date.now()),
  });

  const { start, end } = monthRange(year, month);
  const monthKey = monthKeyOf(year, month);

  await prisma.$transaction(async (tx) => {
    await tx.menuEntry.deleteMany({ where: { userId, ...calendarRange(start, end) } });
    // A regenerated menu is a fresh plan - stale "already bought" checks
    // from the replaced menu (e.g. for a recurring ingredient like milk)
    // must not silently carry over and look pre-checked in the new list.
    await tx.shoppingListCheck.deleteMany({ where: { userId, monthKey } });
    if (result.entries.length > 0) {
      await tx.menuEntry.createMany({
        data: result.entries.map((e) => ({
          userId,
          date: new Date(Date.UTC(year, month - 1, 1 + e.dayIndex)),
          dayKey: new Date(Date.UTC(year, month - 1, 1 + e.dayIndex)).toISOString().slice(0, 10),
          mealType: e.mealType,
          recipeId: e.recipeId,
          servings: e.servings,
        })),
      });
    }
  });

  revalidatePath("/menu");
  return { entriesCreated: result.entries.length, warnings: result.warnings };
}

export async function clearMonthMenu(year: number, month: number) {
  const userId = await requireUserId();
  const { start, end } = monthRange(year, month);
  const monthKey = monthKeyOf(year, month);
  await prisma.$transaction([
    prisma.menuEntry.deleteMany({ where: { userId, ...calendarRange(start, end) } }),
    prisma.shoppingListCheck.deleteMany({ where: { userId, monthKey } }),
  ]);
  revalidatePath("/menu");
}

export async function deleteMenuEntry(id: string) {
  const userId = await requireUserId();
  await prisma.menuEntry.deleteMany({ where: { id, userId } });
  revalidatePath("/menu");
}

function monthKeyOf(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function normalizeItemKey(name: string): string {
  return name.trim().toLowerCase();
}

export interface ShoppingListItemWithChecked {
  itemKey: string;
  name: string;
  totalGrams: number;
  checked: boolean;
}

export async function getShoppingList(year: number, month: number): Promise<ShoppingListItemWithChecked[]> {
  const userId = await requireUserId();
  const { start, end } = monthRange(year, month);

  const entries = await prisma.menuEntry.findMany({
    where: { userId, ...calendarRange(start, end) },
    include: { recipe: { include: { ingredients: true } } },
  });

  const ingredientInputs: ShoppingListIngredientInput[] = [];
  for (const entry of entries) {
    // recipe.servings is the whole recipe's yield, entry.servings is how
    // many of those servings this specific meal calls for.
    const scaleFactor = entry.servings / entry.recipe.servings;
    for (const ingredient of entry.recipe.ingredients) {
      ingredientInputs.push({ name: ingredient.name, grams: ingredient.grams * scaleFactor });
    }
  }

  const items = computeShoppingList(ingredientInputs);

  const monthKey = monthKeyOf(year, month);
  const checks = await prisma.shoppingListCheck.findMany({ where: { userId, monthKey } });
  const checkedKeys = new Set(checks.filter((c) => c.checked).map((c) => c.itemKey));

  return items.map((item) => {
    const itemKey = normalizeItemKey(item.name);
    return { ...item, itemKey, checked: checkedKeys.has(itemKey) };
  });
}

const toggleSchema = z.object({ itemKey: z.string().min(1).max(200), checked: z.boolean() });

export async function toggleShoppingListItem(year: number, month: number, input: unknown) {
  const userId = await requireUserId();
  const { itemKey, checked } = toggleSchema.parse(input);
  const monthKey = monthKeyOf(year, month);

  await prisma.shoppingListCheck.upsert({
    where: { userId_monthKey_itemKey: { userId, monthKey, itemKey } },
    update: { checked },
    create: { userId, monthKey, itemKey, checked },
  });

  revalidatePath("/menu");
}

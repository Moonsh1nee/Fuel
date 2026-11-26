import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  $queryRaw: vi.fn(), $transaction: vi.fn(),
  nutritionPlan: { findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  recipe: { findMany: vi.fn() }, menuEntry: { deleteMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth-helpers", () => ({ requireUser: async () => "owner" }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { setActiveNutritionPlan } from "./nutrition";
import { generateMonthMenu } from "./menu";

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(work => typeof work === "function" ? work(db) : Promise.all(work));
  db.nutritionPlan.findFirst.mockResolvedValue(null);
});

it("keeps the active plan when the selected plan no longer exists for the owner", async () => {
  await expect(setActiveNutritionPlan("stale")).rejects.toThrow("Plan not found");
  expect(db.nutritionPlan.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "stale", userId: "owner" } }));
  expect(db.nutritionPlan.updateMany).not.toHaveBeenCalled();
});

it("preserves the existing menu when its selected plan is unavailable", async () => {
  await expect(generateMonthMenu(2026, 11, { planId: "stale" })).rejects.toThrow("Plan not found");
  expect(db.recipe.findMany).not.toHaveBeenCalled();
  expect(db.menuEntry.deleteMany).not.toHaveBeenCalled();
});

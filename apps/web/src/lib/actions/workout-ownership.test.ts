import { it, expect, vi } from "vitest";
const { db } = vi.hoisted(() => {
  const db = {
    workoutPlan: { findFirst: vi.fn().mockResolvedValue(null) },
    workoutLog: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: "owned" }) },
    exerciseTemplate: { findFirst: vi.fn().mockResolvedValue(null) },
    personalRecord: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn(),
  };
  db.$transaction.mockImplementation(fn => fn(db));
  return { db };
});
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth-helpers", () => ({ requireUser: async () => "owner" }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { createWorkoutLog, createPersonalRecord } from "./workouts";

it("requires an owned plan before logging a workout", async () => {
  await expect(createWorkoutLog({ date: "2026-11-25", planId: "not-mine" })).rejects.toThrow("NOT_FOUND");
  expect(db.workoutLog.create).not.toHaveBeenCalled();
});
it("requires an accessible exercise and owned workout for a record", async () => {
  const base = { exerciseName: "Press", recordType: "max_reps", value: 10, unit: "reps", achievedAt: "2026-11-25" };
  await expect(createPersonalRecord({ ...base, exerciseTemplateId: "not-mine" })).rejects.toThrow("NOT_FOUND");
  await expect(createPersonalRecord({ ...base, workoutLogId: "not-mine" })).rejects.toThrow("NOT_FOUND");
  expect(db.personalRecord.create).not.toHaveBeenCalled();
});

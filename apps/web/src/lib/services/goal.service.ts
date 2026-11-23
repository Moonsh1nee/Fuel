import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { computeDailyTargets, type DailyTargets } from "@fuel/shared";

export const profileSchema = z.object({
  sex: z.enum(["MALE", "FEMALE"]),
  birthDate: z.coerce.date(),
  heightCm: z.number().min(50).max(260),
  activityLevel: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "VERY_ACTIVE", "EXTRA"]),
  goalType: z.enum(["LOSE", "MAINTAIN", "GAIN"]),
  goalRateKgPerWeek: z.number().min(0).max(2),
});

export const weightLogSchema = z.object({
  date: z.coerce.date(),
  weightKg: z.number().min(20).max(500),
});

function ageFromBirthDate(birthDate: Date): number {
  const now = new Date();
  let age = now.getFullYear() - birthDate.getFullYear();
  const monthDelta = now.getMonth() - birthDate.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < birthDate.getDate())) {
    age -= 1;
  }
  return Math.max(age, 0);
}

export async function getProfile(userId: string) {
  return prisma.userProfile.findUnique({ where: { userId } });
}

export async function upsertProfile(userId: string, input: unknown) {
  const data = profileSchema.parse(input);
  return prisma.userProfile.upsert({
    where: { userId },
    create: { ...data, userId },
    update: data,
  });
}

/**
 * Computes the daily calorie corridor from the stored profile + the latest
 * weight entry. Returns null until both exist (the UI then prompts for them).
 */
export async function getDailyTargets(userId: string): Promise<DailyTargets | null> {
  const [profile, latestWeight] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.weightLog.findFirst({ where: { userId }, orderBy: { date: "desc" } }),
  ]);
  if (!profile || !latestWeight) return null;

  return computeDailyTargets({
    sex: profile.sex,
    ageYears: ageFromBirthDate(profile.birthDate),
    heightCm: profile.heightCm,
    weightKg: latestWeight.weightKg,
    activityLevel: profile.activityLevel,
    goalType: profile.goalType,
    goalRateKgPerWeek: profile.goalRateKgPerWeek,
  });
}

export async function listWeightLogs(userId: string, limit = 180) {
  return prisma.weightLog.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: limit,
  });
}

export async function addWeightLog(userId: string, input: unknown) {
  const data = weightLogSchema.parse(input);
  return prisma.weightLog.create({ data: { ...data, userId } });
}

export async function deleteWeightLog(userId: string, id: string) {
  await prisma.weightLog.deleteMany({ where: { id, userId } });
}

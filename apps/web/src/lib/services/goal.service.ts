import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { daySchema } from "@/lib/calendar";
import { calendarDayDate, localCalendarDay, computeDailyTargets, type DailyTargets } from "@fuel/shared";

// Calendar-only clients do not send a timezone. UTC+14 is the first zone to reach a new day.
const pastDay = daySchema.refine(day => {
  const latestCivilDay = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return day <= latestCivilDay;
}, "Date must not be in the future").transform(calendarDayDate);
export const profileSchema = z.object({
  sex: z.enum(["MALE", "FEMALE"]),
  birthDate: pastDay,
  heightCm: z.number().min(50).max(260),
  activityLevel: z.enum(["SEDENTARY", "LIGHT", "MODERATE", "VERY_ACTIVE", "EXTRA"]),
  goalType: z.enum(["LOSE", "MAINTAIN", "GAIN"]),
  goalRateKgPerWeek: z.number().min(0).max(2),
});

export const weightLogSchema = z.object({
  date: pastDay,
  weightKg: z.number().min(20).max(500),
});

function ageFromBirthDate(birthDate: Date, now: Date): number {
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDelta = now.getUTCMonth() - birthDate.getUTCMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getUTCDate() < birthDate.getUTCDate())) {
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
export async function getDailyTargets(userId: string, asOf = localCalendarDay()): Promise<DailyTargets | null> {
  const targetDay = calendarDayDate(asOf);
  const cutoff = new Date(targetDay.getTime() + 86400000);
  const [profile, latestWeight] = await Promise.all([
    prisma.userProfile.findUnique({ where: { userId } }),
    prisma.weightLog.findFirst({ where: { userId, date: { lt: cutoff } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
  ]);
  if (!profile || !latestWeight || profile.birthDate > targetDay) return null;

  return computeDailyTargets({
    sex: profile.sex,
    ageYears: ageFromBirthDate(profile.birthDate, targetDay),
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

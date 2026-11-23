import { requireUser } from "@/lib/auth-helpers";
import { getDailyTargets, getProfile, listWeightLogs } from "@/lib/services/goal.service";

/**
 * Serializable snapshot of the goals UI data. Shared by the server components
 * (initial render) and the refresh server action, so dates are flattened to
 * "YYYY-MM-DD" in one place.
 */
export async function loadGoalsData() {
  const userId = await requireUser();
  const [profile, targets, weightLogs] = await Promise.all([
    getProfile(userId),
    getDailyTargets(userId),
    listWeightLogs(userId),
  ]);

  return {
    profile: profile
      ? {
          sex: profile.sex,
          birthDate: profile.birthDate.toISOString().slice(0, 10),
          heightCm: profile.heightCm,
          activityLevel: profile.activityLevel,
          goalType: profile.goalType,
          goalRateKgPerWeek: profile.goalRateKgPerWeek,
        }
      : null,
    targets,
    weightLogs: weightLogs.map((entry) => ({
      id: entry.id,
      date: entry.date.toISOString().slice(0, 10),
      weightKg: entry.weightKg,
    })),
  };
}

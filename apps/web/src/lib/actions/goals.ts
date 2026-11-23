"use server";

import { revalidatePath } from "next/cache";
import { requireUser as requireUserId } from "@/lib/auth-helpers";
import { addWeightLog, deleteWeightLog, upsertProfile } from "@/lib/services/goal.service";
import { loadGoalsData } from "@/lib/services/goal-view";

export async function getGoalsData() {
  return loadGoalsData();
}

export async function saveProfile(input: unknown) {
  const userId = await requireUserId();
  const profile = await upsertProfile(userId, input);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return profile;
}

export async function saveWeight(input: unknown) {
  const userId = await requireUserId();
  const log = await addWeightLog(userId, input);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return log;
}

export async function removeWeight(id: string) {
  const userId = await requireUserId();
  await deleteWeightLog(userId, id);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
}

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api/api-error";

function configuredLimit(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 0 || value > 1_000_000) throw new ApiError(503, "INVALID_AI_LIMIT");
  return value;
}

/** All workers share PostgreSQL reservations. Timeouts bound each request to 52 seconds. */
export async function withProviderBudget<T>(userId: string, calls: number, work: () => Promise<T>, signal?: AbortSignal) {
  if (!Number.isInteger(calls) || calls < 1 || calls > 3) throw new ApiError(400, "INVALID_FRAME_COUNT");
  const id = randomUUID();
  const concurrent = configuredLimit("AI_MAX_CONCURRENT", 2);
  const userBudget = configuredLimit("AI_USER_DAILY_CALLS", 24);
  const globalBudget = configuredLimit("AI_GLOBAL_DAILY_CALLS", 96);
  await prisma.$transaction(async tx => {
    // Serialize the brief reservation transaction only. Never hold a DB lock while calling a provider.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(301946502)`;
    signal?.throwIfAborted();
    const [{ current }] = await tx.$queryRaw<{ current: Date }[]>`SELECT clock_timestamp() AS current`;
    const day = current.toISOString().slice(0, 10);
    await tx.aiProviderLease.deleteMany({ where: { expiresAt: { lte: current } } });
    if (await tx.aiProviderLease.count() >= concurrent) throw new ApiError(429, "AI_BUSY");
    for (const [scope, limit] of [["global", globalBudget], ["user:" + userId, userBudget]] as const) {
      const counter = await tx.aiDailyUsage.upsert({
        where: { day_scope: { day, scope } }, create: { day, scope, calls }, update: { calls: { increment: calls } },
      });
      if (counter.calls > limit) throw new ApiError(429, "AI_BUDGET_EXCEEDED");
    }
    signal?.throwIfAborted();
    await tx.aiProviderLease.create({ data: { id, expiresAt: new Date(current.getTime() + 65_000) } });
  });
  try {
    return await work();
  } finally {
    await prisma.aiProviderLease.deleteMany({ where: { id } });
  }
}

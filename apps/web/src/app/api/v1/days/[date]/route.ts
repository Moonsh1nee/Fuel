import { requireApiUser } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";
import { getDaySummary } from "@/lib/services/food-log.service";

function parseDateParam(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new ApiError(400, "INVALID_DATE");
  // Local midnight, matching the FoodLog.date convention used across Fuel.
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** GET /api/v1/days/:date - logs + macro summary + targets + corridor progress. */
export async function GET(request: Request, { params }: { params: Promise<{ date: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const { date } = await params;
    return getDaySummary(userId, parseDateParam(date));
  });
}

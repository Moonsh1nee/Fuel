import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { localCalendarDay } from "@fuel/shared";
import { createFoodLog, listFoodLogs, recentFoodLogs } from "@/lib/services/food-log.service";


/** GET /api/v1/food-logs?date=YYYY-MM-DD - the day's logs (local midnight convention). */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const query = new URL(request.url).searchParams;
    if (query.get("recent") === "1") return recentFoodLogs(userId);
    return listFoodLogs(userId, query.get("date") ?? localCalendarDay());
  });
}

/** POST /api/v1/food-logs - append one diary entry. */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const body = await request.json().catch(() => null);
    return createFoodLog(userId, body);
  });
}

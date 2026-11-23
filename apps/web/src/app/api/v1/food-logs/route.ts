import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { createFoodLog, listFoodLogs } from "@/lib/services/food-log.service";

function parseDateOrToday(value: string | null): Date {
  if (!value) return new Date();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** GET /api/v1/food-logs?date=YYYY-MM-DD - the day's logs (local midnight convention). */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const date = new URL(request.url).searchParams.get("date");
    return listFoodLogs(userId, parseDateOrToday(date));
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

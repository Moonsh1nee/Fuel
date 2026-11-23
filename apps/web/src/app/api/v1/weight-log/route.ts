import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { addWeightLog, listWeightLogs } from "@/lib/services/goal.service";

/** GET /api/v1/weight-log - newest first. */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    return listWeightLogs(userId);
  });
}

/** POST /api/v1/weight-log - append a weight entry. */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const body = await request.json().catch(() => null);
    return addWeightLog(userId, body);
  });
}

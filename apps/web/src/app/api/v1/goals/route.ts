import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { getDailyTargets, upsertProfile } from "@/lib/services/goal.service";

/** GET /api/v1/goals - computed daily calorie corridor (null if incomplete). */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    return { targets: await getDailyTargets(userId) };
  });
}

/** PUT /api/v1/goals - upsert the profile and return freshly computed targets. */
export async function PUT(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const body = await request.json().catch(() => null);
    await upsertProfile(userId, body);
    return { targets: await getDailyTargets(userId) };
  });
}

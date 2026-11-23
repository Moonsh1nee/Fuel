import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { getProfile, upsertProfile } from "@/lib/services/goal.service";

/** GET /api/v1/profile - the caller's body/goal profile (or null). */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    return getProfile(userId);
  });
}

/** PUT /api/v1/profile - create or replace the body/goal profile. */
export async function PUT(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const body = await request.json().catch(() => null);
    return upsertProfile(userId, body);
  });
}

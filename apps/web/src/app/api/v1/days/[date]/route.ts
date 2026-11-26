import { requireApiOrSessionUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { getDaySummary } from "@/lib/services/food-log.service";


/** GET /api/v1/days/:date - logs + macro summary + targets + corridor progress. */
export async function GET(request: Request, { params }: { params: Promise<{ date: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiOrSessionUser(request);
    const { date } = await params;
    return getDaySummary(userId, date);
  });
}

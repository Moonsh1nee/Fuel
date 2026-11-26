import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { repeatFoodLog } from "@/lib/services/food-log.service";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    return repeatFoodLog(userId, (await params).id, await request.json().catch(() => null));
  });
}

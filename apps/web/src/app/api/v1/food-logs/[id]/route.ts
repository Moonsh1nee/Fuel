import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { updateFoodLog, deleteFoodLog } from "@/lib/services/food-log.service";

/** DELETE /api/v1/food-logs/:id - removes one of the caller's own entries. */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const { id } = await params;
    await deleteFoodLog(userId, id);
    return { deleted: true };
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    return updateFoodLog(userId, (await params).id, await request.json().catch(() => null));
  });
}

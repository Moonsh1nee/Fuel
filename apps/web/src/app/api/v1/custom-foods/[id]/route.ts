import { requireApiUser } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";
import { prisma } from "@/lib/prisma";

/** GET /api/v1/custom-foods/:id - one of the caller's own composite foods. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const { id } = await params;

    const food = await prisma.customFood.findFirst({
      where: { id, userId },
      include: { components: true },
    });
    if (!food) throw new ApiError(404, "NOT_FOUND");
    return food;
  });
}

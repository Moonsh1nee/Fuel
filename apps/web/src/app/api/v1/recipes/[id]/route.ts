import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    const { id } = await params;
    const recipe = await prisma.recipe.findFirst({ where: { id, userId }, include: { ingredients: true } });
    if (!recipe) throw new ApiError(404, "NOT_FOUND");
    return recipe;
  });
}

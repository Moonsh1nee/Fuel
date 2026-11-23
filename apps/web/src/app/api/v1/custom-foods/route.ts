import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { prisma } from "@/lib/prisma";

/** GET /api/v1/custom-foods - the caller's composite foods (for the mobile picker). */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    return prisma.customFood.findMany({
      where: { userId },
      include: { components: true },
      orderBy: { createdAt: "desc" },
    });
  });
}

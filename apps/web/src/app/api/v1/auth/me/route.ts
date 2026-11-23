import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";

/**
 * GET /api/v1/auth/me
 * Resolves the bearer token to the owning user. Missing/invalid/expired
 * tokens surface as 401 via handleRoute.
 */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await requireApiUser(request);
    return prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, name: true, email: true, image: true, createdAt: true },
    });
  });
}

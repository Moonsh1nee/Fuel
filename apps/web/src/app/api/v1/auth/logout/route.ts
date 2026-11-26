import { requireBearerToken, revokeApiToken } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const token = await requireBearerToken(request);
    await revokeApiToken(token.userId, token.id);
    return { revoked: true };
  });
}

import { issueApiToken } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";
import { verifyCredentials } from "@/lib/credentials";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await verifyCredentials(await request.json().catch(() => null), request);
    if (!user) throw new ApiError(401, "INVALID_CREDENTIALS");
    const { token } = await issueApiToken(user.id, "api-login", user.sessionVersion);
    return { token, user: { id: user.id, name: user.name, email: user.email } };
  });
}

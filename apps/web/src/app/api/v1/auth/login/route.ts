import { z } from "zod";
import argon2 from "argon2";
import { prisma } from "@/lib/prisma";
import { issueApiToken } from "@/lib/auth-helpers";
import { ApiError, handleRoute } from "@/lib/api/handle-route";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

/**
 * POST /api/v1/auth/login
 * Verifies credentials with argon2 and returns a freshly issued API token.
 * This is the mobile/API entry point, separate from the web cookie session.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const body = await request.json().catch(() => null);
    const { email, password } = loginSchema.parse(body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user?.passwordHash || !(await argon2.verify(user.passwordHash, password))) {
      throw new ApiError(401, "INVALID_CREDENTIALS");
    }

    const { token } = await issueApiToken(user.id, "api-login");

    return {
      token,
      user: { id: user.id, name: user.name, email: user.email },
    };
  });
}

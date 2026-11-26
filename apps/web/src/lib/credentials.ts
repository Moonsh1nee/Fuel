import argon2 from "argon2";
import { z } from "zod";
import { ApiError } from "./api/api-error";
import { prisma } from "./prisma";
import { allowCredentialAttempt, clientAddress, withPasswordSlot } from "./rate-limit";

const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(200),
});

export async function verifyCredentials(input: unknown, request: Request) {
  const { email, password } = credentials.parse(input);
  if (!allowCredentialAttempt(email, clientAddress(request.headers))) throw new ApiError(429, "RATE_LIMITED");
  const user = await prisma.user.findUnique({ where: { email }, select: {
    id: true, email: true, name: true, image: true, passwordHash: true, sessionVersion: true,
  } });
  if (!user?.passwordHash) return null;
  const { passwordHash, ...identity } = user;
  return await withPasswordSlot(() => argon2.verify(passwordHash, password)) ? identity : null;
}

import { createHash, randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Session-based auth for server components, server actions and the web UI.
 * Throws "Unauthorized" when there is no signed-in user.
 */
export async function requireUser(): Promise<string> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user.id;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export interface IssuedApiToken {
  id: string;
  token: string;
}

/**
 * Issues an opaque bearer token for the mobile/API clients. Only the SHA-256
 * hash is persisted; the plaintext token is returned once and never stored.
 */
export async function issueApiToken(
  userId: string,
  name: string,
  ttlDays = 365,
): Promise<IssuedApiToken> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
  const record = await prisma.apiToken.create({
    data: { userId, name, tokenHash: hashToken(token), expiresAt },
    select: { id: true },
  });
  return { id: record.id, token };
}

export async function revokeApiToken(userId: string, id: string): Promise<void> {
  await prisma.apiToken.deleteMany({ where: { id, userId } });
}

/**
 * Token-based auth for REST route handlers. Reads `Authorization: Bearer
 * <token>`, hashes it, and resolves the owning user. Expired tokens are
 * purged on use.
 */
/**
 * Accepts either an `Authorization: Bearer` API token (mobile/API clients) or
 * the Auth.js cookie session (web UI). Used by endpoints the web UI calls via
 * fetch (e.g. AI photo upload) while mobile still authenticates with a token.
 */
export async function requireApiOrSessionUser(request: Request): Promise<string> {
  const header = request.headers.get("authorization");
  if (header && /^bearer\s+/i.test(header)) return requireApiUser(request);
  return requireUser();
}

export async function requireApiUser(request: Request): Promise<string> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) throw new Error("Unauthorized");

  const tokenHash = hashToken(match[1]);
  const apiToken = await prisma.apiToken.findUnique({ where: { tokenHash } });
  if (!apiToken) throw new Error("Unauthorized");

  if (apiToken.expiresAt.getTime() <= Date.now()) {
    await prisma.apiToken.deleteMany({ where: { id: apiToken.id } });
    throw new Error("Unauthorized");
  }

  await prisma.apiToken.update({
    where: { id: apiToken.id },
    data: { lastUsedAt: new Date() },
  });

  return apiToken.userId;
}

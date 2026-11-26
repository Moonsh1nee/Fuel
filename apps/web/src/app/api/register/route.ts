import { NextResponse } from "next/server";
import argon2 from "argon2";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api/api-error";
import { checkRateLimit, clientAddress, withPasswordSlot } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

const registerSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(200),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Некорректные данные", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { name, email, password } = parsed.data;

  const options = { capacity: 3, refillIntervalMs: 20 * 60_000 };
  const allowed = checkRateLimit("register-address:" + clientAddress(request.headers), options).allowed &&
    checkRateLimit("register-email:" + email.toLowerCase(), options).allowed;
  if (!allowed) {
    return NextResponse.json(
      { error: "Слишком много попыток, попробуйте позже" },
      { status: 429 },
    );
  }

  // Hashed unconditionally (not just on the success path) so a duplicate-email
  // response takes roughly the same time as a successful one — closing the
  // cheap timing side-channel that a short-circuiting existence check would open.
  try {
    const passwordHash = await withPasswordSlot(() => argon2.hash(password));
    const user = await prisma.user.create({
      data: { name, email, passwordHash },
      select: { id: true, email: true, name: true },
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      // Same status/shape as any other validation-style failure — doesn't
      // reveal whether the email is already registered.
      return NextResponse.json(
        { error: "Не удалось создать аккаунт. Проверьте данные или попробуйте войти." },
        { status: 400 },
      );
    }
    logger.error({ err }, "Unexpected error while creating a user account");
    throw err;
  }
}

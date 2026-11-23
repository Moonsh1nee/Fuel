import { NextResponse } from "next/server";
import { ZodError } from "zod";

/** Error carrying an explicit HTTP status for the API layer. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Uniform wrapper for /api/v1 route handlers: turns thrown errors into a
 * consistent JSON envelope (never leaks stack traces) and maps the auth
 * helpers' "Unauthorized" to 401.
 */
export async function handleRoute<T>(fn: () => Promise<T>): Promise<NextResponse> {
  try {
    const data = await fn();
    return NextResponse.json({ ok: true, data }, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { ok: false, error: "VALIDATION", issues: error.issues },
        { status: 400 },
      );
    }
    if (error instanceof ApiError) {
      return NextResponse.json({ ok: false, error: error.message }, { status: error.status });
    }
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ ok: false, error: "INTERNAL" }, { status: 500 });
  }
}

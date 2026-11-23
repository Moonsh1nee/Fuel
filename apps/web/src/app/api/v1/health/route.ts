import { NextResponse } from "next/server";

/** GET /api/v1/health - liveness probe for the API surface. */
export async function GET() {
  return NextResponse.json({ ok: true, data: { status: "healthy" } });
}

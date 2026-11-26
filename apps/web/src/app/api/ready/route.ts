import { deadline, withinDeadline } from "@/lib/deadline";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  let ready = false;
  try {
    const [result] = await withinDeadline(deadline(3500), () => prisma.$queryRaw<{ ready: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM "_prisma_migrations"
        WHERE migration_name = '20261126000200_known_library_nutrients'
          AND finished_at IS NOT NULL AND rolled_back_at IS NULL
      ) AS ready
    `);
    ready = result?.ready === true;
  } catch {
    // Missing migration table, unreachable database or a stalled connection.
  }
  return Response.json({ ok: ready }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}

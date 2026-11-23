import { requireApiOrSessionUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { buildSharePayload } from "@/lib/services/share.service";

/** GET /api/v1/recipes/:id/share - deep link + QR for one of the caller's recipes. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiOrSessionUser(request);
    const { id } = await params;
    return buildSharePayload(userId, "recipe", id);
  });
}

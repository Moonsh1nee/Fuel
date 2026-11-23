import { requireApiOrSessionUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { buildSharePayload } from "@/lib/services/share.service";

/**
 * GET /api/v1/foods/:id/share
 * Returns the app deep link plus a QR PNG data URL for one of the caller's own
 * composite foods. Works with a bearer token or the web cookie session.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    const userId = await requireApiOrSessionUser(request);
    const { id } = await params;
    return buildSharePayload(userId, "food", id);
  });
}

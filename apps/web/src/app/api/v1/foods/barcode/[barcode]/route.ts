import { requireApiUser } from "@/lib/auth-helpers";
import { handleRoute } from "@/lib/api/handle-route";
import { lookupOffBarcode } from "@/lib/off-barcode";

/** GET /api/v1/foods/barcode/:barcode - single product lookup by barcode. */
export async function GET(request: Request, { params }: { params: Promise<{ barcode: string }> }) {
  return handleRoute(async () => {
    await requireApiUser(request);
    const { barcode } = await params;
    return lookupOffBarcode(barcode, request.signal);
  });
}

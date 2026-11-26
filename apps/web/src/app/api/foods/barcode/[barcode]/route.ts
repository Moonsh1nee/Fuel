import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { ApiError } from "@/lib/api/api-error";
import { lookupOffBarcode } from "@/lib/off-barcode";

export async function GET(request: Request, { params }: { params: Promise<{ barcode: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { barcode } = await params;
  try {
    const result = await lookupOffBarcode(barcode, request.signal);
    return NextResponse.json({ result });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const message = error.status === 404 ? "Product not found" : "Open Food Facts unavailable";
    return NextResponse.json({ error: message }, { status: error.status });
  }
}

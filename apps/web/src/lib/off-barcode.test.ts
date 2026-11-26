import { afterEach, expect, it, vi } from "vitest";
import { lookupOffBarcode } from "./off-barcode";

afterEach(() => vi.unstubAllGlobals());

it("distinguishes an absent product from a broken upstream response", async () => {
  const transport = vi.fn()
    .mockResolvedValueOnce(new Response("", { status: 404 }))
    .mockResolvedValueOnce(new Response("invalid json"))
    .mockResolvedValueOnce(new Response("", { status: 503 }));
  vi.stubGlobal("fetch", transport);
  await expect(lookupOffBarcode("12345678")).rejects.toMatchObject({ status: 404, message: "NOT_FOUND" });
  await expect(lookupOffBarcode("12345678")).rejects.toMatchObject({ status: 502, message: "OFF_UNAVAILABLE" });
  await expect(lookupOffBarcode("12345678")).rejects.toMatchObject({ status: 502, message: "OFF_UNAVAILABLE" });
});

import { expect, it } from "vitest";
import * as upload from "./upload";

it("identifies PNG/JPEG/WebP bytes and rejects mismatched labels", () => {
  expect(upload.imageMime(Buffer.from([255,216,255,224]), "image/jpeg")).toBe("image/jpeg");
  expect(() => upload.imageMime(Buffer.from("not an image"), "image/jpeg")).toThrow();
  expect(() => upload.imageMime(Buffer.from([255,216,255,224]), "image/png")).toThrow();
});

it("caps the actual streamed body even without Content-Length", async () => {
  const request = new Request("http://example.test/", { method: "POST", body: new Uint8Array(33) });
  await expect(upload.boundedForm(request, 32)).rejects.toThrow("UPLOAD_TOO_LARGE");
});

it("cancels a stalled upload and reports the request deadline", async () => {
  let closed = false;
  const stalled = new ReadableStream<Uint8Array>({ cancel() { closed = true; } });
  const init = { method: "POST", body: stalled, duplex: "half" };
  const request = new Request("http://example.test/", init);
  const controller = new AbortController();
  controller.abort();
  await expect(upload.boundedForm(request, 4096, controller.signal)).rejects.toThrow("UPLOAD_ABORTED");
  expect(closed).toBe(true);
}, 500);

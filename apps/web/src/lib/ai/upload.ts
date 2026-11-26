import { ApiError } from "@/lib/api/api-error";

export function imageMime(bytes: Buffer, declared: string) {
  let actual: string | undefined;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) actual = "image/jpeg";
  else if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) actual = "image/png";
  else if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") actual = "image/webp";
  else if (["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6))) actual = "image/gif";
  if (!actual || (declared && declared !== "application/octet-stream" && declared !== actual)) {
    throw new ApiError(415, "UNSUPPORTED_IMAGE");
  }
  return actual;
}

export async function boundedForm(request: Request, limit = 16 * 1024 * 1024, signal = request.signal) {
  if (Number(request.headers.get("content-length")) > limit) throw new ApiError(413, "UPLOAD_TOO_LARGE");
  if (!request.body) throw new ApiError(400, "IMAGE_REQUIRED");
  const reader = request.body.getReader();
  const abort = () => { void reader.cancel().catch(() => {}); };
  if (signal.aborted) abort();
  else signal.addEventListener("abort", abort, { once: true });
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (signal.aborted) throw new ApiError(408, "UPLOAD_ABORTED");
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new ApiError(413, "UPLOAD_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    signal.removeEventListener("abort", abort);
    reader.releaseLock();
  }
  try {
    return await new Response(new Uint8Array(Buffer.concat(chunks, length)), { headers: request.headers }).formData();
  } catch {
    throw new ApiError(400, "INVALID_MULTIPART");
  }
}

import { expect, it, vi } from "vitest";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: query } }));
import { GET } from "@/app/api/ready/route";

it("requires a successful migration and returns an uncached service status", async () => {
  query.mockResolvedValueOnce([{ ready: false }]).mockResolvedValueOnce([{ ready: true }]).mockRejectedValueOnce(new Error());
  expect((await GET()).status).toBe(503);
  const ready = await GET();
  expect(ready.status).toBe(200);
  expect(ready.headers.get("cache-control")).toBe("no-store");
  expect((await GET()).status).toBe(503);
});

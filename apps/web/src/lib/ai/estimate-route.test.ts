import { afterEach, expect, it, vi } from "vitest";

const { authenticate } = vi.hoisted(() => ({ authenticate: vi.fn() }));
vi.mock("@/lib/auth-helpers", () => ({ requireApiOrSessionUser: authenticate }));
vi.mock("@/lib/services/ai.service", () => ({ estimateMealFromFrames: vi.fn() }));
import { POST } from "@/app/api/v1/ai/estimate/route";

afterEach(() => vi.restoreAllMocks());

it("bounds the HTTP response even when authentication is still waiting for the database", async () => {
  const controller = new AbortController();
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
  let finish!: (id: string) => void;
  authenticate.mockImplementation(() => new Promise<string>(resolve => { finish = resolve; }));
  const result = POST(new Request("http://localhost/api/v1/ai/estimate", { method: "POST" }));
  controller.abort();
  try {
    const response = await result;
    expect(response.status).toBe(504);
    expect((await response.json()).error).toBe("AI_DEADLINE");
  } finally {
    finish("owner");
  }
}, 500);

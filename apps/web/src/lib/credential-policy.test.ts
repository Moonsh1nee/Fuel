import { expect, it, vi } from "vitest";
import * as policy from "./rate-limit";

it("keys account attempts across addresses and only trusts an opted-in proxy", () => {
  const headers = new Headers({ "x-real-ip": "192.0.2.1" });
  expect(policy.clientAddress(headers, false)).toBe("local");
  expect(policy.clientAddress(headers, true)).toBe("192.0.2.1");
  expect(policy.clientAddress(new Headers({ "x-real-ip": "not-an-address" }), true)).toBe("local");
  for (let n = 0; n < 5; n++) {
    expect(policy.allowCredentialAttempt("policy@example.test", "network-" + n)).toBe(true);
  }
  expect(policy.allowCredentialAttempt("POLICY@example.test", "another-network")).toBe(false);
});

it("bounds concurrent password hashing and frees capacity after failure", async () => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const locks = Array.from({ length: 4 }, () => policy.withPasswordSlot(() => pending));
  const blocked = vi.fn();
  try {
    await expect(policy.withPasswordSlot(blocked)).rejects.toThrow("RATE_LIMITED");
    expect(blocked).not.toHaveBeenCalled();
  } finally {
    release();
    await Promise.all(locks);
  }
  await expect(policy.withPasswordSlot(async () => "ok")).resolves.toBe("ok");
});

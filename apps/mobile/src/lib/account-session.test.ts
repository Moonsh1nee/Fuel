import { describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { discardPrivateData, restoreIdentity, revokeIdentity } from "./account-session";

const unauthorized = () => Object.assign(new AxiosError(), { response: { status: 401 } });
const valid = { id: "a" };

describe("native bearer session transitions", () => {
  it("keeps a valid stored login on an unavailable server and clears it on definitive 401", async () => {
    const erase = vi.fn(async () => {});
    const read = async () => "stored";
    const failure = new Error("offline");
    await expect(restoreIdentity(read, async () => { throw failure; }, erase)).rejects.toBe(failure);
    expect(erase).not.toHaveBeenCalled();
    expect(await restoreIdentity(read, async () => { throw unauthorized(); }, erase)).toEqual({ kind: "expired" });
    expect(erase).toHaveBeenCalledOnce();
    expect(await restoreIdentity(read, async () => valid, erase)).toEqual({ kind:"valid", token:"stored", user:valid });
  });
  it("retires the network client and clears a pending old-account query on switch", async () => {
    const cache = new QueryClient(), controller = new AbortController();
    cache.setQueryData(["account", "a", "goals"], { private: true });
    let aborted = false;
    const request = cache.fetchQuery({ queryKey:["account","a","day"], queryFn: ({ signal }) =>
      new Promise((_, reject) => signal.addEventListener("abort", () => { aborted = true; reject(new Error()); })) });
    discardPrivateData(cache, controller);
    await expect(request).rejects.toBeDefined();
    expect(aborted).toBe(true);
    expect(controller.signal.aborted).toBe(true);
    expect(cache.getQueryCache().getAll()).toHaveLength(0);
  });
  it("finishes logout on success or an already-revoked token and exposes a retryable network failure", async () => {
    await expect(revokeIdentity(async () => {})).resolves.toBeUndefined();
    await expect(revokeIdentity(async () => { throw unauthorized(); })).resolves.toBeUndefined();
    await expect(revokeIdentity(async () => { throw new Error("offline"); })).rejects.toThrow("offline");
  });
});

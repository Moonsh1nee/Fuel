import { isAxiosError } from "axios";
import type { QueryClient } from "@tanstack/react-query";

export function unauthorized(error: unknown) {
  return isAxiosError(error) && error.response?.status === 401;
}

type Identity<User> = { kind: "empty" | "expired" } | { kind: "valid"; token: string; user: User };

export async function restoreIdentity<User>(
  read: () => Promise<string | null>,
  me: (token: string) => Promise<User>,
  erase: () => Promise<void>,
): Promise<Identity<User>> {
  const token = await read();
  if (!token) return { kind: "empty" };
  try { return { kind: "valid", token, user: await me(token) }; }
  catch (error) {
    if (!unauthorized(error)) throw error;
    await erase();
    return { kind: "expired" };
  }
}

export function discardPrivateData(cache: QueryClient, controller?: AbortController) {
  controller?.abort();
  void cache.cancelQueries();
  cache.clear();
}

export async function revokeIdentity(revoke: () => Promise<unknown>) {
  try { await revoke(); }
  catch (error) { if (!unauthorized(error)) throw error; }
}

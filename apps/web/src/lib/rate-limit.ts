import { isIP } from "node:net";
import { ApiError } from "./api/api-error";

/**
 * In-memory token-bucket rate limiter. Resets on process restart and does not
 * share state across instances — an acceptable tradeoff for a single-process,
 * self-hosted app; replace with a durable store (e.g. Redis) if this ever
 * runs multi-instance or publicly at scale.
 */

interface Bucket {
  retentionMs: number;
  tokens: number;
  lastRefill: number;
}

const globalLimits = globalThis as typeof globalThis & {
  fuelCredentialLimits?: { buckets: Map<string, Bucket>; busy: number };
};
const limits = globalLimits.fuelCredentialLimits ??= { buckets: new Map(), busy: 0 };
const { buckets } = limits;


export interface RateLimitOptions {
  capacity?: number;
  refillIntervalMs?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs: number;
}

function pruneStale(now: number) {
  for (const [key, bucket] of buckets) {
    if (now - bucket.lastRefill >= bucket.retentionMs) buckets.delete(key);
  }
}

export function checkRateLimit(
  key: string,
  { capacity = 5, refillIntervalMs = 12_000 }: RateLimitOptions = {},
): RateLimitResult {
  const now = Date.now();
  pruneStale(now);

  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { tokens: capacity, lastRefill: now, retentionMs: capacity * refillIntervalMs };
    buckets.set(key, bucket);
  } else {
    const elapsed = now - bucket.lastRefill;
    const refillCount = Math.floor(elapsed / refillIntervalMs);
    if (refillCount > 0) {
      bucket.tokens = Math.min(capacity, bucket.tokens + refillCount);
      bucket.lastRefill += refillCount * refillIntervalMs;
    }
  }

  if (bucket.tokens <= 0) {
    const msSinceRefill = now - bucket.lastRefill;
    return { allowed: false, retryAfterMs: Math.max(0, refillIntervalMs - msSinceRefill) };
  }

  bucket.tokens -= 1;
  return { allowed: true, retryAfterMs: 0 };
}

export function clientAddress(headers: Headers, trustProxy = process.env.TRUST_PROXY_IP === "true") {
  const ip = trustProxy && headers.get("x-real-ip");
  return ip && isIP(ip) ? ip : "local";
}

export function allowCredentialAttempt(email: string, address: string): boolean {
  return checkRateLimit("login-address:" + address, { capacity: 25, refillIntervalMs: 12_000 }).allowed &&
    checkRateLimit("login-account:" + email.trim().toLowerCase()).allowed;
}

export async function withPasswordSlot<T>(work: () => Promise<T>): Promise<T> {
  if (limits.busy >= 4) throw new ApiError(429, "RATE_LIMITED");
  limits.busy++;
  try { return await work(); } finally { limits.busy--; }
}

export interface RateLimitOptions {
  limit?: number;
  windowMs?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const DEFAULT_LIMIT = 10;
const DEFAULT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_BUCKETS = 5_000;

const buckets = new Map<string, BucketEntry>();

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export function isHoneypotTripped(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function checkRateLimit(
  key: string,
  options: RateLimitOptions = {},
  now: number = Date.now(),
): RateLimitResult {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;

  if (buckets.size > MAX_BUCKETS) {
    for (const [entryKey, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(entryKey);
      }
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function resetRateLimitStore(): void {
  buckets.clear();
}

export type AnonymousGuardResult =
  | { ok: true; clientIp: string; remaining: number }
  | { ok: false; status: 400 | 429; error: string };

export function enforceAnonymousGuard(
  headers: Headers,
  bucketName: string,
  honeypotValue: unknown,
  options: RateLimitOptions = {},
): AnonymousGuardResult {
  if (isHoneypotTripped(honeypotValue)) {
    return {
      ok: false,
      status: 400,
      error: "Nieprawidłowe zgłoszenie formularza.",
    };
  }

  const clientIp = extractClientIp(headers);
  const rate = checkRateLimit(`${bucketName}:${clientIp}`, options);
  if (!rate.allowed) {
    return {
      ok: false,
      status: 429,
      error: "Zbyt wiele zapytań. Spróbuj ponownie za kilka minut.",
    };
  }

  return { ok: true, clientIp, remaining: rate.remaining };
}

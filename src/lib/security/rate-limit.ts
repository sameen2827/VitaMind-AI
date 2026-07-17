export interface RateLimitPolicy {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: Date;
}

export interface RateLimiter {
  consume(key: string, policy: RateLimitPolicy): Promise<RateLimitResult>;
}

type Bucket = { count: number; resetAt: number };

/**
 * Development/single-instance adapter only. It is bounded and periodically
 * removes expired entries, but does not coordinate across processes.
 * Replace through setRateLimiter() with a shared-store adapter in production.
 */
export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  constructor(private readonly maxBuckets = 10_000) {}

  async consume(key: string, policy: RateLimitPolicy): Promise<RateLimitResult> {
    const now = Date.now();
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + policy.windowMs };
    }
    bucket.count += 1;
    this.buckets.set(key, bucket);

    if (this.buckets.size > this.maxBuckets) this.prune(now);
    return {
      allowed: bucket.count <= policy.limit,
      limit: policy.limit,
      remaining: Math.max(0, policy.limit - bucket.count),
      resetAt: new Date(bucket.resetAt),
    };
  }

  private prune(now: number) {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now || this.buckets.size > this.maxBuckets) {
        this.buckets.delete(key);
      }
    }
  }
}

const globalRateLimit = globalThis as unknown as { vitaMindRateLimiter?: RateLimiter };
let adapter =
  globalRateLimit.vitaMindRateLimiter ?? new InMemoryRateLimiter();
if (process.env.NODE_ENV !== "production") globalRateLimit.vitaMindRateLimiter = adapter;

export function setRateLimiter(rateLimiter: RateLimiter) {
  adapter = rateLimiter;
}

export async function checkRateLimits({
  feature,
  ip,
  userId,
  policy,
}: {
  feature: string;
  ip?: string;
  userId?: string;
  policy: RateLimitPolicy;
}): Promise<RateLimitResult> {
  const results = await Promise.all([
    ...(ip && ip !== "unknown"
      ? [adapter.consume(`${feature}:ip:${ip}`, policy)]
      : []),
    ...(userId ? [adapter.consume(`${feature}:user:${userId}`, policy)] : []),
  ]);
  if (results.length === 0) {
    throw new Error("A rate-limit identity is required.");
  }
  return results.reduce((strictest, result) =>
    result.remaining < strictest.remaining ? result : strictest,
  );
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

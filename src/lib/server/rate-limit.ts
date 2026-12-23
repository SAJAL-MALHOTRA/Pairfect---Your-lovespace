export interface RateLimiter {
  isLimited(key: string): boolean;
}

/**
 * Creates a bounded in-memory sliding-window rate limiter.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  maxKeys?: number;
}): RateLimiter {
  const { windowMs, maxRequests, maxKeys = 5000 } = options;
  const store = new Map<string, number[]>();

  return {
    isLimited(key: string): boolean {
      const now = Date.now();
      const recent = (store.get(key) || []).filter((t) => now - t < windowMs);

      if (recent.length >= maxRequests) {
        store.set(key, recent);
        return true;
      }

      recent.push(now);
      store.set(key, recent);

      if (store.size > maxKeys) {
        for (const [k, times] of store.entries()) {
          const valid = times.filter((t) => now - t < windowMs);
          if (valid.length === 0) store.delete(k);
          else store.set(k, valid);
        }
      }

      return false;
    },
  };
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "anonymous";
  }
  return req.headers.get("x-real-ip")?.trim() || "anonymous";
}

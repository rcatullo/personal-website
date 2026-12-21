/**
 * Lightweight in-memory rate limiter.
 *
 * Best-effort only: on serverless (Vercel) each instance keeps its own
 * counters and they reset on cold start, so this blunts naive abuse
 * loops rather than enforcing a hard quota. That is proportionate for
 * a personal site — no external service (Redis/Upstash) is warranted.
 * Admin mutations are already authenticated; the limits below are far
 * above normal editing use.
 */

interface WindowEntry {
  count: number;
  resetAt: number;
}

const windows = new Map<string, WindowEntry>();

// Opportunistically drop expired entries so the map can't grow without
// bound on a long-lived instance.
function prune(now: number) {
  if (windows.size < 1000) return;
  windows.forEach((entry, key) => {
    if (entry.resetAt <= now) windows.delete(key);
  });
}

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the window resets; 0 when allowed. */
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): RateLimitResult {
  prune(now);
  const entry = windows.get(key);

  if (!entry || entry.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

/** Mutating posts API: 30 requests/minute/IP. */
export const MUTATION_LIMIT = { limit: 30, windowMs: 60_000 };
/** OG image generation: 60 requests/minute/IP. */
export const OG_LIMIT = { limit: 60, windowMs: 60_000 };

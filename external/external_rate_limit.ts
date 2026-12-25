interface WindowEntry {
  count: number;
  resetAt: number;
}

const windows = new Map<string, WindowEntry>();

export const MAX_RATE_LIMIT_ENTRIES = 1000;
export const MAX_RATE_LIMIT_KEY_LENGTH = 128;

export function prune(now: number) {
  windows.forEach((entry, key) => {
    if (entry.resetAt <= now) windows.delete(key);
  });
  while (windows.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldest = windows.keys().next().value;
    if (oldest === undefined) break;
    windows.delete(oldest);
  }
}

export function getRateLimitEntryCount(): number {
  return windows.size;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): RateLimitResult {
  const boundedKey = key.slice(0, MAX_RATE_LIMIT_KEY_LENGTH);
  const entry = windows.get(boundedKey);

  if (entry && entry.resetAt > now) {
    windows.delete(boundedKey);
    windows.set(boundedKey, entry);
    if (entry.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((entry.resetAt - now) / 1000)
        ),
      };
    }
    entry.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (entry) windows.delete(boundedKey);
  prune(now);
  windows.set(boundedKey, { count: 1, resetAt: now + windowMs });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function checkIsIpv4Address(value: string): boolean {
  const parts = value.split('.');
  return (
    parts.length === 4 &&
    parts.every(
      (part) =>
        /^(0|[1-9][0-9]{0,2})$/.test(part) && Number(part) <= 255
    )
  );
}

export function checkIsIpv6Address(value: string): boolean {
  if (value.length > 45 || !value.includes(':')) return false;
  if ((value.match(/::/g) ?? []).length > 1) return false;
  const sides = value.split('::');
  const groups = sides.flatMap((side) =>
    side === '' ? [] : side.split(':')
  );
  const lastGroup = groups[groups.length - 1] ?? '';
  const effectiveGroups = groups.length + (lastGroup.includes('.') ? 1 : 0);
  if (sides.length === 1 && effectiveGroups !== 8) return false;
  if (sides.length === 2 && effectiveGroups > 7) return false;
  return groups.every((group, index) => {
    if (index === groups.length - 1 && group.includes('.')) {
      return checkIsIpv4Address(group);
    }
    return /^[0-9a-fA-F]{1,4}$/.test(group);
  });
}

export function checkIsIpAddress(value: string): boolean {
  return checkIsIpv4Address(value) || checkIsIpv6Address(value);
}

export function getClientIp(req: Request): string {
  const candidates = [
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0],
    req.headers.get('x-real-ip'),
    req.headers.get('x-forwarded-for')?.split(',')[0],
  ];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed && trimmed.length <= 45 && checkIsIpAddress(trimmed)) {
      return trimmed.toLowerCase();
    }
  }
  return 'unknown';
}

export const MUTATION_LIMIT = { limit: 30, windowMs: 60_000 };

export const OG_LIMIT = { limit: 60, windowMs: 60_000 };

export const HEALTH_LIMIT = { limit: 60, windowMs: 60_000 };

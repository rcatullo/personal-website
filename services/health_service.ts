import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkConnection } from 'models/db_helpers';
import { writeError } from 'external/external_logger';
import {
  HEALTH_LIMIT,
  checkRateLimit,
  getClientIp,
} from 'external/external_rate_limit';

export interface HealthResult {
  status: 'ok' | 'degraded';
  database: 'ok' | 'unavailable';
  timestamp: string;
}

export const HEALTH_TIMEOUT_MS = 2000;

export async function checkHealth(
  timeoutMs: number = HEALTH_TIMEOUT_MS
): Promise<HealthResult> {
  const timestamp = new Date().toISOString();
  try {
    await Promise.race([
      checkConnection(),
      new Promise<never>((resolve, reject) => {
        setTimeout(() => reject(new Error('Health check timed out')), timeoutMs);
        void resolve;
      }),
    ]);
    return { status: 'ok', database: 'ok', timestamp };
  } catch (error) {
    writeError('health_check_failed', error);
    return { status: 'degraded', database: 'unavailable', timestamp };
  }
}

export function buildHealthRateLimitResponse(
  req: NextRequest
): NextResponse | null {
  const { allowed, retryAfterSeconds } = checkRateLimit(
    `health:${getClientIp(req)}`,
    HEALTH_LIMIT.limit,
    HEALTH_LIMIT.windowMs
  );
  if (allowed) return null;
  return NextResponse.json(
    { status: 'degraded', database: 'unavailable' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  );
}

export async function buildHealthResponse(
  req: NextRequest
): Promise<NextResponse> {
  const limited = buildHealthRateLimitResponse(req);
  if (limited) return limited;
  const result = await checkHealth();
  return NextResponse.json(result, {
    status: result.status === 'ok' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}

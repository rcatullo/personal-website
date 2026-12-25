import { afterEach, describe, expect, it, vi } from 'vitest';
import nock from 'nock';
import {
  buildErrorContext,
  buildLogLine,
  buildSanitizedContext,
  writeError,
  writeLog,
  writeSentryEvent,
} from 'external/external_logger';
import { getSentryDsn } from 'external/external_config';
import {
  buildHealthRateLimitResponse,
  buildHealthResponse,
  checkHealth,
} from 'services/health_service';
import { NextRequest } from 'next/server';
import { encode } from 'next-auth/jwt';
import { middleware } from '../middleware';

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.SENTRY_DSN;
  delete process.env.NEXT_PUBLIC_SENTRY_DSN;
  nock.cleanAll();
});

describe('buildSanitizedContext', () => {
  it('should redact sensitive keys and truncate long strings', () => {
    const result = buildSanitizedContext({
      password: 'hunter2',
      adminEmail: 'a@example.com',
      path: '/stacks',
      note: 'x'.repeat(600),
      count: 3,
      ok: true,
      missing: null,
      nested: { token: 'abc', slug: 'bert' },
      list: ['a', 1],
      other: undefined,
    });
    expect(result.password).toBe('[redacted]');
    expect(result.adminEmail).toBe('[redacted]');
    expect(result.path).toBe('/stacks');
    expect(String(result.note)).toHaveLength(500);
    expect(result.count).toBe(3);
    expect(result.ok).toBe(true);
    expect(result.missing).toBeNull();
    expect(result.nested).toEqual({ token: '[redacted]', slug: 'bert' });
    expect(result.list).toEqual(['a', 1]);
    expect(result.other).toBe('undefined');
  });
});

describe('buildLogLine', () => {
  it('should emit structured JSON with level event and timestamp', () => {
    const parsed = JSON.parse(buildLogLine('warn', 'service_error', { status: 400 }));
    expect(parsed.level).toBe('warn');
    expect(parsed.event).toBe('service_error');
    expect(parsed.status).toBe(400);
    expect(typeof parsed.timestamp).toBe('string');
  });

  it('should default to an empty context', () => {
    const parsed = JSON.parse(buildLogLine('info', 'started'));
    expect(parsed.event).toBe('started');
  });
});

describe('writeLog', () => {
  it('should route each level to its console method', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    writeLog('info', 'a');
    writeLog('warn', 'b');
    writeLog('error', 'c');
    expect(info).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(error.mock.calls[0][0])).event).toBe('c');
  });
});

describe('buildErrorContext', () => {
  it('should describe Error instances by name and message', () => {
    expect(buildErrorContext(new TypeError('boom'))).toEqual({
      errorName: 'TypeError',
      errorMessage: 'boom',
    });
  });

  it('should stringify non-Error values', () => {
    expect(buildErrorContext('nope')).toEqual({ errorMessage: 'nope' });
  });
});

describe('getSentryDsn', () => {
  it('should be undefined when unset so Sentry stays inert', () => {
    expect(getSentryDsn()).toBeUndefined();
  });

  it('should prefer the server DSN over the public one', () => {
    process.env.SENTRY_DSN = 'https://key@o0.ingest.sentry.io/1';
    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://key@o0.ingest.sentry.io/2';
    expect(getSentryDsn()).toBe('https://key@o0.ingest.sentry.io/1');
  });
});

describe('writeSentryEvent', () => {
  it('should do nothing without a DSN', async () => {
    await expect(writeSentryEvent('evt', new Error('x'))).resolves.toBe(false);
  });

  it('should post an envelope to the DSN ingest endpoint', async () => {
    process.env.SENTRY_DSN = 'https://publickey@o0.ingest.sentry.io/42';
    let body = '';
    nock('https://o0.ingest.sentry.io')
      .post('/api/42/envelope/', (sent: string) => {
        body = sent;
        return true;
      })
      .reply(200, {});
    await expect(
      writeSentryEvent('evt', new Error('boom'), { slug: 'bert', token: 'x' })
    ).resolves.toBe(true);
    expect(body).toContain('"type":"event"');
    expect(body).toContain('bert');
    expect(body).not.toContain('"token":"x"');
  });

  it('should return false when ingest rejects or the DSN is malformed', async () => {
    process.env.SENTRY_DSN = 'https://publickey@o0.ingest.sentry.io/42';
    nock('https://o0.ingest.sentry.io').post('/api/42/envelope/').reply(500);
    await expect(writeSentryEvent('evt', new Error('x'))).resolves.toBe(false);
    process.env.SENTRY_DSN = 'not a url';
    await expect(writeSentryEvent('evt', new Error('x'))).resolves.toBe(false);
  });
});

describe('writeError', () => {
  it('should log structured JSON and stay inert without a DSN', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    writeError('thing_failed', new Error('boom'), { slug: 'bert' });
    const parsed = JSON.parse(String(error.mock.calls[0][0]));
    expect(parsed.level).toBe('error');
    expect(parsed.event).toBe('thing_failed');
    expect(parsed.errorMessage).toBe('boom');
    expect(parsed.slug).toBe('bert');
  });
});

describe('checkHealth', () => {
  it('should report degraded when the database is unreachable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    delete process.env.NEON_DATABASE_URL;
    delete process.env.DATABASE_URL;
    const result = await checkHealth(50);
    expect(result.status).toBe('degraded');
    expect(result.database).toBe('unavailable');
    expect(typeof result.timestamp).toBe('string');
  });
});

describe('buildHealthResponse', () => {
  it('should return 503 with no sensitive detail when degraded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    delete process.env.NEON_DATABASE_URL;
    delete process.env.DATABASE_URL;
    const req = new NextRequest('http://localhost:3000/api/health', {
      headers: { 'x-forwarded-for': '203.0.113.7' },
    });
    const response = await buildHealthResponse(req);
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = await response.json();
    expect(body.status).toBe('degraded');
    expect(body.database).toBe('unavailable');
    expect(Object.keys(body).sort()).toEqual(['database', 'status', 'timestamp']);
  });

  it('should return 200 ok when the database answers', async () => {
    process.env.NEON_DATABASE_URL = 'pglite://health';
    expect((await checkHealth(15000)).status).toBe('ok');
    const req = new NextRequest('http://localhost:3000/api/health', {
      headers: { 'x-forwarded-for': '203.0.113.10' },
    });
    const response = await buildHealthResponse(req);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.status).toBe('ok');
    expect(body.database).toBe('ok');
    delete process.env.NEON_DATABASE_URL;
  }, 20000);
});

describe('buildHealthRateLimitResponse', () => {
  it('should allow requests under the limit', () => {
    const req = new NextRequest('http://localhost:3000/api/health', {
      headers: { 'x-forwarded-for': '203.0.113.8' },
    });
    expect(buildHealthRateLimitResponse(req)).toBeNull();
  });

  it('should return 429 with Retry-After over the limit', async () => {
    const buildReq = () =>
      new NextRequest('http://localhost:3000/api/health', {
        headers: { 'x-forwarded-for': '203.0.113.9' },
      });
    let response: ReturnType<typeof buildHealthRateLimitResponse> = null;
    for (let i = 0; i < 61; i += 1) {
      response = buildHealthRateLimitResponse(buildReq());
    }
    expect(response?.status).toBe(429);
    expect(response?.headers.get('retry-after')).toBeTruthy();
    expect(response?.headers.get('cache-control')).toBe('no-store');
    const body = await response?.json();
    expect(body.status).toBe('rate_limited');
    expect(body.database).toBeUndefined();
  });
});

describe('buildHealthResponse request validation', () => {
  it('should reject query parameters without claiming the database is down', async () => {
    const req = new NextRequest('http://localhost:3000/api/health?verbose=1', {
      headers: { 'x-forwarded-for': '203.0.113.11' },
    });
    const response = await buildHealthResponse(req);
    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = await response.json();
    expect(body.database).toBeUndefined();
  });
});

describe('middleware admin token', () => {
  it('should redirect non-admin tokens from admin pages', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.NEXTAUTH_SECRET = 'test-secret';
    const token = await encode({
      token: { email: 'ada@example.com' },
      secret: 'test-secret',
    });
    const response = await middleware(
      new NextRequest('http://localhost:3000/admin/messages', {
        headers: { cookie: `next-auth.session-token=${token}` },
      })
    );
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get('location') ?? '');
    expect(location.pathname).toBe('/login');
    expect(location.searchParams.get('callbackUrl')).toBe('/admin/messages');
    delete process.env.ADMIN_EMAIL;
    delete process.env.NEXTAUTH_SECRET;
  });

  it('should allow the admin token with normalized email', async () => {
    process.env.ADMIN_EMAIL = ' Admin@Example.com ';
    process.env.NEXTAUTH_SECRET = 'test-secret';
    const token = await encode({
      token: { email: 'admin@example.COM' },
      secret: 'test-secret',
    });
    const response = await middleware(
      new NextRequest('http://localhost:3000/admin/messages', {
        headers: { cookie: `next-auth.session-token=${token}` },
      })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    delete process.env.ADMIN_EMAIL;
    delete process.env.NEXTAUTH_SECRET;
  });
});

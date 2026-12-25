import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import { POST as contactPost } from 'app/api/contact/route';
import {
  DELETE as postsDelete,
  GET as postsGet,
  POST as postsPost,
  PUT as postsPut,
} from 'app/api/posts/route';
import {
  MAX_RATE_LIMIT_ENTRIES,
  checkIsIpAddress,
  checkRateLimit,
  getClientIp,
  getRateLimitEntryCount,
  prune,
} from 'external/external_rate_limit';
import { middleware } from '../middleware';
import { validateContactInput } from 'services/contact_service';
import { validateHealthRequest } from 'services/health_service';
import { validatePreviewContent } from 'services/preview_service';
import {
  buildRateLimitResponse,
  readJsonBody,
  validateDecimalId,
  validateMutationRequest,
  validateNoUnknownFields,
  validatePostsQuery,
  validatePostInput,
  validateSameOrigin,
} from 'services/post_service';
import { ForbiddenError, ValidationError } from 'services/service_errors';

const origin = 'http://localhost:3000';

export function buildMutationRequest(
  path: string,
  headers: Record<string, string> = {},
  body: string = JSON.stringify({ title: 'T', content: 'C', published: true })
): NextRequest {
  return new NextRequest(`${origin}${path}`, {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/json', origin, ...headers },
  });
}

afterEach(() => {
  delete process.env.ADMIN_EMAIL;
  delete process.env.NEXTAUTH_SECRET;
});

describe('validateSameOrigin', () => {
  it('should accept a same-origin mutation', () => {
    expect(() => validateSameOrigin(buildMutationRequest('/api/posts'))).not.toThrow();
  });

  it('should reject cross-origin and missing origins with a generic 403', () => {
    const cross = buildMutationRequest('/api/posts', {
      origin: 'https://evil.example',
    });
    expect(() => validateSameOrigin(cross)).toThrow(ForbiddenError);
    expect(() => validateSameOrigin(cross)).toThrow('Forbidden');
    const missing = new NextRequest(`${origin}/api/posts`, { method: 'POST' });
    expect(() => validateSameOrigin(missing)).toThrow(ForbiddenError);
    const malformed = buildMutationRequest('/api/posts', { origin: 'not a url' });
    expect(() => validateSameOrigin(malformed)).toThrow(ForbiddenError);
    const schemeMismatch = buildMutationRequest('/api/posts', {
      origin: 'https://localhost:3000',
    });
    expect(() => validateSameOrigin(schemeMismatch)).toThrow(ForbiddenError);
  });
});

describe('validateMutationRequest', () => {
  it('should require application/json', () => {
    expect(() =>
      validateMutationRequest(
        buildMutationRequest('/api/posts', { 'content-type': 'text/plain' })
      )
    ).toThrow('Content-Type must be application/json');
    expect(() =>
      validateMutationRequest(
        buildMutationRequest('/api/posts', {
          'content-type': 'application/json; charset=utf-8',
        })
      )
    ).not.toThrow();
    const missing = new NextRequest(`${origin}/api/posts`, {
      method: 'POST',
      headers: { origin },
    });
    expect(() => validateMutationRequest(missing)).toThrow(ValidationError);
  });
});

describe('posts mutation routes', () => {
  it('should reject cross-origin POST PUT and DELETE before auth', async () => {
    for (const handler of [postsPost, postsPut, postsDelete]) {
      const response = await handler(
        buildMutationRequest(
          '/api/posts',
          { origin: 'https://evil.example' },
          JSON.stringify({ id: 1 })
        )
      );
      expect(response.status).toBe(403);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(await response.json()).toEqual({
        success: false,
        error: 'Forbidden',
      });
    }
  });

  it('should reject a missing origin and a non-JSON content type', async () => {
    const missingOrigin = new NextRequest(`${origin}/api/posts`, {
      method: 'POST',
      body: '{}',
      headers: { 'content-type': 'application/json' },
    });
    expect((await postsPost(missingOrigin)).status).toBe(403);
    const wrongType = buildMutationRequest('/api/posts', {
      'content-type': 'text/plain',
    });
    expect((await postsPost(wrongType)).status).toBe(400);
  });

  it('should reach auth for a same-origin JSON mutation', async () => {
    delete process.env.ADMIN_EMAIL;
    const response = await postsPost(buildMutationRequest('/api/posts'));
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });
});

describe('contact mutation route', () => {
  it('should reject cross-origin submissions', async () => {
    const response = await contactPost(
      buildMutationRequest(
        '/api/contact',
        { origin: 'https://evil.example' },
        JSON.stringify({ name: 'Ada', email: 'ada@example.com', message: 'Hi' })
      )
    );
    expect(response.status).toBe(403);
  });

  it('should accept a same-origin honeypot submission without caching', async () => {
    const response = await contactPost(
      buildMutationRequest(
        '/api/contact',
        { 'x-vercel-forwarded-for': '203.0.113.201' },
        JSON.stringify({
          name: 'Ada',
          email: 'ada@example.com',
          message: 'Hi',
          middle_initial_x: 'spam',
        })
      )
    );
    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('should reject unknown contact fields', async () => {
    const response = await contactPost(
      buildMutationRequest(
        '/api/contact',
        { 'x-vercel-forwarded-for': '203.0.113.202' },
        JSON.stringify({
          name: 'Ada',
          email: 'ada@example.com',
          message: 'Hi',
          admin: true,
        })
      )
    );
    expect(response.status).toBe(400);
  });
});

describe('readJsonBody', () => {
  it('should reject non-object JSON bodies', async () => {
    for (const body of ['[]', 'null', '"text"', '7']) {
      await expect(
        readJsonBody(buildMutationRequest('/api/posts', {}, body))
      ).rejects.toThrow('Request body must be a JSON object');
    }
  });

  it('should reject a non-JSON content type', async () => {
    await expect(
      readJsonBody(
        buildMutationRequest('/api/posts', { 'content-type': 'text/plain' }, '{}')
      )
    ).rejects.toThrow('Content-Type must be application/json');
  });

  it('should reject an invalid content length', async () => {
    await expect(
      readJsonBody(
        buildMutationRequest('/api/posts', { 'content-length': '12x' }, '{}')
      )
    ).rejects.toThrow('Request body must be valid JSON');
  });

  it('should enforce the cap on streamed bytes not characters', async () => {
    const body = JSON.stringify({ title: 'é'.repeat(140_000) });
    expect(body.length).toBeLessThan(256 * 1024);
    await expect(
      readJsonBody(buildMutationRequest('/api/posts', {}, body))
    ).rejects.toThrow('Request body too large');
  });

  it('should reject an empty body', async () => {
    const req = new NextRequest(`${origin}/api/posts`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
    });
    await expect(readJsonBody(req)).rejects.toThrow(
      'Request body must be valid JSON'
    );
  });
});

describe('validateNoUnknownFields', () => {
  it('should accept allowed fields and reject others', () => {
    expect(() => validateNoUnknownFields({ id: 1 }, ['id'])).not.toThrow();
    expect(() => validateNoUnknownFields({ id: 1, admin: true }, ['id'])).toThrow(
      'Unknown field in request body'
    );
  });
});

describe('validatePostInput unknown fields', () => {
  it('should reject unknown fields on create', () => {
    expect(() =>
      validatePostInput({ title: 'T', content: 'C', published: true, admin: true })
    ).toThrow('Unknown field');
    expect(() =>
      validatePostInput({ id: 1, title: 'T', content: 'C', published: true })
    ).toThrow('Unknown field');
    expect(() =>
      validatePostInput({
        title: 'T',
        content: 'C',
        published: true,
        expected_version: 1,
      })
    ).toThrow('Unknown field');
  });

  it('should reject unknown fields on update', () => {
    expect(() =>
      validatePostInput(
        { id: 1, title: 'T', content: 'C', published: true, version: 2 },
        { requireId: true }
      )
    ).toThrow('Unknown field');
  });
});

describe('validatePostsQuery', () => {
  it('should accept empty, id, and published queries', () => {
    expect(validatePostsQuery(new URLSearchParams(''))).toEqual({});
    expect(validatePostsQuery(new URLSearchParams('id=42'))).toEqual({ id: 42 });
    expect(validatePostsQuery(new URLSearchParams('published=true'))).toEqual({
      published: true,
    });
    expect(validatePostsQuery(new URLSearchParams('published=false'))).toEqual({
      published: false,
    });
  });

  it('should reject unknown, repeated, and combined parameters', () => {
    expect(() => validatePostsQuery(new URLSearchParams('slug=x'))).toThrow(
      'Unknown query parameter'
    );
    expect(() => validatePostsQuery(new URLSearchParams('id=1&id=2'))).toThrow(
      'must not be repeated'
    );
    expect(() =>
      validatePostsQuery(new URLSearchParams('published=true&published=false'))
    ).toThrow('must not be repeated');
    expect(() =>
      validatePostsQuery(new URLSearchParams('id=1&published=true'))
    ).toThrow('must not be combined');
  });

  it('should reject non-decimal ids and non-boolean published values', () => {
    for (const query of [
      'id=1e3',
      'id=0x10',
      'id=01',
      'id=+1',
      'id=1.0',
      'id=0',
      'id=-1',
      'id=',
      'id=%201',
      'published=yes',
      'published=TRUE',
      'published=1',
      'published=',
    ]) {
      expect(() => validatePostsQuery(new URLSearchParams(query))).toThrow(
        ValidationError
      );
    }
  });
});

describe('validateDecimalId', () => {
  it('should accept positive decimal ids and reject unsafe ones', () => {
    expect(validateDecimalId('7')).toBe(7);
    expect(() => validateDecimalId(null)).toThrow(ValidationError);
    expect(() => validateDecimalId('99999999999999999999')).toThrow(
      ValidationError
    );
  });
});

describe('posts GET route query validation', () => {
  it('should reject invalid queries before touching the database', async () => {
    for (const query of ['?id=1e3', '?id=1&published=true', '?slug=x']) {
      const response = await postsGet(
        new NextRequest(`${origin}/api/posts${query}`)
      );
      expect(response.status).toBe(400);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
    }
  });

  it('should require admin for drafts and mark the response private', async () => {
    delete process.env.ADMIN_EMAIL;
    const response = await postsGet(
      new NextRequest(`${origin}/api/posts?published=false`)
    );
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });
});

describe('validateContactInput hardening', () => {
  const valid = { name: 'Ada', email: 'ada@example.com', message: 'Hi' };

  it('should reject unknown fields and malformed honeypots', () => {
    expect(() => validateContactInput({ ...valid, admin: true })).toThrow(
      'Unknown field'
    );
    expect(() =>
      validateContactInput({ ...valid, middle_initial_x: 7 })
    ).toThrow('Invalid contact submission');
    expect(() =>
      validateContactInput({ ...valid, middle_initial_x: 'x'.repeat(201) })
    ).toThrow('Invalid contact submission');
  });

  it('should reject CRLF and control characters in the name', () => {
    for (const name of ['Ada\r\nBcc: x@example.com', 'Ada\nLovelace', 'Ada\tL', 'Ada\u0000', 'Ada\u007f']) {
      expect(() => validateContactInput({ ...valid, name })).toThrow(
        'control characters'
      );
    }
  });

  it('should reject control characters in the message but allow newlines', () => {
    expect(
      validateContactInput({ ...valid, message: 'Line one\nLine two' }).message
    ).toBe('Line one\nLine two');
    expect(() =>
      validateContactInput({ ...valid, message: 'Hi\u0000there' })
    ).toThrow('control characters');
  });

  it('should reject malformed emails', () => {
    for (const email of [
      'ada@@example.com',
      'ada lovelace@example.com',
      'ada@example',
      'ada@example.c',
      'ada@.example.com',
      'ada@example..com',
      '.ada@example.com',
      'ada.@example.com',
      'a..da@example.com',
      'ada@-example.com',
      'ada@example-.com',
      'ada@example.com\r\nBcc: x@example.com',
      `${'a'.repeat(65)}@example.com`,
      `ada@${'a'.repeat(64)}.com`,
      '@example.com',
      'ada@',
      7,
    ]) {
      expect(() => validateContactInput({ ...valid, email })).toThrow('email');
    }
  });

  it('should accept plus-addressed and subdomain emails', () => {
    expect(
      validateContactInput({ ...valid, email: ' Ada+News@Mail.Example.co.uk ' })
        .email
    ).toBe('ada+news@mail.example.co.uk');
  });
});

describe('validatePreviewContent hardening', () => {
  it('should reject unknown fields', () => {
    expect(() =>
      validatePreviewContent({ content: '# Hi', admin: true })
    ).toThrow('Unknown field');
  });
});

describe('validateHealthRequest', () => {
  it('should accept a bare GET and reject query strings and bodies', () => {
    expect(
      validateHealthRequest(new NextRequest(`${origin}/api/health`))
    ).toBe(true);
    expect(
      validateHealthRequest(new NextRequest(`${origin}/api/health?verbose=1`))
    ).toBe(false);
    expect(
      validateHealthRequest(
        new NextRequest(`${origin}/api/health`, {
          headers: { 'content-length': '2' },
        })
      )
    ).toBe(false);
    expect(
      validateHealthRequest(
        new NextRequest(`${origin}/api/health`, {
          headers: { 'transfer-encoding': 'chunked' },
        })
      )
    ).toBe(false);
    expect(
      validateHealthRequest(
        new NextRequest(`${origin}/api/health`, {
          headers: { 'content-length': '0' },
        })
      )
    ).toBe(true);
  });
});

describe('checkIsIpAddress', () => {
  it('should accept IPv4 and IPv6 addresses', () => {
    expect(checkIsIpAddress('203.0.113.9')).toBe(true);
    expect(checkIsIpAddress('2001:db8::1')).toBe(true);
    expect(checkIsIpAddress('::1')).toBe(true);
    expect(checkIsIpAddress('::ffff:203.0.113.9')).toBe(true);
    expect(
      checkIsIpAddress('2001:0db8:0000:0000:0000:ff00:0042:8329')
    ).toBe(true);
  });

  it('should reject malformed addresses', () => {
    for (const value of [
      '999.0.113.9',
      '203.0.113',
      '203.0.113.9.1',
      '203.0.113.09',
      'not-an-ip',
      '2001:db8:::1',
      '2001:db8::1::2',
      '12345::1',
      'example.com',
      '',
    ]) {
      expect(checkIsIpAddress(value)).toBe(false);
    }
  });
});

describe('getClientIp', () => {
  it('should prefer Vercel and real-ip headers over forwarded-for', () => {
    const vercel = new NextRequest(`${origin}/api/contact`, {
      headers: {
        'x-vercel-forwarded-for': '203.0.113.1, 10.0.0.1',
        'x-real-ip': '203.0.113.2',
        'x-forwarded-for': '203.0.113.3',
      },
    });
    expect(getClientIp(vercel)).toBe('203.0.113.1');
    const real = new NextRequest(`${origin}/api/contact`, {
      headers: {
        'x-real-ip': '203.0.113.2',
        'x-forwarded-for': '203.0.113.3',
      },
    });
    expect(getClientIp(real)).toBe('203.0.113.2');
  });

  it('should skip invalid header values and fall back to unknown', () => {
    const spoofed = new NextRequest(`${origin}/api/contact`, {
      headers: {
        'x-vercel-forwarded-for': 'not-an-ip',
        'x-real-ip': 'x'.repeat(200),
        'x-forwarded-for': '203.0.113.3, 10.0.0.1',
      },
    });
    expect(getClientIp(spoofed)).toBe('203.0.113.3');
    expect(getClientIp(new NextRequest(`${origin}/api/contact`))).toBe(
      'unknown'
    );
  });
});

describe('checkRateLimit bounds', () => {
  it('should cap key length so long keys share one window', () => {
    const prefix = 'k'.repeat(128);
    expect(checkRateLimit(`${prefix}a`, 1, 60_000).allowed).toBe(true);
    expect(checkRateLimit(`${prefix}b`, 1, 60_000).allowed).toBe(false);
  });

  it('should evict expired entries on prune', () => {
    const now = Date.now();
    checkRateLimit('expiring-key', 5, 1000, now);
    prune(now + 2000);
    expect(checkRateLimit('expiring-key', 1, 1000, now + 2000).allowed).toBe(
      true
    );
  });

  it('should cap the map size by evicting the oldest entries', () => {
    const now = Date.now();
    for (let i = 0; i < MAX_RATE_LIMIT_ENTRIES + 50; i += 1) {
      checkRateLimit(`cap-key-${i}`, 1, 60_000, now);
    }
    expect(getRateLimitEntryCount()).toBeLessThanOrEqual(
      MAX_RATE_LIMIT_ENTRIES
    );
    expect(checkRateLimit('cap-key-0', 1, 60_000, now).allowed).toBe(true);
  });
});

describe('middleware protected routes', () => {
  it('should redirect unauthenticated visitors to login with a relative callback', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.NEXTAUTH_SECRET = 'test-secret';
    const response = await middleware(
      new NextRequest(`${origin}/stacks/new-post/7?tab=edit`)
    );
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get('location') ?? '');
    expect(location.pathname).toBe('/login');
    expect(location.searchParams.get('callbackUrl')).toBe(
      '/stacks/new-post/7?tab=edit'
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('should not protect lookalike paths', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.NEXTAUTH_SECRET = 'test-secret';
    const response = await middleware(
      new NextRequest(`${origin}/stacks/new-postal`)
    );
    expect(response.status).toBe(200);
  });

  it('should fail closed when no admin is configured', async () => {
    delete process.env.ADMIN_EMAIL;
    delete process.env.NEXTAUTH_SECRET;
    const response = await middleware(
      new NextRequest(`${origin}/stacks/new-post`)
    );
    expect(response.status).toBe(307);
  });
});

describe('authOptions signIn', () => {
  it('should fail closed and require a verified admin email', async () => {
    process.env.ADMIN_EMAIL = ' Admin@Example.com ';
    process.env.GOOGLE_CLIENT_ID = 'test-client';
    process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
    const { authOptions, checkIsVerifiedAdmin } = await import(
      'external/external_next_auth'
    );
    expect(authOptions.session?.maxAge).toBe(7 * 24 * 60 * 60);
    expect(authOptions.session?.updateAge).toBe(24 * 60 * 60);
    expect(
      checkIsVerifiedAdmin({
        email: 'admin@example.com',
        email_verified: true,
      })
    ).toBe(true);
    expect(
      checkIsVerifiedAdmin({
        email: ' ADMIN@example.com ',
        email_verified: true,
      })
    ).toBe(true);
    expect(
      checkIsVerifiedAdmin({
        email: 'admin@example.com',
        email_verified: false,
      })
    ).toBe(false);
    expect(checkIsVerifiedAdmin({ email: 'admin@example.com' })).toBe(false);
    expect(
      checkIsVerifiedAdmin({ email: 'ada@example.com', email_verified: true })
    ).toBe(false);
    expect(checkIsVerifiedAdmin({ email_verified: true })).toBe(false);
    expect(checkIsVerifiedAdmin(null)).toBe(false);
    expect(checkIsVerifiedAdmin(undefined)).toBe(false);
    const signIn = authOptions.callbacks?.signIn;
    await expect(
      signIn?.({
        profile: { email: 'admin@example.com', email_verified: true },
      } as never)
    ).resolves.toBe(true);
    delete process.env.ADMIN_EMAIL;
    expect(
      checkIsVerifiedAdmin({
        email: 'admin@example.com',
        email_verified: true,
      })
    ).toBe(false);
    process.env.ADMIN_EMAIL = '   ';
    expect(
      checkIsVerifiedAdmin({
        email: 'admin@example.com',
        email_verified: true,
      })
    ).toBe(false);
  });
});

describe('buildRateLimitResponse hardening', () => {
  it('should return a private 429 over the mutation limit', async () => {
    const buildRequest = () =>
      new NextRequest(`${origin}/api/posts`, {
        method: 'POST',
        headers: { 'x-vercel-forwarded-for': '203.0.113.210' },
      });
    let response: ReturnType<typeof buildRateLimitResponse> = null;
    for (let i = 0; i < 31; i += 1) {
      response = buildRateLimitResponse(buildRequest());
    }
    expect(response?.status).toBe(429);
    expect(response?.headers.get('cache-control')).toBe('private, no-store');
    expect(response?.headers.get('retry-after')).toBeTruthy();
  });
});

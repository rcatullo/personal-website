import { describe, expect, it } from 'vitest';
import { revalidatePaths } from 'external/external_cache';
import {
  getAdminEmail,
  getContactFromEmail,
  getDatabaseUrl,
  getGoogleClientId,
  getGoogleClientSecret,
  getNextAuthSecret,
  getResendApiKey,
  getSentryDsn,
  isDevelopment,
} from 'external/external_config';
import {
  buildNonceContentSecurityPolicy,
  checkIsPublicCacheablePath,
  getInlineScriptHashes,
} from 'external/external_csp';
import { highlightCode } from 'external/external_highlight';
import {
  findBalancedClosing,
  generateMacros,
  getKatexOptions,
  parseStytoMacros,
} from 'external/external_katex';
import { standardOperatorsSty } from 'external/external_katex_macros';
import { compileMdx } from 'external/external_mdx';
import { createSqlClient } from 'external/external_neon';
import {
  authHandler,
  authOptions,
  getSessionEmail,
} from 'external/external_next_auth';
import {
  checkRateLimit,
  getClientIp,
  prune,
} from 'external/external_rate_limit';

describe('isDevelopment', () => {
  it('should reflect NODE_ENV', () => {
    const previous = process.env.NODE_ENV;
    Object.assign(process.env, { NODE_ENV: 'development' });
    expect(isDevelopment()).toBe(true);
    Object.assign(process.env, { NODE_ENV: 'production' });
    expect(isDevelopment()).toBe(false);
    Object.assign(process.env, { NODE_ENV: previous });
  });
});

describe('getDatabaseUrl', () => {
  it('should prefer NEON_DATABASE_URL and fall back to DATABASE_URL', () => {
    process.env.NEON_DATABASE_URL = 'postgres://neon.example/db';
    process.env.DATABASE_URL = 'postgres://fallback.example/db';
    expect(getDatabaseUrl()).toBe('postgres://neon.example/db');
    delete process.env.NEON_DATABASE_URL;
    expect(getDatabaseUrl()).toBe('postgres://fallback.example/db');
    delete process.env.DATABASE_URL;
    expect(getDatabaseUrl()).toBeUndefined();
    process.env.NEON_DATABASE_URL = 'pglite://';
  });
});

describe('getNextAuthSecret', () => {
  it('should read each configured value from the environment', () => {
    process.env.NEXTAUTH_SECRET = 'test-secret';
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.GOOGLE_CLIENT_ID = 'google-id';
    process.env.GOOGLE_CLIENT_SECRET = 'google-secret';
    process.env.RESEND_API_KEY = 'resend-key';
    process.env.CONTACT_FROM_EMAIL = 'contact@example.com';
    expect(getNextAuthSecret()).toBe('test-secret');
    expect(getAdminEmail()).toBe('admin@example.com');
    expect(getGoogleClientId()).toBe('google-id');
    expect(getGoogleClientSecret()).toBe('google-secret');
    expect(getResendApiKey()).toBe('resend-key');
    expect(getContactFromEmail()).toBe('contact@example.com');
  });
});

describe('getSentryDsn', () => {
  it('should prefer SENTRY_DSN and fall back to the public value', () => {
    process.env.SENTRY_DSN = 'https://key@sentry.example/1';
    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://key@sentry.example/2';
    expect(getSentryDsn()).toBe('https://key@sentry.example/1');
    delete process.env.SENTRY_DSN;
    expect(getSentryDsn()).toBe('https://key@sentry.example/2');
    delete process.env.NEXT_PUBLIC_SENTRY_DSN;
    expect(getSentryDsn()).toBeUndefined();
  });
});

describe('buildNonceContentSecurityPolicy', () => {
  it('should allow eval and websockets only in development', () => {
    const previous = process.env.NODE_ENV;
    Object.assign(process.env, { NODE_ENV: 'development' });
    const devPolicy = buildNonceContentSecurityPolicy('abc');
    expect(devPolicy).toContain("'unsafe-eval'");
    expect(devPolicy).toContain('ws:');
    expect(devPolicy).not.toContain('upgrade-insecure-requests');
    Object.assign(process.env, { NODE_ENV: 'production' });
    const prodPolicy = buildNonceContentSecurityPolicy('abc');
    expect(prodPolicy).not.toContain("'unsafe-eval'");
    expect(prodPolicy).toContain('upgrade-insecure-requests');
    Object.assign(process.env, { NODE_ENV: previous });
  });
});

describe('getInlineScriptHashes', () => {
  it('should skip empty inline scripts', () => {
    expect(getInlineScriptHashes('<script></script>')).toEqual([]);
  });
});

describe('checkIsPublicCacheablePath', () => {
  it('should reject non-public pages', () => {
    expect(checkIsPublicCacheablePath('/career')).toBe(false);
    expect(checkIsPublicCacheablePath('/login')).toBe(false);
  });
});

describe('checkRateLimit', () => {
  it('should allow up to the limit then block with a retry delay', () => {
    const key = `limit-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000, 1_000)).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
    expect(checkRateLimit(key, 2, 60_000, 2_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000, 3_000)).toEqual({
      allowed: false,
      retryAfterSeconds: 58,
    });
  });

  it('should allow again after the window resets', () => {
    const key = `reset-${Date.now()}`;
    expect(checkRateLimit(key, 1, 1_000, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 1, 1_000, 10_500).allowed).toBe(false);
    expect(checkRateLimit(key, 1, 1_000, 11_000).allowed).toBe(true);
  });
});

describe('prune', () => {
  it('should delete expired windows once the map grows large', () => {
    const prefix = `prune-${Date.now()}-`;
    for (let index = 0; index < 1005; index += 1) {
      checkRateLimit(`${prefix}${index}`, 5, 1, 100_000);
    }
    prune(200_000);
    expect(checkRateLimit(`${prefix}0`, 1, 60_000, 200_000).allowed).toBe(
      true
    );
    expect(checkRateLimit(`${prefix}0`, 1, 60_000, 200_001).allowed).toBe(
      false
    );
  });

  it('should do nothing while the map is small', () => {
    expect(() => prune(Date.now())).not.toThrow();
  });
});

describe('getClientIp', () => {
  it('should prefer the first forwarded address', () => {
    const request = new Request('http://localhost/', {
      headers: { 'x-forwarded-for': '203.0.113.1, 10.0.0.1' },
    });
    expect(getClientIp(request)).toBe('203.0.113.1');
  });

  it('should fall back to the real ip and then unknown', () => {
    const realIpRequest = new Request('http://localhost/', {
      headers: { 'x-forwarded-for': ' , 10.0.0.1', 'x-real-ip': '198.51.100.2' },
    });
    expect(getClientIp(realIpRequest)).toBe('198.51.100.2');
    expect(getClientIp(new Request('http://localhost/'))).toBe('unknown');
  });
});

describe('highlightCode', () => {
  it('should return highlighted markup', () => {
    expect(highlightCode('const value = 1')).toContain('value');
  });
});

describe('findBalancedClosing', () => {
  it('should find the matching closing brace', () => {
    expect(findBalancedClosing('{a{b}c}', 0)).toBe(6);
  });

  it('should return zero when braces never balance', () => {
    expect(findBalancedClosing('{a{b}', 0)).toBe(0);
  });
});

describe('parseStytoMacros', () => {
  it('should parse new, renewed and operator commands', () => {
    const macros = parseStytoMacros(
      'text \\newcommand{\\foo}{bar} \\renewcommand{\\baz}{qux} ' +
        '\\DeclareMathOperator{\\op}{Op} tail'
    );
    expect(macros['\\foo']).toBe('bar');
    expect(macros['\\baz']).toBe('qux');
    expect(macros['\\op']).toBe('\\operatorname{Op}');
    expect(macros['\\gradient']).toContain('htmlClass');
  });
});

describe('generateMacros', () => {
  it('should build macros from the vendored operators and cache them', async () => {
    const first = await generateMacros();
    const second = await generateMacros();
    expect(first).toEqual(second);
    expect(first['\\bba']).toBe('\\mathbb{A}');
  });
});

describe('getKatexOptions', () => {
  it('should only trust the htmlClass command', async () => {
    const options = await getKatexOptions();
    const trust = options.trust as (context: {
      command: string;
      class?: string;
    }) => boolean;
    expect(
      trust({ command: '\\htmlClass', class: 'text-transparent' })
    ).toBe(true);
    expect(trust({ command: '\\htmlClass', class: 'other' })).toBe(false);
    expect(trust({ command: '\\href' })).toBe(false);
    expect(options.throwOnError).toBe(false);
  });
});

describe('standardOperatorsSty', () => {
  it('should contain the vendored macro definitions', () => {
    expect(standardOperatorsSty).toContain('\\newcommand{\\bba}');
  });
});

describe('compileMdx', () => {
  it('should compile markdown with math to an element', async () => {
    const element = await compileMdx(
      '# Title\n\nInline $x^2$ math.',
      {},
      await getKatexOptions()
    );
    expect(element).toBeTruthy();
  });
});

describe('createSqlClient', () => {
  it('should build a neon client for postgres urls', () => {
    const client = createSqlClient('postgres://user:pass@localhost/db');
    expect(typeof client.query).toBe('function');
  });
});

describe('authOptions', () => {
  it('should only sign in the configured admin', async () => {
    const signIn = authOptions.callbacks?.signIn as (input: {
      profile?: { email?: string; email_verified?: boolean };
    }) => Promise<boolean>;
    process.env.ADMIN_EMAIL = 'admin@example.com';
    await expect(
      signIn({
        profile: { email: 'admin@example.com', email_verified: true },
      })
    ).resolves.toBe(true);
    await expect(
      signIn({ profile: { email: 'admin@example.com' } })
    ).resolves.toBe(false);
    await expect(
      signIn({
        profile: { email: 'other@example.com', email_verified: true },
      })
    ).resolves.toBe(false);
    await expect(signIn({})).resolves.toBe(false);
    expect(authOptions.pages?.signIn).toBe('/login');
    expect(typeof authHandler).toBe('function');
  });
});

describe('getSessionEmail', () => {
  it('should return null or fail outside a request scope', async () => {
    await expect(
      getSessionEmail().then(
        (email) => email,
        () => null
      )
    ).resolves.toBeNull();
  });
});

describe('revalidatePaths', () => {
  it('should not throw outside a request scope', () => {
    expect(() => revalidatePaths(['/'])).not.toThrow();
  });
});


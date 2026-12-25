import { encode } from 'next-auth/jwt';
import { NextRequest } from 'next/server';
import nock from 'nock';
import { describe, expect, it } from 'vitest';
import { config, middleware, runtime } from '../middleware';

process.env.NEXTAUTH_SECRET = 'test-secret';
process.env.ADMIN_EMAIL = 'admin@example.com';

describe('middleware', () => {
  it('should redirect unauthenticated editor requests to sign in', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000/stacks/new-post')
    );
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toContain('/login?callbackUrl=');
    expect(response.headers.get('content-security-policy')).toContain(
      "'strict-dynamic'"
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('should allow authenticated admin requests with a nonce policy', async () => {
    const token = await encode({
      token: { email: 'admin@example.com' },
      secret: 'test-secret',
    });
    process.env.NEXTAUTH_SECRET = 'test-secret';
    process.env.ADMIN_EMAIL = 'admin@example.com';
    const response = await middleware(
      new NextRequest('http://localhost:3000/stacks/new-post/3', {
        headers: { cookie: `next-auth.session-token=${token}` },
      })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-security-policy')).toContain(
      "'nonce-"
    );
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('should serve public pages with a hash policy and public caching', async () => {
    nock('http://localhost:3000')
      .get('/')
      .reply(200, '<html><script>run()</script></html>', {
        'content-type': 'text/html; charset=utf-8',
      });
    const response = await middleware(
      new NextRequest('http://localhost:3000/', {
        headers: { cookie: 'next-auth.session-token=abc' },
      })
    );
    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toContain('run()');
    expect(response.headers.get('content-security-policy')).toContain(
      "'sha256-"
    );
    expect(response.headers.get('cache-control')).toContain('public');
    expect(response.headers.get('content-length')).not.toBe('999');
    expect(response.headers.get('content-encoding')).toBeNull();
  });

  it('should add a hash policy to non-html public responses', async () => {
    nock('http://localhost:3000')
      .get('/projects')
      .reply(200, 'plain', { 'content-type': 'text/plain' });
    const response = await middleware(
      new NextRequest('http://localhost:3000/projects')
    );
    await expect(response.text()).resolves.toBe('plain');
    expect(response.headers.get('content-security-policy')).toContain(
      "script-src 'self'"
    );
  });

  it('should use a nonce policy for internal hash fetches', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000/stacks', {
        headers: { 'x-csp-hash-fetch': '1' },
      })
    );
    expect(response.headers.get('content-security-policy')).toContain(
      "'strict-dynamic'"
    );
  });

  it('should use a nonce policy for non-cacheable pages', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000/career')
    );
    expect(response.headers.get('content-security-policy')).toContain(
      "'nonce-"
    );
    expect(response.headers.get('cache-control')).toBeNull();
  });

  it('should use a nonce policy for non-get public requests', async () => {
    const response = await middleware(
      new NextRequest('http://localhost:3000/', { method: 'POST' })
    );
    expect(response.headers.get('content-security-policy')).toContain(
      "'nonce-"
    );
  });
});

describe('config', () => {
  it('should match page routes on the nodejs runtime', () => {
    expect(runtime).toBe('nodejs');
    expect(config.matcher[0]).toContain('_next/static');
  });
});

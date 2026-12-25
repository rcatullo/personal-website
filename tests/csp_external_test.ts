import { describe, expect, it } from 'vitest'
import {
  buildHashContentSecurityPolicy,
  buildInternalFetchHeaders,
  buildNonceContentSecurityPolicy,
  buildPublicResponseHeaders,
  checkIsPublicCacheablePath,
  checkIsPublicCacheableResponse,
  getInlineScriptHashes,
} from 'external/external_csp'
import nextConfig from '../next.config.js'

describe('getInlineScriptHashes', () => {
  it('should hash inline scripts and skip external and ld+json scripts', () => {
    const html =
      '<script>self.__next_f.push([1,"x"])</script>' +
      '<script src="/chunk.js"></script>' +
      '<script type="application/ld+json">{"a":1}</script>'
    const hashes = getInlineScriptHashes(html)
    expect(hashes).toHaveLength(1)
    expect(hashes[0]).toMatch(/^'sha256-[A-Za-z0-9+/=]+'$/)
  })

  it('should deduplicate identical inline scripts', () => {
    const html = '<script>run()</script><script>run()</script>'
    expect(getInlineScriptHashes(html)).toHaveLength(1)
  })

  it('should return no hashes when there are no inline scripts', () => {
    expect(getInlineScriptHashes('<p>hi</p>')).toEqual([])
  })
})

describe('buildHashContentSecurityPolicy', () => {
  it('should allow self-hosted chunks and hashed inline scripts without strict-dynamic or unsafe-inline', () => {
    const csp = buildHashContentSecurityPolicy('<script>run()</script>')
    expect(csp).toContain("script-src 'self' 'sha256-")
    expect(csp).not.toContain("'strict-dynamic'")
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'")
  })
})

describe('buildNonceContentSecurityPolicy', () => {
  it('should build a nonce policy without unsafe-inline scripts', () => {
    const csp = buildNonceContentSecurityPolicy('abc123')
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'")
  })
})

describe('checkIsPublicCacheablePath', () => {
  it('should accept public pages', () => {
    expect(checkIsPublicCacheablePath('/')).toBe(true)
    expect(checkIsPublicCacheablePath('/stacks')).toBe(true)
    expect(checkIsPublicCacheablePath('/stacks/bert')).toBe(true)
    expect(checkIsPublicCacheablePath('/projects')).toBe(true)
  })

  it('should reject admin and api paths', () => {
    expect(checkIsPublicCacheablePath('/stacks/new-post')).toBe(false)
    expect(checkIsPublicCacheablePath('/stacks/new-post/3')).toBe(false)
    expect(checkIsPublicCacheablePath('/api/posts')).toBe(false)
  })
})

describe('buildContentSecurityPolicy directives', () => {
  it('should narrow jsdelivr to the katex path and frames to quiver', () => {
    const csp = buildNonceContentSecurityPolicy('abc123')
    expect(csp).toContain(
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/"
    )
    expect(csp).toContain(
      "font-src 'self' data: https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/"
    )
    expect(csp).not.toContain('https://cdn.jsdelivr.net;')
    expect(csp).not.toContain('https://cdn.jsdelivr.net ')
    expect(csp).toContain('frame-src https://q.uiver.app')
    expect(csp).not.toContain('frame-src https:;')
    expect(csp).not.toContain('frame-src https: ')
  })
})

describe('buildInternalFetchHeaders', () => {
  it('should forward only allowlisted headers and strip credentials', () => {
    const headers = new Headers({
      accept: 'text/html',
      'accept-language': 'en-US',
      'user-agent': 'TestBrowser',
      authorization: 'Bearer secret',
      cookie: 'next-auth.session-token=secret',
      'x-forwarded-for': '203.0.113.9',
      'x-forwarded-host': 'evil.example',
      'x-real-ip': '203.0.113.9',
      host: 'evil.example',
    })
    const internal = buildInternalFetchHeaders(headers)
    expect(internal.get('accept')).toBe('text/html')
    expect(internal.get('accept-language')).toBe('en-US')
    expect(internal.get('user-agent')).toBe('TestBrowser')
    expect(internal.get('x-csp-hash-fetch')).toBe('1')
    expect(internal.has('authorization')).toBe(false)
    expect(internal.has('cookie')).toBe(false)
    expect(internal.has('x-forwarded-for')).toBe(false)
    expect(internal.has('x-forwarded-host')).toBe(false)
    expect(internal.has('x-real-ip')).toBe(false)
    expect(internal.has('host')).toBe(false)
  })

  it('should omit allowlisted headers that are absent', () => {
    const internal = buildInternalFetchHeaders(new Headers())
    expect(internal.has('accept')).toBe(false)
    expect(internal.get('x-csp-hash-fetch')).toBe('1')
  })
})

describe('checkIsPublicCacheableResponse', () => {
  it('should accept only 200 html responses', () => {
    expect(checkIsPublicCacheableResponse(200, 'text/html; charset=utf-8')).toBe(true)
    expect(checkIsPublicCacheableResponse(404, 'text/html')).toBe(false)
    expect(checkIsPublicCacheableResponse(302, 'text/html')).toBe(false)
    expect(checkIsPublicCacheableResponse(200, 'application/json')).toBe(false)
  })
})

describe('buildPublicResponseHeaders', () => {
  it('should public-cache 200 html, strip set-cookie and set hash csp', () => {
    const origin = new Headers({
      'content-type': 'text/html; charset=utf-8',
      'content-length': '123',
      'content-encoding': 'gzip',
      'set-cookie': 'session=secret; Path=/',
    })
    const headers = buildPublicResponseHeaders(origin, 200, '<script>run()</script>')
    expect(headers.get('cache-control')).toBe(
      'public, s-maxage=60, stale-while-revalidate=3600'
    )
    expect(headers.has('set-cookie')).toBe(false)
    expect(headers.has('content-length')).toBe(false)
    expect(headers.has('content-encoding')).toBe(false)
    expect(headers.get('content-security-policy')).toContain("'sha256-")
  })

  it('should never public-cache non-200 or non-html responses', () => {
    const notFound = buildPublicResponseHeaders(
      new Headers({ 'content-type': 'text/html', 'set-cookie': 'a=b' }),
      404,
      '<p>missing</p>'
    )
    expect(notFound.get('cache-control')).toBe('private, no-store')
    expect(notFound.has('set-cookie')).toBe(false)
    const redirect = buildPublicResponseHeaders(
      new Headers({ location: '/stacks', 'set-cookie': 'a=b' }),
      308,
      null
    )
    expect(redirect.get('cache-control')).toBe('private, no-store')
    expect(redirect.has('set-cookie')).toBe(false)
    expect(redirect.get('location')).toBe('/stacks')
    expect(redirect.get('content-security-policy')).toContain("script-src 'self'")
  })
})

describe('security headers', () => {
  it('should set hsts, coop, corp and an expanded permissions policy', async () => {
    const entries = await nextConfig.headers()
    const all = entries.find((entry) => entry.source === '/:path*')
    const byKey = new Map((all?.headers ?? []).map((header) => [header.key, header.value]))
    expect(byKey.get('Strict-Transport-Security')).toBe(
      'max-age=63072000; includeSubDomains'
    )
    expect(byKey.get('Cross-Origin-Opener-Policy')).toBe('same-origin')
    expect(byKey.get('Cross-Origin-Resource-Policy')).toBe('same-origin')
    const permissions = byKey.get('Permissions-Policy') ?? ''
    for (const feature of [
      'accelerometer=()',
      'autoplay=()',
      'camera=()',
      'display-capture=()',
      'encrypted-media=()',
      'geolocation=()',
      'gyroscope=()',
      'magnetometer=()',
      'microphone=()',
      'midi=()',
      'payment=()',
      'picture-in-picture=()',
      'publickey-credentials-get=()',
      'screen-wake-lock=()',
      'sync-xhr=()',
      'usb=()',
      'xr-spatial-tracking=()',
    ]) {
      expect(permissions).toContain(feature)
    }
  })
})

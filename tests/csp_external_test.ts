import { describe, expect, it } from 'vitest'
import {
  buildHashContentSecurityPolicy,
  buildNonceContentSecurityPolicy,
  checkIsPublicCacheablePath,
  getInlineScriptHashes,
} from 'external/external_csp'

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

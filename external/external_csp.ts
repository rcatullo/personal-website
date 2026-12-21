import { createHash } from 'node:crypto'
import { isDevelopment } from './external_config'

export function buildContentSecurityPolicy(scriptSources: string): string {
  const isDev = isDevelopment()
  return [
    "default-src 'self'",
    `script-src ${scriptSources}${isDev ? " 'unsafe-eval'" : ''} https://va.vercel-scripts.com`,
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://cdn.jsdelivr.net",
    `connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com${isDev ? ' ws:' : ''}`,
    'frame-src https:',
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://accounts.google.com",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ')
}

export function buildNonceContentSecurityPolicy(nonce: string): string {
  return buildContentSecurityPolicy(`'self' 'nonce-${nonce}' 'strict-dynamic'`)
}

export function getInlineScriptHashes(html: string): string[] {
  const hashes = new Set<string>()
  const pattern = /<script(?![^>]*\ssrc=)(?![^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/gi
  Array.from(html.matchAll(pattern)).forEach((match) => {
    if (!match[1]) return
    const digest = createHash('sha256').update(match[1], 'utf8').digest('base64')
    hashes.add(`'sha256-${digest}'`)
  })
  return Array.from(hashes)
}

export function buildHashContentSecurityPolicy(html: string): string {
  const hashes = getInlineScriptHashes(html)
  return buildContentSecurityPolicy(`'self' ${hashes.join(' ')} 'strict-dynamic'`)
}

export function checkIsPublicCacheablePath(pathname: string): boolean {
  if (pathname === '/' || pathname === '/stacks' || pathname === '/projects') {
    return true
  }
  return pathname.startsWith('/stacks/') && !pathname.startsWith('/stacks/new-post')
}

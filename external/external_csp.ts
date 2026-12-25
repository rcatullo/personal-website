import { createHash } from 'node:crypto'
import { isDevelopment } from './external_config'

export const KATEX_CDN_PATH =
  'https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/'

export function buildContentSecurityPolicy(scriptSources: string): string {
  const isDev = isDevelopment()
  return [
    "default-src 'self'",
    `script-src ${scriptSources}${isDev ? " 'unsafe-eval'" : ''} https://va.vercel-scripts.com`,
    `style-src 'self' 'unsafe-inline' ${KATEX_CDN_PATH}`,
    "img-src 'self' data: blob: https:",
    `font-src 'self' data: ${KATEX_CDN_PATH}`,
    `connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com${isDev ? ' ws:' : ''}`,
    'frame-src https://q.uiver.app',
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
  return buildContentSecurityPolicy(`'self' ${hashes.join(' ')}`.trim())
}

export function checkIsPublicCacheablePath(pathname: string): boolean {
  if (pathname === '/' || pathname === '/stacks' || pathname === '/projects') {
    return true
  }
  return pathname.startsWith('/stacks/') && !pathname.startsWith('/stacks/new-post')
}

export const INTERNAL_FETCH_HEADER_NAMES = [
  'accept',
  'accept-language',
  'user-agent',
]

export function buildInternalFetchHeaders(headers: Headers): Headers {
  const internalHeaders = new Headers()
  INTERNAL_FETCH_HEADER_NAMES.forEach((name) => {
    const value = headers.get(name)
    if (value !== null) {
      internalHeaders.set(name, value)
    }
  })
  internalHeaders.set('x-csp-hash-fetch', '1')
  return internalHeaders
}

export function checkIsPublicCacheableResponse(
  status: number,
  contentType: string
): boolean {
  return status === 200 && contentType.toLowerCase().includes('text/html')
}

export function buildPublicResponseHeaders(
  originHeaders: Headers,
  status: number,
  html: string | null
): Headers {
  const responseHeaders = new Headers(originHeaders)
  responseHeaders.delete('content-length')
  responseHeaders.delete('content-encoding')
  responseHeaders.delete('set-cookie')
  const contentType = originHeaders.get('content-type') ?? ''
  responseHeaders.set(
    'Content-Security-Policy',
    buildHashContentSecurityPolicy(html ?? '')
  )
  if (html !== null && checkIsPublicCacheableResponse(status, contentType)) {
    responseHeaders.set(
      'Cache-Control',
      'public, s-maxage=60, stale-while-revalidate=3600'
    )
  } else {
    responseHeaders.set('Cache-Control', 'private, no-store')
  }
  return responseHeaders
}

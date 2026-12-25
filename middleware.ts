import { NextResponse } from 'next/server'
import { getAuthToken } from 'external/external_next_auth_token'
import { getAdminEmail, getNextAuthSecret } from 'external/external_config'
import type { NextRequest } from 'next/server'
import {
  buildInternalFetchHeaders,
  buildNonceContentSecurityPolicy,
  buildPublicResponseHeaders,
  checkIsPublicCacheablePath,
} from 'external/external_csp'

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const isProtectedRoute =
    pathname === '/stacks/new-post' ||
    pathname.startsWith('/stacks/new-post/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')

  if (isProtectedRoute) {
    const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
    const csp = buildNonceContentSecurityPolicy(nonce)
    const adminEmail = getAdminEmail()?.trim().toLowerCase()
    const secret = getNextAuthSecret()
    let tokenEmail: string | null = null
    if (adminEmail && secret) {
      try {
        const token = await getAuthToken(request, secret)
        tokenEmail =
          typeof token?.email === 'string'
            ? token.email.trim().toLowerCase()
            : null
      } catch {
        tokenEmail = null
      }
    }
    if (!adminEmail || tokenEmail !== adminEmail) {
      const signInUrl = new URL('/login', request.url)
      signInUrl.searchParams.set('callbackUrl', `${pathname}${search}`)
      const redirect = NextResponse.redirect(signInUrl)
      redirect.headers.set('Content-Security-Policy', csp)
      redirect.headers.set('Cache-Control', 'private, no-store')
      return redirect
    }
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-nonce', nonce)
    requestHeaders.set('Content-Security-Policy', csp)
    const response = NextResponse.next({
      request: { headers: requestHeaders },
    })
    response.headers.set('Content-Security-Policy', csp)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }

  if (
    checkIsPublicCacheablePath(pathname) &&
    request.method === 'GET' &&
    !request.headers.has('x-csp-hash-fetch')
  ) {
    try {
      const originResponse = await fetch(request.url, {
        headers: buildInternalFetchHeaders(request.headers),
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
      })
      const contentType = originResponse.headers.get('content-type') ?? ''
      if (contentType.toLowerCase().includes('text/html')) {
        const html = await originResponse.text()
        return new NextResponse(html, {
          status: originResponse.status,
          headers: buildPublicResponseHeaders(
            originResponse.headers,
            originResponse.status,
            html
          ),
        })
      }
      const emptyBodyStatuses = [204, 205, 304]
      return new NextResponse(
        emptyBodyStatuses.includes(originResponse.status)
          ? null
          : originResponse.body,
        {
          status: originResponse.status,
          headers: buildPublicResponseHeaders(
            originResponse.headers,
            originResponse.status,
            null
          ),
        }
      )
    } catch {
      const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
      const csp = buildNonceContentSecurityPolicy(nonce)
      const requestHeaders = new Headers(request.headers)
      requestHeaders.set('x-nonce', nonce)
      requestHeaders.set('Content-Security-Policy', csp)
      const response = NextResponse.next({
        request: { headers: requestHeaders },
      })
      response.headers.set('Content-Security-Policy', csp)
      response.headers.set('Cache-Control', 'private, no-store')
      return response
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = buildNonceContentSecurityPolicy(nonce)
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const runtime = 'nodejs'

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|public/).*)',
  ],
}

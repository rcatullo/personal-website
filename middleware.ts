import { NextResponse } from 'next/server'
import { getAuthToken } from 'external/next-auth-token'
import { isDevelopment, nextAuthSecret } from 'external/config'
import type { NextRequest } from 'next/server'

// Content-Security-Policy with a per-request nonce (see next.config.js
// for the other security headers). script-src drops 'unsafe-inline':
// Next.js stamps this nonce onto its bootstrap/hydration scripts when
// it sees the CSP on the request headers, and 'strict-dynamic' lets
// those trusted scripts load further scripts (e.g. Vercel Analytics /
// Speed Insights injecting va.vercel-scripts.com). The explicit host
// allowlist remains as a fallback for browsers without strict-dynamic.
// style-src keeps 'unsafe-inline' (Next/Tailwind inline styles; style
// injection is a much smaller risk than script execution).
// 'unsafe-eval' and ws: are development-only (React Refresh / HMR).
// cdn.jsdelivr.net serves the KaTeX stylesheet (SRI-pinned, see
// external/katex.ts) and its fonts. frame-src https: allows
// sandboxed Quiver embeds; img-src https: allows external post
// images; form-action allows the NextAuth Google sign-in flow.
function buildCsp(nonce: string): string {
  const isDev = isDevelopment()
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''} https://va.vercel-scripts.com`,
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = buildCsp(nonce)

  const protectedRoutes = [
    '/stacks/new-post',
    '/stacks/new-post/'
  ]

  const isProtectedRoute = protectedRoutes.some(route =>
    pathname.startsWith(route)
  )

  if (isProtectedRoute) {
    const token = await getAuthToken(request, nextAuthSecret())

    if (!token) {
      const signInUrl = new URL('/', request.url)
      signInUrl.searchParams.set('callbackUrl', encodeURI(request.url))
      const redirect = NextResponse.redirect(signInUrl)
      redirect.headers.set('Content-Security-Policy', csp)
      return redirect
    }
  }

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  // Next.js reads the nonce from the CSP on the *request* headers and
  // applies it to its own script tags during rendering.
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes; they get a static CSP from next.config.js)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!api|_next/static|_next/image|favicon.ico|public/).*)',
  ],
}

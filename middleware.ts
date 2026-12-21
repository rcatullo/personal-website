import { NextResponse } from 'next/server'
import { getAuthToken } from 'external/external_next_auth_token'
import { getNextAuthSecret } from 'external/external_config'
import type { NextRequest } from 'next/server'
import { buildContentSecurityPolicy } from 'external/external_csp'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = buildContentSecurityPolicy(nonce)

  const protectedRoutes = [
    '/stacks/new-post',
    '/stacks/new-post/'
  ]

  const isProtectedRoute = protectedRoutes.some(route =>
    pathname.startsWith(route)
  )

  if (isProtectedRoute) {
    const token = await getAuthToken(request, getNextAuthSecret())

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

  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  matcher: [

    '/((?!api|_next/static|_next/image|favicon.ico|public/).*)',
  ],
}

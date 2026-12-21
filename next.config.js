// @ts-check

const isDev = process.env.NODE_ENV === 'development'

// Content-Security-Policy notes:
// - Next.js App Router injects inline bootstrap/hydration scripts and
//   inline styles, so script-src/style-src need 'unsafe-inline' unless
//   we plumb per-request nonces through middleware. Pragmatic tradeoff:
//   keep 'unsafe-inline', but lock down everything else (no external
//   script hosts except Vercel Analytics, object-src 'none',
//   base-uri 'self', frame-ancestors 'self'). MDX content is already
//   compiled with blockJS, so inline-script risk from post content is
//   limited.
// - 'unsafe-eval' and ws: are development-only (React Refresh / HMR);
//   production gets neither.
// - cdn.jsdelivr.net serves the KaTeX stylesheet (with SRI) and its
//   font files.
// - va.vercel-scripts.com serves Vercel Analytics / Speed Insights;
//   they report to vitals.vercel-insights.com.
// - frame-src https: allows Quiver diagram embeds (<Quiver src=...> in
//   post content, typically q.uiver.app) without hardcoding one host;
//   the iframe itself is sandboxed in app/components/mdx.tsx.
// - img-src allows https: so posts can embed externally hosted images;
//   next/image optimization itself is same-origin.
// - form-action allows accounts.google.com for the NextAuth Google
//   sign-in redirect flow.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://va.vercel-scripts.com`,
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

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
  // Belt-and-braces alongside CSP frame-ancestors for older browsers.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['next-mdx-remote'],
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ]
  },
}

module.exports = nextConfig

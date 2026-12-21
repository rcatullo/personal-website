import './global.css'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import { Navbar } from './components/nav'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/next'
import Footer from './components/footer'
import { baseUrl } from './sitemap'
import AuthProvider from "./components/auth/nextauth-session-provider";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: 'Ryan Catullo',
    template: '%s | Ryan Catullo',
  },
  description: 'My personal website.',
  openGraph: {
    title: 'Ryan Catullo',
    description: 'My personal website.',
    url: baseUrl,
    siteName: 'Ryan Catullo',
    locale: 'en_US',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

const cx = (...classes) => classes.filter(Boolean).join(' ')

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Reading headers() opts every page into dynamic rendering, which
  // the per-request CSP nonce (middleware.ts) requires: statically
  // prerendered HTML would carry script tags without a matching
  // nonce and the browser would block them. Next.js stamps the nonce
  // onto its own scripts automatically; pages with inline scripts
  // read x-nonce themselves. Cost is small here: /, /stacks,
  // /stacks/[slug] and the editor already use revalidate = 0; only
  // /projects was fully static.
  await headers()
  return (
    <html
      lang="en"
      className={cx(
        'text-black bg-white dark:text-white dark:bg-black',
        GeistSans.variable,
        GeistMono.variable
      )}
    >
      <body className="antialiased max-w-xl mx-4 mt-8 lg:mx-auto">
        <main className="flex-auto min-w-0 mt-6 flex flex-col px-2 md:px-0">
        <AuthProvider>
          <Navbar />
          {children}
          <Footer />
          <Analytics />
          <SpeedInsights />
        </AuthProvider>
        </main>
      </body>
    </html>
  )
}

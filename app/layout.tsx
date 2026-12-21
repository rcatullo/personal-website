import './global.css'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { sansFont, monoFont } from 'external/fonts'
import { Navbar } from './components/nav'
import { AnalyticsScripts } from 'external/analytics'
import Footer from './components/footer'
import { baseUrl } from './sitemap'
import { AuthProvider } from "external/next-auth-client";
import { ToastViewport } from "external/toast";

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
        'text-ink bg-surface dark:text-ink-inverse dark:bg-surface-inverse',
        sansFont.variable,
        monoFont.variable
      )}
    >
      <body className="antialiased max-w-xl mx-4 mt-8 lg:mx-auto">
        <main className="flex-auto min-w-0 mt-6 flex flex-col px-2 md:px-0">
        <AuthProvider>
          <Navbar />
          {children}
          <Footer />
          <AnalyticsScripts />
          <ToastViewport />
        </AuthProvider>
        </main>
      </body>
    </html>
  )
}

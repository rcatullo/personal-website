import './global_styles.css'
import type { Metadata } from 'next'
import { sansFont, monoFont } from 'external/external_fonts'
import { Navbar } from './components/nav_component'
import { AnalyticsScripts } from 'external/external_analytics'
import Footer from './components/footer_component'
import { baseUrl } from './sitemap'
import { AuthProvider } from "external/external_next_auth_client";
import { ToastViewport } from "external/external_toast";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: 'Ryan Catullo',
    template: '%s | Ryan Catullo',
  },
  description: 'My personal website.',
  alternates: {
    types: {
      'application/rss+xml': [{ url: '/rss.xml', title: 'Ryan Catullo' }],
    },
  },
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {

  return (
    <html
      lang="en"
      className={`text-ink bg-surface dark:text-ink-inverse dark:bg-surface-inverse ${sansFont.variable} ${monoFont.variable}`}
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

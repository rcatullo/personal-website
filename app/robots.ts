import { baseUrl } from 'app/sitemap'

export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        disallow: ['/login', '/admin', '/api/', '/stacks/new-post'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}

import { listPublishedPosts } from 'services/post_service'

export const dynamic = 'force-dynamic'

export const baseUrl = 'https://rcatullo.com'

export default async function sitemap() {
  let blogs = (await listPublishedPosts()).map((post) => ({
    url: `${baseUrl}/stacks/${post.slug}`,
    lastModified: post.created_at,
  }))

  let routes = ['', '/projects', '/career', '/stacks'].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString().split('T')[0],
  }))

  return [...routes, ...blogs]
}

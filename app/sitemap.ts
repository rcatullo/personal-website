import { buildSitemapEntries } from 'services/feed_service'
import { listPublishedPosts } from 'services/post_service'

export const dynamic = 'force-dynamic'

export const baseUrl = 'https://rcatullo.com'

export default async function sitemap() {
  return buildSitemapEntries(
    await listPublishedPosts(),
    baseUrl,
    new Date().toISOString().split('T')[0]
  )
}

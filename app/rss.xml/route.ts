import { baseUrl } from 'app/sitemap';
import { getRssFeed } from 'services/feed_service';

export const dynamic = 'force-dynamic';

export async function GET() {
  return new Response(await getRssFeed(baseUrl), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control':
        'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}

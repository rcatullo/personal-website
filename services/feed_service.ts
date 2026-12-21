import { extractPostDescription } from './post_metadata_service';
import { listPublishedPosts, readPublishedPostBySlug } from './post_service';
import type { PostSummary } from './post_service';

export interface FeedItem {
  title: string;
  slug: string;
  published_at: string;
  description: string;
}

export function formatXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildFeedEntryXml(item: FeedItem, baseUrl: string): string {
  const link = `${baseUrl}/stacks/${item.slug}`;
  return [
    '<item>',
    `<title>${formatXml(item.title)}</title>`,
    `<link>${formatXml(link)}</link>`,
    `<guid isPermaLink="true">${formatXml(link)}</guid>`,
    `<pubDate>${new Date(item.published_at).toUTCString()}</pubDate>`,
    `<description>${formatXml(item.description)}</description>`,
    '</item>',
  ].join('');
}

export function buildRssFeed(items: FeedItem[], baseUrl: string): string {
  const lastBuildDate =
    items.length > 0
      ? new Date(items[0].published_at).toUTCString()
      : new Date(0).toUTCString();
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '<channel>',
    '<title>Ryan Catullo</title>',
    `<link>${formatXml(baseUrl)}</link>`,
    '<description>Posts from Ryan Catullo.</description>',
    '<language>en-us</language>',
    `<lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    `<atom:link href="${formatXml(baseUrl)}/rss.xml" rel="self" type="application/rss+xml"/>`,
    ...items.map((item) => buildFeedEntryXml(item, baseUrl)),
    '</channel>',
    '</rss>',
  ].join('');
}

export async function listFeedItems(): Promise<FeedItem[]> {
  const posts = await listPublishedPosts();
  return Promise.all(
    posts.map(async (post) => {
      const detail = await readPublishedPostBySlug(post.slug);
      return {
        title: post.title,
        slug: post.slug,
        published_at: post.published_at,
        description: extractPostDescription(detail.content),
      };
    })
  );
}

export async function getRssFeed(baseUrl: string): Promise<string> {
  return buildRssFeed(await listFeedItems(), baseUrl);
}

export function buildSitemapEntries(
  posts: PostSummary[],
  baseUrl: string,
  today: string
) {
  const routes = ['', '/projects', '/career', '/stacks', '/contact'].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: today,
  }));
  const blogs = posts
    .filter((post) => post.published)
    .map((post) => ({
      url: `${baseUrl}/stacks/${post.slug}`,
      lastModified: post.updated_at,
    }));
  return [...routes, ...blogs];
}

import { describe, expect, it } from 'vitest';
import {
  buildFeedEntryXml,
  buildRssFeed,
  buildSitemapEntries,
  formatXml,
} from 'services/feed_service';
import type { PostSummary } from 'services/post_service';

const baseUrl = 'https://rcatullo.com';
const item = {
  title: 'A & B <C>',
  slug: 'a-b',
  published_at: '2026-12-20T12:00:00.000Z',
  description: 'Quotes "here" & <tags>',
};

export function buildSummary(published: boolean, slug: string): PostSummary {
  return {
    id: 1,
    title: slug,
    slug,
    published,
    published_at: '2026-12-20T12:00:00.000Z',
    created_at: '2026-12-19T12:00:00.000Z',
    updated_at: '2026-12-20T12:00:00.000Z',
    version: 1,
    slug_manual: true,
  };
}

describe('formatXml', () => {
  it('should escape all xml special characters', () => {
    expect(formatXml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&apos;');
  });
});

describe('buildFeedEntryXml', () => {
  it('should include escaped title link date and description', () => {
    const xml = buildFeedEntryXml(item, baseUrl);
    expect(xml).toContain('<title>A &amp; B &lt;C&gt;</title>');
    expect(xml).toContain('<link>https://rcatullo.com/stacks/a-b</link>');
    expect(xml).toContain('<pubDate>Sun, 20 Dec 2026 12:00:00 GMT</pubDate>');
    expect(xml).toContain('Quotes &quot;here&quot; &amp; &lt;tags&gt;');
  });
});

describe('buildRssFeed', () => {
  it('should build a channel with self link and items', () => {
    const xml = buildRssFeed([item], baseUrl);
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('href="https://rcatullo.com/rss.xml" rel="self"');
    expect(xml).toContain('<item>');
  });

  it('should build an empty channel without items', () => {
    const xml = buildRssFeed([], baseUrl);
    expect(xml).not.toContain('<item>');
    expect(xml).toContain('<lastBuildDate>Thu, 01 Jan 1970');
  });
});

describe('buildSitemapEntries', () => {
  it('should include static routes and published posts only', () => {
    const entries = buildSitemapEntries(
      [buildSummary(true, 'live'), buildSummary(false, 'draft')],
      baseUrl,
      '2026-12-20'
    );
    const urls = entries.map((entry) => entry.url);
    expect(urls).toEqual([
      'https://rcatullo.com',
      'https://rcatullo.com/projects',
      'https://rcatullo.com/career',
      'https://rcatullo.com/stacks',
      'https://rcatullo.com/contact',
      'https://rcatullo.com/stacks/live',
    ]);
    expect(urls.some((url) => url.includes('login'))).toBe(false);
    expect(urls.some((url) => url.includes('admin'))).toBe(false);
    expect(urls.some((url) => url.includes('draft'))).toBe(false);
  });
});

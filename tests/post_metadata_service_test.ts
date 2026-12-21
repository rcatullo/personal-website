import { describe, expect, it } from 'vitest';
import {
  buildPostMetadata,
  extractPostDescription,
} from 'services/post_metadata_service';
import type { PostDetail } from 'services/post_service';

const post: PostDetail = {
  id: 1,
  title: 'Hello World',
  slug: 'hello-world',
  published: true,
  published_at: '2025-09-03T00:00:00.000Z',
  created_at: '2025-09-01T00:00:00.000Z',
  updated_at: '2025-09-04T00:00:00.000Z',
  version: 2,
  slug_manual: false,
  content: '# Heading\n\nFirst *paragraph* with a [link](https://example.com) and $x^2$ math.\n\nSecond paragraph.',
};

describe('extractPostDescription', () => {
  it('should use the first paragraph as plain text', () => {
    expect(extractPostDescription(post.content)).toBe(
      'First paragraph with a link and math. Second paragraph.'
    );
  });

  it('should strip frontmatter, code fences, images and html', () => {
    const content =
      '---\ntitle: Hidden\n---\n\n```js\nconst secret = 1;\n```\n\n![alt](img.png)\n\nReal <strong>text</strong> here.';
    expect(extractPostDescription(content)).toBe('Real text here.');
  });

  it('should truncate long descriptions at a word boundary', () => {
    const description = extractPostDescription('word '.repeat(100));
    expect(description.length).toBeLessThanOrEqual(161);
    expect(description.endsWith('…')).toBe(true);
  });

  it('should return an empty string for content with no prose', () => {
    expect(extractPostDescription('# Only a heading\n\n```\ncode\n```')).toBe('');
  });
});

describe('buildPostMetadata', () => {
  it('should build title, description and canonical url from the post', () => {
    const metadata = buildPostMetadata(post, 'https://rcatullo.com');
    expect(metadata.title).toBe('Hello World');
    expect(metadata.description).toContain('First paragraph');
    expect(metadata.alternates?.canonical).toBe(
      'https://rcatullo.com/stacks/hello-world'
    );
  });

  it('should build OpenGraph article metadata with published time', () => {
    const metadata = buildPostMetadata(post, 'https://rcatullo.com');
    expect(metadata.openGraph).toMatchObject({
      title: 'Hello World',
      url: 'https://rcatullo.com/stacks/hello-world',
      type: 'article',
      publishedTime: '2025-09-03T00:00:00.000Z',
      modifiedTime: '2025-09-04T00:00:00.000Z',
    });
  });

  it('should build a Twitter summary card', () => {
    const metadata = buildPostMetadata(post, 'https://rcatullo.com');
    expect(metadata.twitter).toMatchObject({
      card: 'summary',
      title: 'Hello World',
    });
  });
});

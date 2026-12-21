import type { Metadata } from 'next';
import type { PostDetail } from './post_service';

export const MAX_DESCRIPTION_LENGTH = 160;

export function extractPostDescription(content: string): string {
  const withoutFrontmatter = content.replace(/^---\n[\s\S]*?\n---\n/, '');
  const withoutCode = withoutFrontmatter.replace(/```[\s\S]*?```/g, ' ');
  const paragraphs = withoutCode
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .replace(/^#{1,6}\s+.*$/gm, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\$\$[\s\S]*?\$\$/g, ' ')
        .replace(/\$[^$\n]*\$/g, ' ')
        .replace(/[*_`~>#]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((block) => block.length > 0);
  let description = '';
  for (const paragraph of paragraphs) {
    description = description ? `${description} ${paragraph}` : paragraph;
    if (description.length >= MAX_DESCRIPTION_LENGTH) {
      break;
    }
  }
  if (description.length <= MAX_DESCRIPTION_LENGTH) {
    return description;
  }
  const truncated = description.slice(0, MAX_DESCRIPTION_LENGTH);
  const lastSpace = truncated.lastIndexOf(' ');
  return `${truncated.slice(0, lastSpace > 0 ? lastSpace : MAX_DESCRIPTION_LENGTH).trim()}…`;
}

export function buildPostMetadata(post: PostDetail, baseUrl: string): Metadata {
  const description = extractPostDescription(post.content);
  const url = `${baseUrl}/stacks/${post.slug}`;
  return {
    title: post.title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: post.title,
      description,
      url,
      siteName: 'Ryan Catullo',
      locale: 'en_US',
      type: 'article',
      publishedTime: post.published_at,
      modifiedTime: post.updated_at,
      authors: ['Ryan Catullo'],
    },
    twitter: {
      card: 'summary',
      title: post.title,
      description,
    },
  };
}

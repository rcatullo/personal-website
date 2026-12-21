import nock from 'nock';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createInitialPostsList,
  fetchPosts,
  loadPostsList,
  paginate,
  type PostListItem,
} from 'services/posts_list_service';

const origin = 'http://localhost:3000';

export function buildPost(id: number, publishedAt: string): PostListItem {
  return {
    id,
    title: `Post ${id}`,
    slug: `post-${id}`,
    published_at: publishedAt,
    updated_at: publishedAt,
  };
}

afterEach(() => {
  nock.cleanAll();
});

describe('paginate', () => {
  it('should sort newest first and return the first page', () => {
    const posts = [
      buildPost(1, '2026-01-01T00:00:00.000Z'),
      buildPost(2, '2026-02-01T00:00:00.000Z'),
    ];
    const page = paginate(posts, 1);
    expect(page.paginatedPosts.map((post) => post.id)).toEqual([2, 1]);
    expect(page.currentPage).toBe(1);
    expect(page.totalPages).toBe(1);
  });

  it('should return ten posts per page', () => {
    const posts = Array.from({ length: 25 }, (_, index) =>
      buildPost(index + 1, `2026-01-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`)
    );
    const page = paginate(posts, 3);
    expect(page.paginatedPosts).toHaveLength(5);
    expect(page.totalPages).toBe(3);
  });
});

describe('createInitialPostsList', () => {
  it('should start on page one with no drafts', () => {
    const state = createInitialPostsList([
      buildPost(1, '2026-01-01T00:00:00.000Z'),
    ]);
    expect(state.currentPage).toBe(1);
    expect(state.drafts).toEqual([]);
    expect(state.posts).toHaveLength(1);
  });
});

describe('fetchPosts', () => {
  it('should return the data array', async () => {
    nock(origin)
      .get('/api/posts')
      .reply(200, { success: true, data: [buildPost(1, '2026-01-01T00:00:00.000Z')] });
    const posts = await fetchPosts('');
    expect(posts.map((post) => post.id)).toEqual([1]);
  });

  it('should throw when the response is not ok', async () => {
    nock(origin).get('/api/posts').reply(500, {});
    await expect(fetchPosts('')).rejects.toThrow('Failed to fetch posts: 500');
  });
});

describe('loadPostsList', () => {
  it('should load only published posts when signed out', async () => {
    nock(origin)
      .get('/api/posts')
      .reply(200, { success: true, data: [buildPost(1, '2026-01-01T00:00:00.000Z')] });
    const state = await loadPostsList(false);
    expect(state.posts).toHaveLength(1);
    expect(state.drafts).toEqual([]);
    expect(nock.pendingMocks()).toEqual([]);
  });

  it('should also load drafts when signed in', async () => {
    nock(origin)
      .get('/api/posts')
      .reply(200, { success: true, data: [buildPost(1, '2026-01-01T00:00:00.000Z')] });
    nock(origin)
      .get('/api/posts')
      .query({ published: 'false' })
      .reply(200, { success: true, data: [buildPost(2, '2026-01-02T00:00:00.000Z')] });
    const state = await loadPostsList(true);
    expect(state.drafts.map((post) => post.id)).toEqual([2]);
  });

  it('should empty the posts when loading fails', async () => {
    nock(origin).get('/api/posts').reply(500, {});
    const state = await loadPostsList(false);
    expect(state.posts).toEqual([]);
    expect(state.totalPages).toBe(0);
  });
});

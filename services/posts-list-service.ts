import { notifyError } from 'external/toast';
import type { PostsListState } from 'state/posts-list/actions';

// Posts-list service (client): ALL list logic lives here — fetching
// published posts and (for the signed-in admin) drafts, sorting,
// and pagination math. Components only render and dispatch;
// actions/reducers are dumb and carry finished values.

export interface PostListItem {
  id: number;
  title: string;
  slug: string;
  published_at: string;
  updated_at: string;
}

const POSTS_PER_PAGE = 10;

/** Sort newest-first and slice out one page. */
export function paginate(
  posts: PostListItem[],
  page: number
): Pick<PostsListState, 'currentPage' | 'paginatedPosts' | 'totalPages'> {
  const sortedPosts = [...posts].sort(
    (a, b) =>
      new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
  );
  return {
    currentPage: page,
    paginatedPosts: sortedPosts.slice(
      (page - 1) * POSTS_PER_PAGE,
      page * POSTS_PER_PAGE
    ),
    totalPages: Math.ceil(sortedPosts.length / POSTS_PER_PAGE),
  };
}

/** Initial list state from server-rendered posts, page 1, no drafts. */
export function initialPostsList(posts: PostListItem[]): PostsListState {
  return {
    posts,
    drafts: [],
    ...paginate(posts, 1),
  };
}

async function fetchPosts(query: string): Promise<PostListItem[]> {
  const res = await fetch(`/api/posts${query}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch posts: ${res.status}`);
  }
  const { data } = await res.json();
  return data as PostListItem[];
}

/**
 * Refresh the list from the API: published posts always, drafts
 * only when signed in (the route enforces admin-only for drafts).
 * A failed fetch empties that section and toasts. Always lands on
 * page 1, matching the previous reset-on-posts-change behavior.
 */
export async function loadPostsList(
  isSignedIn: boolean
): Promise<PostsListState> {
  let posts: PostListItem[] = [];
  try {
    posts = await fetchPosts('');
  } catch {
    notifyError('Failed to load posts');
    posts = [];
  }

  let drafts: PostListItem[] = [];
  if (isSignedIn) {
    try {
      drafts = await fetchPosts('?published=false');
    } catch {
      notifyError('Failed to load drafts');
      drafts = [];
    }
  }

  return {
    posts,
    drafts,
    ...paginate(posts, 1),
  };
}

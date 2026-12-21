import { notifyError } from 'external/external_toast';
import { writeError } from 'external/external_logger';
import type { PostsListState } from 'state/posts_list_state_actions';

export interface PostListItem {
  id: number;
  title: string;
  slug: string;
  published_at: string;
  updated_at: string;
}

const POSTS_PER_PAGE = 10;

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

export function createInitialPostsList(posts: PostListItem[]): PostsListState {
  return {
    posts,
    drafts: [],
    ...paginate(posts, 1),
  };
}

export async function fetchPosts(query: string): Promise<PostListItem[]> {
  const res = await fetch(`${window.location.origin}/api/posts${query}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch posts: ${res.status}`);
  }
  const { data } = await res.json();
  return data as PostListItem[];
}

export async function loadPostsList(
  isSignedIn: boolean
): Promise<PostsListState> {
  let posts: PostListItem[] = [];
  try {
    posts = await fetchPosts('');
  } catch (error) {
    writeError('posts_list_load_failed', error);
    notifyError('Failed to load posts');
    posts = [];
  }

  let drafts: PostListItem[] = [];
  if (isSignedIn) {
    try {
      drafts = await fetchPosts('?published=false');
    } catch (error) {
      writeError('drafts_list_load_failed', error);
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

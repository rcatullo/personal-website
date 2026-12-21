import type { PostListItem } from 'services/posts-list-service';

// Dumb action creators: each returns { type, payload } and nothing
// else. Sorting/pagination math happens in
// services/posts-list-service.ts; payloads arrive finished.

export interface PostsListState {
  posts: PostListItem[];
  drafts: PostListItem[];
  currentPage: number;
  paginatedPosts: PostListItem[];
  totalPages: number;
}

export type PostsListAction =
  | { type: 'setList'; payload: PostsListState }
  | {
      type: 'setPage';
      payload: {
        currentPage: number;
        paginatedPosts: PostListItem[];
        totalPages: number;
      };
    };

export const setList = (payload: PostsListState): PostsListAction => ({
  type: 'setList',
  payload,
});

export const setPage = (
  payload: Extract<PostsListAction, { type: 'setPage' }>['payload']
): PostsListAction => ({
  type: 'setPage',
  payload,
});

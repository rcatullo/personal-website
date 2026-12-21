import type { PostListItem } from 'services/posts_list_service';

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

export const SET_LIST = 'SET_LIST';
export const SET_PAGE = 'SET_PAGE';

import type { PostListItem } from 'services/posts_list_service';

export interface PostsListState {
  posts: PostListItem[];
  drafts: PostListItem[];
  currentPage: number;
  paginatedPosts: PostListItem[];
  totalPages: number;
}

export type PostsListAction =
  | { type: typeof SET_LIST; payload: PostsListState }
  | {
      type: typeof SET_PAGE;
      payload: {
        currentPage: number;
        paginatedPosts: PostListItem[];
        totalPages: number;
      };
    };

export const setList = (payload: PostsListState): PostsListAction => ({
  type: SET_LIST,
  payload,
});

export const setPage = (
  payload: Extract<PostsListAction, { type: typeof SET_PAGE }>['payload']
): PostsListAction => ({
  type: SET_PAGE,
  payload,
});

export default {
  setList,
  setPage,
};

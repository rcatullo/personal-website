import { SET_LIST, SET_PAGE } from 'app/actions/posts_list_actions';
import type {
  PostsListAction,
  PostsListState,
} from 'app/actions/posts_list_actions';

export function reducePostsListState(
  state: PostsListState,
  action: PostsListAction
): PostsListState {
  switch (action.type) {
    case SET_LIST:
      return {
        posts: action.payload.posts,
        drafts: action.payload.drafts,
        currentPage: action.payload.currentPage,
        paginatedPosts: action.payload.paginatedPosts,
        totalPages: action.payload.totalPages,
      };
    case SET_PAGE:
      return {
        ...state,
        currentPage: action.payload.currentPage,
        paginatedPosts: action.payload.paginatedPosts,
        totalPages: action.payload.totalPages,
      };
  }
}

export default reducePostsListState;

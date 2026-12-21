import type { PostsListAction, PostsListState } from './posts_list_state_actions';

export function reducePostsListState(
  state: PostsListState,
  action: PostsListAction
): PostsListState {
  switch (action.type) {
    case 'setList':
      return {
        posts: action.payload.posts,
        drafts: action.payload.drafts,
        currentPage: action.payload.currentPage,
        paginatedPosts: action.payload.paginatedPosts,
        totalPages: action.payload.totalPages,
      };
    case 'setPage':
      return {
        ...state,
        currentPage: action.payload.currentPage,
        paginatedPosts: action.payload.paginatedPosts,
        totalPages: action.payload.totalPages,
      };
  }
}

import type { PostsListAction, PostsListState } from './actions';

// Strictly dumb reducer: assigns payload fields to state, nothing
// else. No computation — paginatedPosts/totalPages arrive finished
// from services/posts-list-service.ts.

export function postsListReducer(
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

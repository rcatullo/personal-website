'use client';
import Link from 'next/link'
import { useEffect, useReducer } from 'react';
import { useSession } from "external/external_next_auth_client"
import Pagination from './ui/ui_pagination';
import { PostListRow } from './ui/ui_post_list_row';
import * as postsListService from 'services/posts_list_service';
import type { PostListItem } from 'services/posts_list_service';
import { setList, setPage } from 'app/actions/posts_list_actions';
import { reducePostsListState } from 'app/reducers/posts_list_reducer';

export default function Posts({ params }: { params: PostListItem[] }) {
  const [state, dispatch] = useReducer(
    reducePostsListState,
    postsListService.createInitialPostsList(params)
  );
  const { data: session } = useSession();
  const { drafts, paginatedPosts, currentPage, totalPages } = state;

  useEffect(() => {
    postsListService.loadPostsList(!!session).then((list) => {
      dispatch(setList(list));
    });
  }, [session]);

  return (
    <div>
      {session && drafts.length > 0 && (
        <>
          <div className="flex items-center space-x-2 mt-8 mb-4">
            <svg className="w-5 h-5 text-faint" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            <h2 className="text-lg font-semibold text-strong dark:text-strong-on-dark">Drafts</h2>
          </div>
          {drafts.map((draft) => (
            <PostListRow key={draft.slug} href={`/stacks/new-post/${draft.id}`} date={draft.updated_at} title={draft.title} />
          ))}
          <hr className="my-6 border-line dark:border-line-on-dark" />
        </>
      )}
      {paginatedPosts.map((post) => (
        <PostListRow key={post.slug} href={`/stacks/${post.slug}`} date={post.published_at} title={post.title} />
      ))}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={(page) => dispatch(setPage(postsListService.paginate(state.posts, page)))}
      />
    </div>
  )
}

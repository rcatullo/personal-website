'use client';
import Link from 'next/link'
import { formatDate } from 'app/utils/utils'
import { useEffect, useReducer } from 'react';
import { useSession } from "external/next-auth-client"
import Pagination from './ui/pagination';
import * as postsListService from 'services/posts-list-service';
import type { PostListItem } from 'services/posts-list-service';
import { setList, setPage } from 'state/posts-list/actions';
import { postsListReducer } from 'state/posts-list/reducer';

// Render + dispatch only: fetching, sorting, and pagination math
// live in services/posts-list-service.ts; state in the dumb
// posts-list reducer.
export default function Posts({ params }: { params: PostListItem[] }) {
  const [state, dispatch] = useReducer(
    postsListReducer,
    postsListService.initialPostsList(params)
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
            <Link
              key={draft.slug}
              className="flex flex-col space-y-1 mb-4"
              href={`/stacks/new-post/${draft.id}`}
            >
              <div className="w-full flex flex-col md:flex-row space-x-0 md:space-x-2">
                <p className="text-muted dark:text-muted-on-dark w-[100px] tabular-nums">
                  {formatDate(draft.updated_at, false)}
                </p>
                <p className="text-strong dark:text-strong-on-dark tracking-tight">
                  {draft.title}
                </p>
              </div>
            </Link>
          ))}
          <hr className="my-6 border-line dark:border-line-on-dark" />
        </>
      )}
      {paginatedPosts.map((post) => (
        <Link
          key={post.slug}
          className="flex flex-col space-y-1 mb-4"
          href={`/stacks/${post.slug}`}
        >
          <div className="w-full flex flex-col md:flex-row space-x-0 md:space-x-2">
            <p className="text-muted dark:text-muted-on-dark w-[100px] tabular-nums">
              {formatDate(post.published_at, false)}
            </p>
            <p className="text-strong dark:text-strong-on-dark tracking-tight">
              {post.title}
            </p>
          </div>
        </Link>
      ))}
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={(page) => dispatch(setPage(postsListService.paginate(state.posts, page)))}
      />
    </div>
  )
}

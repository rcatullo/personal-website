import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isAdminRequest, requireAdmin } from 'app/utils/auth';
import { getContentById, getDrafts, getPostById, getPosts } from 'app/utils/db/get-utils';
import { insertContent, insertPost, validate } from 'app/utils/db/post-utils';
import { updatePost, updateContent } from 'app/utils/db/put-utils';
import { deletePost, validateDeleteRequest } from 'app/utils/db/delete-utils';
import { Post, fullPost } from 'app/utils/db/types';

// Middleware excludes /api routes, so every handler here verifies the
// signed-in admin itself (see app/utils/auth.ts). Published posts stay
// publicly readable; creating/editing/deleting and reading drafts do not.

export async function POST(req: NextRequest) {
  const unauthorized = await requireAdmin(req);
  if (unauthorized) return unauthorized;

  try {
    const input = await req.json();
    validate(input);

    const { title, content, published } = input;
    const post: Post = await fullPost({ partial: { title, published } });
    const data = await insertPost(post);
    await insertContent(data.id, content);

    return NextResponse.json(
      { success: true, data },
      { status: 201 }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
    console.error('Error creating post:', error);

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: error instanceof Error && error.message.includes('Failed to create') ? 400 : 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const unauthorized = await requireAdmin(req);
  if (unauthorized) return unauthorized;

  try {
    const { id, title, content, published } = await req.json();
    const update: Post = await fullPost({ partial: { id, title, published } });
    const data = await updatePost(update);
    await updateContent(id, content);

    return NextResponse.json(
      { success: true, data},
      { status: 200 }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
    console.error('Error updating post:', error);

    const statusCode = error instanceof Error && error.message.includes('Failed to fetch post')
      ? 404
      : error instanceof Error && error.message.includes('Failed to update')
        ? 400
        : 500;

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: statusCode }
    );
  }
}


export async function DELETE(req: NextRequest) {
  const unauthorized = await requireAdmin(req);
  if (unauthorized) return unauthorized;

  try {
    const { id } = await req.json();

    validateDeleteRequest(id);

    await deletePost(id);

    return NextResponse.json(
      { success: true },
      { status: 200 }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
    console.error('Error deleting post:', error);

    const statusCode = errorMessage.includes('not found') ? 404 : 500;

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: statusCode }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    // Draft listing for the signed-in admin (previously fetched client-side
    // with the anon key, which exposed drafts to anyone).
    if (searchParams.get('drafts') === 'true') {
      const unauthorized = await requireAdmin(req);
      if (unauthorized) return unauthorized;

      const drafts = await getDrafts();
      return NextResponse.json(
        { success: true, data: drafts },
        { status: 200 }
      );
    }

    if (!searchParams.has('id')) {
      // Public list of published posts (used by the client-side Posts
      // component, which can no longer query the database directly).
      const posts = await getPosts();
      return NextResponse.json(
        { success: true, data: posts },
        { status: 200 }
      );
    }

    const id = Number(searchParams.get('id'));

    if (!id || isNaN(id)) {
      throw new Error('Post ID is required and must be a number');
    }

    let post: Post;
    try {
      post = await getPostById(id);
    } catch {
      return NextResponse.json(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    // Unpublished posts are admin-only. Return 404 (not 401) so the
    // response doesn't confirm that a draft with this ID exists.
    if (!post.published && !(await isAdminRequest(req))) {
      return NextResponse.json(
        { success: false, error: 'Post not found' },
        { status: 404 }
      );
    }

    const content = await getContentById(id);

    return NextResponse.json(
      { success: true, data: { ...post, content } },
      { status: 200 }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
    console.error('Error fetching post:', error);

    const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: statusCode }
    );
  }
}

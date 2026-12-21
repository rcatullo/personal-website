import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { isAdminRequest, requireAdmin } from 'app/utils/auth';
import { getContentById, getDrafts, getPostById, getPosts } from 'app/utils/db/get-utils';
import { insertContent, insertPost } from 'app/utils/db/post-utils';
import { updatePost, updateContent } from 'app/utils/db/put-utils';
import { deletePost } from 'app/utils/db/delete-utils';
import { Post, fullPost } from 'app/utils/db/types';
import {
  MAX_BODY_BYTES,
  ValidationError,
  validateId,
  validatePostInput,
} from 'app/utils/validation';
import { MUTATION_LIMIT, checkRateLimit, clientIp } from 'app/utils/rate-limit';

// Middleware excludes /api routes, so every handler here verifies the
// signed-in admin itself (see app/utils/auth.ts). Published posts stay
// publicly readable; creating/editing/deleting and reading drafts do not.
//
// Error responses never echo raw database/internal error messages:
// validation failures return their (safe) message with 400, everything
// else is logged server-side and answered with a generic error.

function errorResponse(error: unknown, context: string): NextResponse {
  if (error instanceof ValidationError) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 400 }
    );
  }
  console.error(context, error);
  const notFound =
    error instanceof Error && error.message.includes('not found');
  return NextResponse.json(
    { success: false, error: notFound ? 'Post not found' : 'Internal server error' },
    { status: notFound ? 404 : 500 }
  );
}

/** 429 response if this IP is over the mutation limit, else null. */
function rateLimited(req: NextRequest): NextResponse | null {
  const { allowed, retryAfterSeconds } = checkRateLimit(
    `posts-mutation:${clientIp(req)}`,
    MUTATION_LIMIT.limit,
    MUTATION_LIMIT.windowMs
  );
  if (allowed) return null;
  return NextResponse.json(
    { success: false, error: 'Too many requests' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  );
}

/**
 * Read and parse a JSON body with a hard size cap. The Content-Length
 * check rejects oversized bodies up front; the text-length check
 * covers chunked/absent headers.
 */
async function readJsonBody(req: NextRequest): Promise<unknown> {
  const declared = Number(req.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    throw new ValidationError('Request body too large');
  }
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new ValidationError('Request body too large');
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ValidationError('Request body must be valid JSON');
  }
}

export async function POST(req: NextRequest) {
  const limited = rateLimited(req);
  if (limited) return limited;
  const unauthorized = await requireAdmin(req);
  if (unauthorized) return unauthorized;

  try {
    const { title, content, published } = validatePostInput(
      await readJsonBody(req)
    );
    const post: Post = await fullPost({ partial: { title, published } });
    const data = await insertPost(post);
    await insertContent(data.id, content);

    return NextResponse.json(
      { success: true, data },
      { status: 201 }
    );
  } catch (error) {
    return errorResponse(error, 'Error creating post:');
  }
}

export async function PUT(req: NextRequest) {
  const limited = rateLimited(req);
  if (limited) return limited;
  const unauthorized = await requireAdmin(req);
  if (unauthorized) return unauthorized;

  try {
    const { id, title, content, published } = validatePostInput(
      await readJsonBody(req),
      { requireId: true }
    );
    const update: Post = await fullPost({ partial: { id, title, published } });
    const data = await updatePost(update);
    await updateContent(id as number, content);

    return NextResponse.json(
      { success: true, data },
      { status: 200 }
    );
  } catch (error) {
    return errorResponse(error, 'Error updating post:');
  }
}

export async function DELETE(req: NextRequest) {
  const limited = rateLimited(req);
  if (limited) return limited;
  const unauthorized = await requireAdmin(req);
  if (unauthorized) return unauthorized;

  try {
    const body = await readJsonBody(req);
    const id = validateId(
      typeof body === 'object' && body !== null
        ? (body as Record<string, unknown>).id
        : undefined
    );

    await deletePost(id);

    return NextResponse.json(
      { success: true },
      { status: 200 }
    );
  } catch (error) {
    return errorResponse(error, 'Error deleting post:');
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

    const id = validateId(Number(searchParams.get('id')));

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
    return errorResponse(error, 'Error fetching post:');
  }
}

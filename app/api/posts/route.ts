import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  PRIVATE_CACHE_CONTROL,
  buildErrorResponse,
  buildRateLimitResponse,
  createPost,
  listPosts,
  readJsonBody,
  readPost,
  removePost,
  updatePost,
  validateMutationRequest,
  validatePostsQuery,
} from 'services/post_service';

export async function POST(req: NextRequest) {
  try {
    validateMutationRequest(req);
    const limited = buildRateLimitResponse(req);
    if (limited) return limited;
    const data = await createPost(req, await readJsonBody(req));
    return NextResponse.json(
      { success: true, data },
      { status: 201, headers: { 'Cache-Control': PRIVATE_CACHE_CONTROL } }
    );
  } catch (error) {
    return buildErrorResponse(error, 'Error creating post:');
  }
}

export async function PUT(req: NextRequest) {
  try {
    validateMutationRequest(req);
    const limited = buildRateLimitResponse(req);
    if (limited) return limited;
    const data = await updatePost(req, await readJsonBody(req));
    return NextResponse.json(
      { success: true, data },
      { status: 200, headers: { 'Cache-Control': PRIVATE_CACHE_CONTROL } }
    );
  } catch (error) {
    return buildErrorResponse(error, 'Error updating post:');
  }
}

export async function DELETE(req: NextRequest) {
  try {
    validateMutationRequest(req);
    const limited = buildRateLimitResponse(req);
    if (limited) return limited;
    await removePost(req, await readJsonBody(req));
    return NextResponse.json(
      { success: true },
      { status: 200, headers: { 'Cache-Control': PRIVATE_CACHE_CONTROL } }
    );
  } catch (error) {
    return buildErrorResponse(error, 'Error deleting post:');
  }
}

export async function GET(req: NextRequest) {
  try {
    const query = validatePostsQuery(new URL(req.url).searchParams);
    const data =
      query.id !== undefined
        ? await readPost(req, String(query.id))
        : await listPosts(
            req,
            query.published === undefined ? null : String(query.published)
          );
    const isPrivate = query.id !== undefined || query.published === false;
    return NextResponse.json(
      { success: true, data },
      {
        status: 200,
        headers: isPrivate
          ? { 'Cache-Control': PRIVATE_CACHE_CONTROL }
          : undefined,
      }
    );
  } catch (error) {
    return buildErrorResponse(error, 'Error fetching post:');
  }
}

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  createPost,
  listPosts,
  readPost,
  removePost,
  updatePost,
  buildErrorResponse,
  buildRateLimitResponse,
  readJsonBody,
} from 'services/post_service';

export async function POST(req: NextRequest) {
  const limited = buildRateLimitResponse(req);
  if (limited) return limited;
  try {
    const data = await createPost(req, await readJsonBody(req));
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return buildErrorResponse(error, 'Error creating post:');
  }
}

export async function PUT(req: NextRequest) {
  const limited = buildRateLimitResponse(req);
  if (limited) return limited;
  try {
    const data = await updatePost(req, await readJsonBody(req));
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    return buildErrorResponse(error, 'Error updating post:');
  }
}

export async function DELETE(req: NextRequest) {
  const limited = buildRateLimitResponse(req);
  if (limited) return limited;
  try {
    await removePost(req, await readJsonBody(req));
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    return buildErrorResponse(error, 'Error deleting post:');
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const data = searchParams.has('id')
      ? await readPost(req, searchParams.get('id'))
      : await listPosts(req, searchParams.get('published'));
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    return buildErrorResponse(error, 'Error fetching post:');
  }
}

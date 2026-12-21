import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  createPost,
  listPosts,
  readPost,
  removePost,
  updatePost,
} from 'services/post-service';
import { ServiceError, ValidationError } from 'services/errors';
import { MUTATION_LIMIT, checkRateLimit, clientIp } from 'external/rate-limit';

// CRUD only: POST create, PUT update, DELETE remove, GET list-or-one.
// This route is transport: rate-limit guard, body size cap + JSON
// parse, one service call, result/error mapped to a status code. All
// business logic (validation, auth, draft visibility, sorting) lives
// in services/post-service.ts.
//
// Error responses never echo raw database/internal error messages:
// typed service errors return their (safe) message and status,
// everything else is logged server-side and answered generically.

/** Hard cap on the raw JSON request body, checked before parsing. */
const MAX_BODY_BYTES = 256 * 1024;

function errorResponse(error: unknown, context: string): NextResponse {
  if (error instanceof ServiceError) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: error.status }
    );
  }
  console.error(context, error);
  return NextResponse.json(
    { success: false, error: 'Internal server error' },
    { status: 500 }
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
  try {
    const data = await createPost(req, await readJsonBody(req));
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return errorResponse(error, 'Error creating post:');
  }
}

export async function PUT(req: NextRequest) {
  const limited = rateLimited(req);
  if (limited) return limited;
  try {
    const data = await updatePost(req, await readJsonBody(req));
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    return errorResponse(error, 'Error updating post:');
  }
}

export async function DELETE(req: NextRequest) {
  const limited = rateLimited(req);
  if (limited) return limited;
  try {
    await removePost(req, await readJsonBody(req));
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    return errorResponse(error, 'Error deleting post:');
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
    return errorResponse(error, 'Error fetching post:');
  }
}

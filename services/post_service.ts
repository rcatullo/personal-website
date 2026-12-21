import { MUTATION_LIMIT, checkRateLimit, getClientIp } from 'external/external_rate_limit';
import { NextResponse } from 'next/server';
import { revalidatePaths } from 'external/external_cache';
import { writeError, writeLog } from 'external/external_logger';
const MAX_BODY_BYTES = 256 * 1024;

export function buildErrorResponse(error: unknown, context: string): NextResponse {
  if (error instanceof ServiceError) {
    writeLog(error.status >= 500 ? 'error' : 'warn', 'service_error', {
      context,
      status: error.status,
      errorName: error.name,
    });
    return NextResponse.json(
      { success: false, error: error.message },
      { status: error.status }
    );
  }
  writeError('unhandled_service_error', error, { context });
  return NextResponse.json(
    { success: false, error: 'Internal server error' },
    { status: 500 }
  );
}

export function buildRateLimitResponse(req: NextRequest): NextResponse | null {
  const { allowed, retryAfterSeconds } = checkRateLimit(
    `posts-mutation:${getClientIp(req)}`,
    MUTATION_LIMIT.limit,
    MUTATION_LIMIT.windowMs
  );
  if (allowed) return null;
  return NextResponse.json(
    { success: false, error: 'Too many requests' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } }
  );
}

export async function readJsonBody(req: NextRequest): Promise<unknown> {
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


import type { NextRequest } from 'next/server';
import * as postModel from 'models/post_model';
import * as postRedirectModel from 'models/post_redirect_model';
import type { Post } from 'models/post_model';
import { getAuthToken } from 'external/external_next_auth_token';
import { getAdminEmail, getNextAuthSecret } from 'external/external_config';
import { slugify } from 'app/utils/slugify';
import { ConflictError, NotFoundError, ServiceError, UnauthorizedError, ValidationError } from './service_errors';

export interface PostSummary {
  id: number;
  title: string;
  slug: string;
  published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
  version: number;
  slug_manual: boolean;
}

export interface PostDetail extends PostSummary {
  content: string;
}

export const MAX_TITLE_LENGTH = 200;
const MAX_SLUG_LENGTH = 200;
const MAX_CONTENT_LENGTH = 200_000;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function convertPostToSummary(post: Post): PostSummary {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    published: post.published,
    published_at: post.published_at,
    created_at: post.created_at,
    updated_at: post.updated_at,
    version: post.version,
    slug_manual: post.slug_manual,
  };
}

export async function checkIsAdmin(req: NextRequest | null): Promise<boolean> {
  const email = getAdminEmail()?.trim().toLowerCase();
  const secret = getNextAuthSecret();
  if (!req || !email || !secret) {
    return false;
  }
  try {
    const token = await getAuthToken(req, secret);
    const tokenEmail =
      typeof token?.email === 'string'
        ? token.email.trim().toLowerCase()
        : null;
    return tokenEmail !== null && tokenEmail === email;
  } catch {
    return false;
  }
}

export async function requireAdmin(req: NextRequest | null): Promise<void> {
  if (!(await checkIsAdmin(req))) {
    throw new UnauthorizedError();
  }
}

interface PostInput {
  id?: number;
  title: string;
  content: string;
  published: boolean;
  slug?: string;
  expected_version?: number;
}

export function checkIsObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new ValidationError('Post ID must be a positive integer');
  }
  return id;
}

export function validatePostInput(
  input: unknown,
  { requireId = false }: { requireId?: boolean } = {}
): PostInput {
  if (!checkIsObject(input)) {
    throw new ValidationError('Request body must be a JSON object');
  }

  const { id, title, content, published, slug, expected_version } = input;

  if (typeof title !== 'string' || !title.trim()) {
    throw new ValidationError('Title is required');
  }
  if (title.length > MAX_TITLE_LENGTH) {
    throw new ValidationError(
      `Title must be at most ${MAX_TITLE_LENGTH} characters`
    );
  }

  if (typeof content !== 'string') {
    throw new ValidationError('Content is required');
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    throw new ValidationError(
      `Content must be at most ${MAX_CONTENT_LENGTH} characters`
    );
  }

  if (typeof published !== 'boolean') {
    throw new ValidationError('Published status must be a boolean');
  }

  if (slug !== undefined) {
    if (
      typeof slug !== 'string' ||
      slug.length > MAX_SLUG_LENGTH ||
      !SLUG_PATTERN.test(slug)
    ) {
      throw new ValidationError(
        'Slug must be lowercase words separated by hyphens'
      );
    }
  }

  if (
    expected_version !== undefined &&
    (typeof expected_version !== 'number' ||
      !Number.isInteger(expected_version) ||
      expected_version <= 0)
  ) {
    throw new ValidationError('Expected version must be a positive integer');
  }

  const validated: PostInput = { title, content, published };
  if (expected_version !== undefined) {
    validated.expected_version = expected_version;
  }
  if (slug !== undefined) {
    validated.slug = slug as string;
  }
  if (requireId || id !== undefined) {
    validated.id = validateId(id);
  }
  return validated;
}

export function validateSlug(slug: string): string {
  if (slug.length > MAX_SLUG_LENGTH || !SLUG_PATTERN.test(slug)) {
    throw new ValidationError(
      'Slug must be lowercase words separated by hyphens'
    );
  }
  return slug;
}

export async function checkSlugIsTaken(
  slug: string,
  excludeId?: number
): Promise<boolean> {
  const existing = await postModel.getBySlug(slug);
  if (existing && existing.id !== excludeId) {
    return true;
  }
  const redirect = await postRedirectModel.getByOldSlug(slug);
  return redirect !== null && redirect.post_id !== excludeId;
}

export async function validateSlugIsAvailable(
  slug: string,
  excludeId?: number
): Promise<void> {
  if (await checkSlugIsTaken(slug, excludeId)) {
    throw new ConflictError(`Slug is already in use: ${slug}`);
  }
}

export async function getAvailableSlug(
  baseSlug: string,
  excludeId?: number
): Promise<string> {
  let candidate = baseSlug;
  let suffix = 2;
  while (await checkSlugIsTaken(candidate, excludeId)) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  return validateSlug(candidate);
}

export async function writeSlugRedirect(
  oldSlug: string,
  postId: number
): Promise<void> {
  const existing = await postRedirectModel.getByOldSlug(oldSlug);
  const now = new Date().toISOString();
  if (existing) {
    await postRedirectModel.update({
      ...existing,
      post_id: postId,
      created_at: now,
    });
    return;
  }
  await postRedirectModel.add({
    old_slug: oldSlug,
    post_id: postId,
    created_at: now,
  });
}

export async function removeSlugRedirectForPost(
  slug: string,
  postId: number
): Promise<void> {
  const existing = await postRedirectModel.getByOldSlug(slug);
  if (existing && existing.post_id === postId) {
    await postRedirectModel.remove(existing.id);
  }
}

export function checkIsUniqueViolation(error: unknown): boolean {
  return (
    checkIsObject(error) &&
    (error.code === '23505' ||
      (typeof error.message === 'string' &&
        error.message.includes('unique constraint')))
  );
}

export async function addPostCatchingConflict(
  post: Omit<Post, 'id'>
): Promise<Post> {
  try {
    return await postModel.add(post);
  } catch (error) {
    if (checkIsUniqueViolation(error)) {
      throw new ConflictError(`Slug is already in use: ${post.slug}`);
    }
    throw error;
  }
}

export async function updatePostCatchingConflict(
  post: Post,
  expectedVersion?: number
): Promise<Post | null> {
  try {
    return await postModel.update(post, expectedVersion);
  } catch (error) {
    if (checkIsUniqueViolation(error)) {
      throw new ConflictError(`Slug is already in use: ${post.slug}`);
    }
    throw error;
  }
}

export async function createPost(
  req: NextRequest,
  input: unknown
): Promise<PostSummary> {
  await requireAdmin(req);
  const { title, content, published, slug } = validatePostInput(input);
  const derivedSlug = validateSlug(slug ?? slugify(title));
  const postSlug =
    slug === undefined && !published
      ? await getAvailableSlug(derivedSlug)
      : derivedSlug;
  if (postSlug === derivedSlug) {
    await validateSlugIsAvailable(postSlug);
  }

  const now = new Date().toISOString();
  const post = await addPostCatchingConflict({
    title,
    slug: postSlug,
    published,
    published_at: now,
    created_at: now,
    updated_at: now,
    markdown: content,
    version: 1,
    slug_manual: slug !== undefined || published,
  });
  revalidatePaths(['/', '/stacks', `/stacks/${post.slug}`, '/sitemap.xml']);

  return convertPostToSummary(post);
}

export async function updatePost(
  req: NextRequest,
  input: unknown
): Promise<PostSummary> {
  await requireAdmin(req);
  const { id, title, content, published, slug, expected_version } =
    validatePostInput(input, {
      requireId: true,
    });

  const existing = await postModel.get(id as number);
  if (!existing) {
    throw new NotFoundError('Post not found');
  }
  if (
    expected_version !== undefined &&
    expected_version !== existing.version
  ) {
    throw new ConflictError(
      'This post was changed elsewhere. Your local copy is kept; reload to get the latest version.'
    );
  }
  let postSlug = existing.slug;
  let slugManual = existing.slug_manual || published || existing.published;
  if (slug !== undefined) {
    postSlug = validateSlug(slug);
    await validateSlugIsAvailable(postSlug, existing.id);
    slugManual = true;
  } else if (!existing.published && !existing.slug_manual) {
    const derivedSlug = slugify(title);
    if (derivedSlug && derivedSlug.length <= MAX_SLUG_LENGTH) {
      postSlug = await getAvailableSlug(derivedSlug, existing.id);
    }
    slugManual = published;
  }

  const now = new Date().toISOString();
  const post = await updatePostCatchingConflict({
    id: existing.id,
    title,
    slug: postSlug,
    published,

    published_at:
      published && !existing.published ? now : existing.published_at,
    created_at: existing.created_at,
    updated_at: now,
    markdown: content,
    version: existing.version + 1,
    slug_manual: slugManual,
  }, expected_version);
  if (!post) {
    const current = await postModel.get(existing.id);
    if (current) {
      throw new ConflictError(
        'This post was changed elsewhere. Your local copy is kept; reload to get the latest version.'
      );
    }
    throw new NotFoundError('Post not found');
  }
  if (existing.published && post.slug !== existing.slug) {
    await writeSlugRedirect(existing.slug, post.id);
  }
  await removeSlugRedirectForPost(post.slug, post.id);
  revalidatePaths(['/', '/stacks', `/stacks/${existing.slug}`, `/stacks/${post.slug}`, '/sitemap.xml']);

  return convertPostToSummary(post);
}

export async function removePost(
  req: NextRequest,
  input: unknown
): Promise<void> {
  await requireAdmin(req);
  const id = validateId(checkIsObject(input) ? input.id : undefined);
  const existing = await postModel.get(id);
  await postModel.remove(id);
  revalidatePaths([
    '/',
    '/stacks',
    ...(existing ? [`/stacks/${existing.slug}`] : []),
    '/sitemap.xml',
  ]);
}

export async function listPosts(
  req: NextRequest | null,
  publishedParam: string | null
): Promise<PostSummary[]> {
  if (
    publishedParam !== null &&
    publishedParam !== 'true' &&
    publishedParam !== 'false'
  ) {
    throw new ValidationError('published must be true or false');
  }
  const published = publishedParam !== 'false';
  if (!published) {
    await requireAdmin(req);
  }

  const posts = await postModel.getAllByPublished(published);

  const key = published ? 'published_at' : 'updated_at';
  posts.sort(
    (a, b) => new Date(b[key]).getTime() - new Date(a[key]).getTime()
  );
  return posts.map(convertPostToSummary);
}

export async function listPublishedPosts(): Promise<PostSummary[]> {
  return listPosts(null, 'true');
}

export async function readPost(
  req: NextRequest,
  idParam: string | null
): Promise<PostDetail> {
  const id = validateId(Number(idParam));

  const post = await postModel.get(id);
  if (!post || (!post.published && !(await checkIsAdmin(req)))) {
    throw new NotFoundError('Post not found');
  }

  return { ...convertPostToSummary(post), content: post.markdown };
}

export async function readPublishedPostBySlug(
  slug: string
): Promise<PostDetail> {
  const post = await postModel.getBySlug(slug);
  if (!post || !post.published) {
    throw new NotFoundError('Post not found');
  }

  return { ...convertPostToSummary(post), content: post.markdown };
}

export async function getRedirectedPostSlug(
  slug: string
): Promise<string | null> {
  const redirect = await postRedirectModel.getByOldSlug(slug);
  if (!redirect) {
    return null;
  }
  const post = await postModel.get(redirect.post_id);
  if (!post || !post.published || post.slug === slug) {
    return null;
  }
  return post.slug;
}

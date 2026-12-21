import type { NextRequest } from 'next/server';
import * as postModel from 'models/post';
import type { Post } from 'models/post';
import * as contentModel from 'models/content';
import { getAuthToken } from 'external/next-auth-token';
import { adminEmail, nextAuthSecret } from 'external/config';
import { slugify } from 'app/utils/slugify';
import { NotFoundError, UnauthorizedError, ValidationError } from './errors';

// Post service: ALL post business logic lives here — slug derivation,
// published_at transitions, timestamps, input validation, draft
// visibility, authorization decisions, sorting, and post+content
// two-table orchestration (the content fold is a later migration).
// Models only read/write rows; routes only parse and map statuses.

// Service output types. Callers (pages, components, routes) use these,
// never model row types.
export interface PostSummary {
  id: number;
  title: string;
  slug: string;
  published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface PostDetail extends PostSummary {
  content: string;
}

export const MAX_TITLE_LENGTH = 200;
const MAX_SLUG_LENGTH = 200;
const MAX_CONTENT_LENGTH = 200_000; // ~200KB of markdown
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toSummary(post: Post): PostSummary {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    published: post.published,
    published_at: post.published_at,
    created_at: post.created_at,
    updated_at: post.updated_at,
  };
}

// --- Authorization ---------------------------------------------------
//
// The middleware only guards the /stacks/new-post *page* and excludes
// /api routes, so every mutating (or draft-reading) operation verifies
// the caller itself. A request is admin only if it carries a valid
// NextAuth JWT whose email matches ADMIN_EMAIL — the same allowlist
// the signIn callback in external/next-auth.ts enforces. Fails closed:
// if ADMIN_EMAIL or NEXTAUTH_SECRET is unset, nobody is admin.

async function isAdmin(req: NextRequest | null): Promise<boolean> {
  const email = adminEmail()?.trim().toLowerCase();
  const secret = nextAuthSecret();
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

async function requireAdmin(req: NextRequest | null): Promise<void> {
  if (!(await isAdmin(req))) {
    throw new UnauthorizedError();
  }
}

// --- Validation ------------------------------------------------------
//
// Everything arriving in a request body is untrusted, even from the
// signed-in admin: type-check and length-cap every field before it
// reaches the database.

interface PostInput {
  id?: number;
  title: string;
  content: string;
  published: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A post id must be a positive integer (ids are identity-generated). */
function validateId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new ValidationError('Post ID must be a positive integer');
  }
  return id;
}

/**
 * Validate a create/update post payload. The slug is derived from the
 * title server-side, so it is not accepted from clients; if one is
 * sent anyway it must at least be well-formed.
 */
function validatePostInput(
  input: unknown,
  { requireId = false }: { requireId?: boolean } = {}
): PostInput {
  if (!isRecord(input)) {
    throw new ValidationError('Request body must be a JSON object');
  }

  const { id, title, content, published, slug } = input;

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

  const validated: PostInput = { title, content, published };
  if (requireId || id !== undefined) {
    validated.id = validateId(id);
  }
  return validated;
}

// --- Operations ------------------------------------------------------

export async function createPost(
  req: NextRequest,
  input: unknown
): Promise<PostSummary> {
  await requireAdmin(req);
  const { title, content, published } = validatePostInput(input);

  const now = new Date().toISOString();
  const post = await postModel.add({
    title,
    slug: slugify(title),
    published,
    published_at: now,
    created_at: now,
    updated_at: now,
  });
  await contentModel.add({ id: post.id, markdown: content });

  return toSummary(post);
}

export async function updatePost(
  req: NextRequest,
  input: unknown
): Promise<PostSummary> {
  await requireAdmin(req);
  const { id, title, content, published } = validatePostInput(input, {
    requireId: true,
  });

  const existing = await postModel.get(id as number);
  if (!existing) {
    throw new NotFoundError('Post not found');
  }

  const now = new Date().toISOString();
  const post = await postModel.update({
    id: existing.id,
    title,
    slug: slugify(title),
    published,
    // published_at only moves when a draft goes live.
    published_at:
      published && !existing.published ? now : existing.published_at,
    created_at: existing.created_at,
    updated_at: now,
  });
  if (!post) {
    throw new NotFoundError('Post not found');
  }
  await contentModel.update({ id: post.id, markdown: content });

  return toSummary(post);
}

export async function removePost(
  req: NextRequest,
  input: unknown
): Promise<void> {
  await requireAdmin(req);
  const id = validateId(isRecord(input) ? input.id : undefined);
  await postModel.remove(id);
}

/**
 * List posts by published filter. `publishedParam` is the raw query
 * value: absent/'true' lists published posts (public), 'false' lists
 * drafts (admin only).
 */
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
  // Models never order; sorting is presentation, so it happens here:
  // published by publish date, drafts by last edit, newest first.
  const key = published ? 'published_at' : 'updated_at';
  posts.sort(
    (a, b) => new Date(b[key]).getTime() - new Date(a[key]).getTime()
  );
  return posts.map(toSummary);
}

/** Published posts for server-rendered pages and the sitemap. */
export async function listPublishedPosts(): Promise<PostSummary[]> {
  return listPosts(null, 'true');
}

/**
 * Read one post with its content. Unpublished posts are admin-only;
 * non-admins get NotFound (not Unauthorized) so the response doesn't
 * confirm that a draft with this ID exists.
 */
export async function readPost(
  req: NextRequest,
  idParam: string | null
): Promise<PostDetail> {
  const id = validateId(Number(idParam));

  const post = await postModel.get(id);
  if (!post || (!post.published && !(await isAdmin(req)))) {
    throw new NotFoundError('Post not found');
  }

  const content = await contentModel.get(id);
  if (!content) {
    throw new NotFoundError('Post not found');
  }

  return { ...toSummary(post), content: content.markdown };
}

/** Read a published post by slug for the public post page. */
export async function readPublishedPostBySlug(
  slug: string
): Promise<PostDetail> {
  const post = await postModel.getBySlug(slug);
  if (!post || !post.published) {
    throw new NotFoundError('Post not found');
  }

  const content = await contentModel.get(post.id);
  if (!content) {
    throw new NotFoundError('Post not found');
  }

  return { ...toSummary(post), content: content.markdown };
}

/**
 * Input validation for the posts API.
 *
 * Everything arriving in a request body is untrusted, even from the
 * signed-in admin: type-check and length-cap every field before it
 * reaches the database. Failures throw ValidationError, whose message
 * is safe to return to the client (unlike raw database errors).
 */

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export const MAX_TITLE_LENGTH = 200;
export const MAX_SLUG_LENGTH = 200;
export const MAX_CONTENT_LENGTH = 200_000; // ~200KB of markdown
/** Hard cap on the raw JSON request body, checked before parsing. */
export const MAX_BODY_BYTES = 256 * 1024;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface PostInput {
  id?: number;
  title: string;
  content: string;
  published: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A post id must be a positive integer (ids are identity-generated). */
export function validateId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new ValidationError('Post ID must be a positive integer');
  }
  return id;
}

/**
 * Validate a create/update post payload. The slug is derived from the
 * title server-side (see fullPost), so it is not accepted from clients;
 * if one is sent anyway it must at least be well-formed.
 */
export function validatePostInput(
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
    throw new ValidationError(`Title must be at most ${MAX_TITLE_LENGTH} characters`);
  }

  if (typeof content !== 'string') {
    throw new ValidationError('Content is required');
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    throw new ValidationError(`Content must be at most ${MAX_CONTENT_LENGTH} characters`);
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
      throw new ValidationError('Slug must be lowercase words separated by hyphens');
    }
  }

  const validated: PostInput = { title, content, published };
  if (requireId || id !== undefined) {
    validated.id = validateId(id);
  }
  return validated;
}

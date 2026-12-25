import { describe, expect, it } from 'vitest';
import {
  checkIsObject,
  checkIsUniqueViolation,
  convertPostToSummary,
  validateId,
  validatePostInput,
  validateSlug,
} from 'services/post_service';
import { ConflictError, ValidationError } from 'services/service_errors';
import { formatDate } from 'app/utils/format_date';
import { slugify } from 'app/utils/slugify';
import {
  buildPlaceholders,
  buildWhereClause,
  validateColumns,
  validateTable,
} from 'models/db';

describe('validateId', () => {
  it('should return a positive integer id', () => {
    expect(validateId(7)).toBe(7);
  });

  it('should throw for zero, negative, fractional and non-number ids', () => {
    expect(() => validateId(0)).toThrow(ValidationError);
    expect(() => validateId(-3)).toThrow(ValidationError);
    expect(() => validateId(1.5)).toThrow(ValidationError);
    expect(() => validateId('7')).toThrow(ValidationError);
  });
});

describe('checkIsObject', () => {
  it('should return true for a plain object', () => {
    expect(checkIsObject({ title: 'T' })).toBe(true);
  });

  it('should return false for arrays and null', () => {
    expect(checkIsObject([])).toBe(false);
    expect(checkIsObject(null)).toBe(false);
  });
});

describe('validatePostInput', () => {
  it('should accept a valid create payload', () => {
    expect(
      validatePostInput({ title: 'T', content: 'C', published: true })
    ).toEqual({ title: 'T', content: 'C', published: true });
  });

  it('should require an id when requireId is set', () => {
    expect(() =>
      validatePostInput(
        { title: 'T', content: 'C', published: true },
        { requireId: true }
      )
    ).toThrow(ValidationError);
  });

  it('should reject a blank title', () => {
    expect(() =>
      validatePostInput({ title: ' ', content: 'C', published: true })
    ).toThrow('Title is required');
  });

  it('should reject a title over the length cap', () => {
    expect(() =>
      validatePostInput({
        title: 'x'.repeat(201),
        content: 'C',
        published: true,
      })
    ).toThrow('Title must be at most 200 characters');
  });

  it('should reject non-boolean published', () => {
    expect(() =>
      validatePostInput({ title: 'T', content: 'C', published: 'yes' })
    ).toThrow('Published status must be a boolean');
  });

  it('should reject a malformed slug', () => {
    expect(() =>
      validatePostInput({
        title: 'T',
        content: 'C',
        published: true,
        slug: 'Not A Slug',
      })
    ).toThrow('Slug must be lowercase words separated by hyphens');
  });
});

describe('convertPostToSummary', () => {
  it('should copy the summary fields', () => {
    const summary = convertPostToSummary({
      id: 1,
      title: 'T',
      slug: 't',
      published: true,
      published_at: '2026-01-01T00:00:00.000Z',
      created_at: '2026-01-01T00:00:00.000Z',
      markdown: 'body',
      version: 3,
      slug_manual: false,
      updated_at: '2026-01-02T00:00:00.000Z',
    });
    expect(summary).toEqual({
      id: 1,
      title: 'T',
      slug: 't',
      published: true,
      published_at: '2026-01-01T00:00:00.000Z',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-02T00:00:00.000Z',
      version: 3,
      slug_manual: false,
    });
  });
});

describe('slugify', () => {
  it('should lowercase and hyphenate words', () => {
    expect(slugify('Hello World')).toBe('hello-world');
  });

  it('should expand ampersands and strip punctuation', () => {
    expect(slugify('Fish & Chips!')).toBe('fish-and-chips');
  });
});

describe('formatDate', () => {
  it('should format a date without relative text', () => {
    expect(formatDate('2026-01-15')).toBe('January 15, 2026');
  });
});

describe('buildPlaceholders', () => {
  it('should build numbered placeholders', () => {
    expect(buildPlaceholders(3)).toBe('$1, $2, $3');
  });

  it('should offset placeholder numbers', () => {
    expect(buildPlaceholders(2, 3)).toBe('$4, $5');
  });
});

describe('buildWhereClause', () => {
  it('should AND multiple properties with bound values', () => {
    expect(buildWhereClause('posts', { slug: 'bert', published: true })).toEqual({
      text: ' WHERE slug = $1 AND published = $2',
      values: ['bert', true],
    });
  });

  it('should return an empty clause for no properties', () => {
    expect(buildWhereClause('posts', {})).toEqual({ text: '', values: [] });
  });

  it('should reject unknown columns', () => {
    expect(() => buildWhereClause('posts', { password: 'x' })).toThrow(
      'Unknown column password on table posts'
    );
  });
});

describe('validateTable', () => {
  it('should accept known tables', () => {
    expect(() => validateTable('posts')).not.toThrow();
  });

  it('should reject unknown tables', () => {
    expect(() => validateTable('users' as never)).toThrow('Unknown table: users');
  });
});

describe('validateColumns', () => {
  it('should accept known columns', () => {
    expect(() => validateColumns('posts', ['id', 'markdown'])).not.toThrow();
  });

  it('should reject injection-shaped columns', () => {
    expect(() => validateColumns('posts', ['id; DROP TABLE posts'])).toThrow(
      'Unknown column'
    );
  });
});

import { NextRequest } from 'next/server';
import {
  buildErrorResponse,
  buildRateLimitResponse,
  checkIsAdmin,
  listPosts,
  readJsonBody,
  readPost,
  requireAdmin,
} from 'services/post_service';
import { NotFoundError, UnauthorizedError } from 'services/service_errors';

describe('checkIsAdmin', () => {
  it('should return false without a request', async () => {
    expect(await checkIsAdmin(null)).toBe(false);
  });
});

describe('requireAdmin', () => {
  it('should throw UnauthorizedError without a request', async () => {
    await expect(requireAdmin(null)).rejects.toThrow(UnauthorizedError);
  });
});

describe('listPosts', () => {
  it('should reject an invalid published parameter', async () => {
    await expect(listPosts(null, 'maybe')).rejects.toThrow(
      'published must be true or false'
    );
  });

  it('should require admin for unpublished posts', async () => {
    await expect(listPosts(null, 'false')).rejects.toThrow(UnauthorizedError);
  });
});

describe('readPost', () => {
  it('should reject a non-numeric id', async () => {
    const req = new NextRequest('http://localhost:3000/api/posts?id=abc');
    await expect(readPost(req, 'abc')).rejects.toThrow(ValidationError);
  });
});

describe('buildErrorResponse', () => {
  it('should map a ServiceError to its status and message', async () => {
    const response = buildErrorResponse(new ValidationError('bad'), 'ctx');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ success: false, error: 'bad' });
  });

  it('should hide unknown errors behind a generic 500', async () => {
    const response = buildErrorResponse(new Error('secret detail'), 'ctx');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      success: false,
      error: 'Internal server error',
    });
  });
});

describe('buildRateLimitResponse', () => {
  it('should return null under the limit', () => {
    const req = new NextRequest('http://localhost:3000/api/posts', {
      headers: { 'x-forwarded-for': '203.0.113.99' },
    });
    expect(buildRateLimitResponse(req)).toBeNull();
  });
});

describe('readJsonBody', () => {
  it('should parse a JSON body', async () => {
    const req = new NextRequest('http://localhost:3000/api/posts', {
      method: 'POST',
      body: JSON.stringify({ title: 'T' }),
      headers: { 'content-type': 'application/json' },
    });
    expect(await readJsonBody(req)).toEqual({ title: 'T' });
  });

  it('should reject malformed JSON', async () => {
    const req = new NextRequest('http://localhost:3000/api/posts', {
      method: 'POST',
      body: 'not json',
      headers: { 'content-type': 'application/json' },
    });
    await expect(readJsonBody(req)).rejects.toThrow(
      'Request body must be valid JSON'
    );
  });

  it('should reject an oversized declared body', async () => {
    const req = new NextRequest('http://localhost:3000/api/posts', {
      method: 'POST',
      body: '{}',
      headers: {
        'content-type': 'application/json',
        'content-length': String(300 * 1024),
      },
    });
    await expect(readJsonBody(req)).rejects.toThrow('Request body too large');
  });
});

import { ServiceError } from 'services/service_errors';

describe('ServiceError', () => {
  it('should carry message, status and name', () => {
    const error = new ServiceError('boom', 418);
    expect(error.message).toBe('boom');
    expect(error.status).toBe(418);
    expect(error.name).toBe('ServiceError');
  });
});

describe('UnauthorizedError', () => {
  it('should default to 401 Unauthorized', () => {
    const error = new UnauthorizedError();
    expect(error.status).toBe(401);
    expect(error.message).toBe('Unauthorized');
  });
});

describe('NotFoundError', () => {
  it('should default to 404 Not found', () => {
    const error = new NotFoundError();
    expect(error.status).toBe(404);
    expect(error.message).toBe('Not found');
  });
});

describe('formatDate', () => {
  it('should include relative years when asked', () => {
    const twoYearsAgo = new Date();
    twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
    expect(formatDate(twoYearsAgo.toISOString(), true)).toContain('(2y ago)');
  });

  it('should include relative months when asked', () => {
    const twoMonthsAgo = new Date();
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
    expect(formatDate(twoMonthsAgo.toISOString(), true)).toContain('(2mo ago)');
  });

  it('should include relative days when asked', () => {
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    expect(formatDate(threeDaysAgo.toISOString(), true)).toContain('(3d ago)');
  });

  it('should say Today for the current date', () => {
    expect(formatDate(new Date().toISOString(), true)).toContain('(Today)');
  });
});

describe('validateSlug', () => {
  it('should return a well-formed slug', () => {
    expect(validateSlug('hello-world-2')).toBe('hello-world-2');
  });

  it('should reject empty, underscored and hyphen-edged slugs', () => {
    expect(() => validateSlug('')).toThrow(ValidationError);
    expect(() => validateSlug('hello_world')).toThrow(ValidationError);
    expect(() => validateSlug('-hello')).toThrow(ValidationError);
    expect(() => validateSlug('hello-')).toThrow(ValidationError);
    expect(() => validateSlug('a'.repeat(201))).toThrow(ValidationError);
  });
});

describe('checkIsUniqueViolation', () => {
  it('should detect postgres unique violations by code and message', () => {
    expect(checkIsUniqueViolation({ code: '23505' })).toBe(true);
    expect(
      checkIsUniqueViolation(new Error('duplicate key violates unique constraint "x"'))
    ).toBe(true);
  });

  it('should return false for other errors', () => {
    expect(checkIsUniqueViolation(new Error('boom'))).toBe(false);
    expect(checkIsUniqueViolation(null)).toBe(false);
    expect(checkIsUniqueViolation('23505')).toBe(false);
  });
});

describe('ConflictError', () => {
  it('should carry status 409', () => {
    expect(new ConflictError('taken').status).toBe(409);
    expect(new ConflictError().message).toBe('Conflict');
  });
});

describe('validatePostInput slug', () => {
  it('should keep a valid explicit slug', () => {
    expect(
      validatePostInput({
        title: 'T',
        content: 'C',
        published: true,
        slug: 'my-slug',
      })
    ).toEqual({ title: 'T', content: 'C', published: true, slug: 'my-slug' });
  });
});


describe('validatePostInput expected_version', () => {
  it('should keep a valid expected version', () => {
    expect(
      validatePostInput(
        {
          id: 7,
          title: 'T',
          content: 'C',
          published: false,
          expected_version: 3,
        },
        { requireId: true }
      )
    ).toEqual({
      id: 7,
      title: 'T',
      content: 'C',
      published: false,
      expected_version: 3,
    });
  });

  it('should reject a non-positive expected version', () => {
    expect(() =>
      validatePostInput(
        {
          id: 7,
          title: 'T',
          content: 'C',
          published: false,
          expected_version: 0,
        },
        { requireId: true }
      )
    ).toThrow('Expected version must be a positive integer');
  });
});

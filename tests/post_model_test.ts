import { encode } from 'next-auth/jwt';
import { NextRequest } from 'next/server';
import { beforeAll, describe, expect, it } from 'vitest';
import { getSqlClient } from 'models/db';
import * as postModel from 'models/post_model';
import {
  createPost,
  listPosts,
  listPublishedPosts,
  readPost,
  getRedirectedPostSlug,
  readPublishedPostBySlug,
  removePost,
  updatePost,
} from 'services/post_service';
import { getRssFeed, listFeedItems } from 'services/feed_service';

process.env.NEON_DATABASE_URL = 'pglite://memory';
process.env.ADMIN_EMAIL = 'admin@example.com';
process.env.NEXTAUTH_SECRET = 'test-secret';

export async function buildAdminRequest(): Promise<NextRequest> {
  const token = await encode({
    token: { email: 'admin@example.com' },
    secret: 'test-secret',
  });
  return new NextRequest('http://localhost:3000/api/posts', {
    headers: { cookie: `next-auth.session-token=${token}` },
  });
}

beforeAll(async () => {
  const sql = getSqlClient();
  const { updateDatabase } = await import('../scripts/run_migrations.mjs');
  const path = await import('node:path');
  await updateDatabase(sql, path.join(process.cwd(), 'db/migrations'));
}, 60_000);

describe('postModel.add', () => {
  it('should insert and return the post with an id', async () => {
    const now = new Date().toISOString();
    const post = await postModel.add({
      title: 'First',
      slug: 'first',
      published: true,
      published_at: now,
      created_at: now,
      updated_at: now,
      markdown: '# Hello',
      version: 1,
      slug_manual: false,
    });
    expect(post.markdown).toBe('# Hello');
    expect(post.id).toBeGreaterThan(0);
    expect(post.title).toBe('First');
    expect(post.published).toBe(true);
  });
});

describe('postModel.get', () => {
  it('should return null for a missing post', async () => {
    expect(await postModel.get(999999)).toBeNull();
  });
});

describe('postModel.getBySlug', () => {
  it('should find a post by slug', async () => {
    const post = await postModel.getBySlug('first');
    expect(post?.title).toBe('First');
  });

  it('should return null for an unknown slug', async () => {
    expect(await postModel.getBySlug('nope')).toBeNull();
  });
});

describe('postModel.getAllByPublished', () => {
  it('should return only published posts', async () => {
    const posts = await postModel.getAllByPublished(true);
    expect(posts.every((post) => post.published)).toBe(true);
    expect(posts.length).toBeGreaterThan(0);
  });
});


describe('createPost', () => {
  it('should create a published post with a derived slug', async () => {
    const req = await buildAdminRequest();
    const post = await createPost(req, {
      title: 'Hello World',
      content: 'Body',
      published: true,
    });
    expect(post.slug).toBe('hello-world');
    expect(post.published).toBe(true);
  });

  it('should reject non-admin requests', async () => {
    const req = new NextRequest('http://localhost:3000/api/posts');
    await expect(
      createPost(req, { title: 'X', content: 'Y', published: false })
    ).rejects.toThrow('Unauthorized');
  });
});

describe('updatePost', () => {
  it('should follow the title while drafting and freeze the slug on publish', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Draft One',
      content: 'v1',
      published: false,
    });
    const updated = await updatePost(req, {
      id: created.id,
      title: 'Draft Two',
      content: 'v2',
      published: true,
    });
    expect(updated.slug).toBe('draft-two');
    expect(updated.slug_manual).toBe(true);
    expect(updated.published).toBe(true);
    expect((await postModel.get(created.id))?.markdown).toBe('v2');
  });

  it('should throw NotFound for a missing post', async () => {
    const req = await buildAdminRequest();
    await expect(
      updatePost(req, {
        id: 999999,
        title: 'X',
        content: 'Y',
        published: false,
      })
    ).rejects.toThrow('Post not found');
  });
});

describe('createPost slug uniqueness', () => {
  it('should reject a duplicate derived slug with a conflict', async () => {
    const req = await buildAdminRequest();
    await expect(
      createPost(req, { title: 'Hello World', content: 'again', published: true })
    ).rejects.toMatchObject({ status: 409 });
  });

  it('should honor an explicit slug', async () => {
    const req = await buildAdminRequest();
    const post = await createPost(req, {
      title: 'Some Title',
      content: 'body',
      published: false,
      slug: 'custom-slug',
    });
    expect(post.slug).toBe('custom-slug');
  });

  it('should reject a duplicate explicit slug with a conflict', async () => {
    const req = await buildAdminRequest();
    await expect(
      createPost(req, {
        title: 'Other',
        content: 'body',
        published: false,
        slug: 'custom-slug',
      })
    ).rejects.toThrow('Slug is already in use: custom-slug');
  });

  it('should reject a title that derives an invalid slug', async () => {
    const req = await buildAdminRequest();
    await expect(
      createPost(req, { title: '!!!', content: 'body', published: false })
    ).rejects.toThrow('Slug must be lowercase words separated by hyphens');
  });
});

describe('updatePost slug uniqueness', () => {
  it('should allow keeping its own slug explicitly', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Own Slug',
      content: 'v1',
      published: false,
    });
    const updated = await updatePost(req, {
      id: created.id,
      title: 'Own Slug Renamed',
      content: 'v2',
      published: false,
      slug: 'own-slug',
    });
    expect(updated.slug).toBe('own-slug');
    expect(updated.slug_manual).toBe(true);
  });

  it('should allow an explicit slug change to a free slug', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Movable',
      content: 'v1',
      published: false,
    });
    const updated = await updatePost(req, {
      id: created.id,
      title: 'Movable',
      content: 'v1',
      published: false,
      slug: 'moved-slug',
    });
    expect(updated.slug).toBe('moved-slug');
  });

  it('should reject taking another post slug with a conflict', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Thief',
      content: 'v1',
      published: false,
    });
    await expect(
      updatePost(req, {
        id: created.id,
        title: 'Thief',
        content: 'v1',
        published: false,
        slug: 'hello-world',
      })
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe('postModel.add slug uniqueness', () => {
  it('should reject a duplicate slug at the database level', async () => {
    const now = new Date().toISOString();
    await expect(
      postModel.add({
        title: 'Copy',
        slug: 'first',
        published: false,
        published_at: now,
        created_at: now,
        updated_at: now,
        markdown: '',
        version: 1,
        slug_manual: false,
      })
    ).rejects.toThrow();
  });
});

describe('listPosts', () => {
  it('should list published posts sorted newest first', async () => {
    const posts = await listPosts(null, 'true');
    expect(posts.length).toBeGreaterThan(0);
    expect(posts.every((post) => post.published)).toBe(true);
  });

  it('should list drafts for admin', async () => {
    const req = await buildAdminRequest();
    await createPost(req, { title: 'Secret Draft', content: 's', published: false });
    const drafts = await listPosts(req, 'false');
    expect(drafts.some((post) => post.title === 'Secret Draft')).toBe(true);
  });
});

describe('listPublishedPosts', () => {
  it('should list published posts without a request', async () => {
    const posts = await listPublishedPosts();
    expect(posts.every((post) => post.published)).toBe(true);
  });
});

describe('readPost', () => {
  it('should return a published post with content', async () => {
    const req = new NextRequest('http://localhost:3000/api/posts');
    const published = await listPublishedPosts();
    const detail = await readPost(req, String(published[0].id));
    expect(detail.content.length).toBeGreaterThan(0);
  });

  it('should hide drafts from non-admin readers', async () => {
    const adminReq = await buildAdminRequest();
    const draft = await createPost(adminReq, {
      title: 'Hidden Draft',
      content: 'h',
      published: false,
    });
    const req = new NextRequest('http://localhost:3000/api/posts');
    await expect(readPost(req, String(draft.id))).rejects.toThrow(
      'Post not found'
    );
    const detail = await readPost(adminReq, String(draft.id));
    expect(detail.title).toBe('Hidden Draft');
  });

  it('should throw NotFound for a missing post', async () => {
    const req = new NextRequest('http://localhost:3000/api/posts');
    await expect(readPost(req, '999999')).rejects.toThrow('Post not found');
  });
});

describe('readPublishedPostBySlug', () => {
  it('should return the published post', async () => {
    const detail = await readPublishedPostBySlug('hello-world');
    expect(detail.title).toBe('Hello World');
  });

  it('should throw NotFound for an unknown slug', async () => {
    await expect(readPublishedPostBySlug('nope')).rejects.toThrow(
      'Post not found'
    );
  });

  it('should throw NotFound for a draft slug', async () => {
    await expect(readPublishedPostBySlug('hidden-draft')).rejects.toThrow(
      'Post not found'
    );
  });
});

describe('removePost', () => {
  it('should delete the post', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Delete Me',
      content: 'bye',
      published: false,
    });
    await expect(
      removePost(req, { id: created.id, admin: true })
    ).rejects.toThrow('Unknown field');
    expect(await postModel.get(created.id)).not.toBeNull();
    await removePost(req, { id: created.id });
    expect(await postModel.get(created.id)).toBeNull();
  });
});

describe('postModel.update', () => {
  it('should return null for a missing post', async () => {
    const now = new Date().toISOString();
    const updated = await postModel.update({
      id: 999999,
      title: 'X',
      slug: 'x',
      published: false,
      published_at: now,
      created_at: now,
      updated_at: now,
      markdown: '',
        version: 1,
        slug_manual: false,
    });
    expect(updated).toBeNull();
  });
});

describe('postModel.remove', () => {
  it('should remove an existing post', async () => {
    const now = new Date().toISOString();
    const post = await postModel.add({
      title: 'Temp',
      slug: 'temp',
      published: false,
      published_at: now,
      created_at: now,
      updated_at: now,
      markdown: '',
        version: 1,
        slug_manual: false,
    });
    await postModel.remove(post.id);
    expect(await postModel.get(post.id)).toBeNull();
  });
});

describe('updatePost optimistic concurrency', () => {
  it('should increment the version on each update', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Versioned Draft',
      content: 'v1',
      published: false,
    });
    expect(created.version).toBe(1);
    const updated = await updatePost(req, {
      id: created.id,
      title: 'Versioned Draft',
      content: 'v2',
      published: false,
      expected_version: 1,
    });
    expect(updated.version).toBe(2);
  });

  it('should reject a stale expected version with a conflict and keep server content', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Conflict Draft',
      content: 'server',
      published: false,
    });
    await updatePost(req, {
      id: created.id,
      title: 'Conflict Draft',
      content: 'newer server',
      published: false,
      expected_version: 1,
    });
    await expect(
      updatePost(req, {
        id: created.id,
        title: 'Conflict Draft',
        content: 'stale local',
        published: false,
        expected_version: 1,
      })
    ).rejects.toMatchObject({ status: 409 });
    expect((await postModel.get(created.id))?.markdown).toBe('newer server');
  });
});


describe('listFeedItems', () => {
  it('should include published posts with descriptions and exclude drafts', async () => {
    const items = await listFeedItems();
    expect(items.length).toBeGreaterThan(0);
    expect(items.some((item) => item.title === 'Secret Draft')).toBe(false);
    expect(items[0].description.length).toBeGreaterThan(0);
  });
});

describe('getRssFeed', () => {
  it('should return rss xml for published posts only', async () => {
    const xml = await getRssFeed('https://rcatullo.com');
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).not.toContain('Secret Draft');
  });
});

describe('createContactMessage', () => {
  it('should store the message and list it for the admin newest first', async () => {
    const { createContactMessage, listContactMessages } = await import(
      'services/contact_service'
    );
    await createContactMessage({
      name: 'Ada',
      email: 'ada@example.com',
      message: 'Hello there',
    });
    await createContactMessage({
      name: 'Grace',
      email: 'grace@example.com',
      message: 'Second message',
    });
    const messages = await listContactMessages('admin@example.com');
    expect(messages.length).toBeGreaterThanOrEqual(2);
    expect(messages[0].created_at >= messages[1].created_at).toBe(true);
    expect(messages.some((m) => m.message === 'Hello there')).toBe(true);
  });

  it('should list at most the latest 200 messages', async () => {
    const { listContactMessages } = await import('services/contact_service');
    const { add } = await import('models/db');
    for (let i = 0; i < 205; i += 1) {
      await add('contact_messages', {
        name: 'Bulk',
        email: 'bulk@example.com',
        message: `bulk-${i}`,
        created_at: new Date(Date.UTC(2027, 0, 1, 0, i)).toISOString(),
      });
    }
    const messages = await listContactMessages('admin@example.com');
    expect(messages).toHaveLength(200);
    expect(messages[0].message).toBe('bulk-204');
    expect(messages.some((m) => m.message === 'bulk-0')).toBe(false);
  });

  it('should reject listing for non-admins', async () => {
    const { listContactMessages } = await import('services/contact_service');
    await expect(listContactMessages('ada@example.com')).rejects.toThrow(
      'Unauthorized'
    );
    await expect(listContactMessages(null)).rejects.toThrow('Unauthorized');
  });
});

describe('slug lifecycle', () => {
  it('should follow title edits while a draft slug is not manual', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Fluid Draft',
      content: 'v1',
      published: false,
    });
    expect(created.slug).toBe('fluid-draft');
    expect(created.slug_manual).toBe(false);
    const updated = await updatePost(req, {
      id: created.id,
      title: 'Fluid Draft Renamed',
      content: 'v2',
      published: false,
    });
    expect(updated.slug).toBe('fluid-draft-renamed');
    expect(updated.slug_manual).toBe(false);
  });

  it('should suffix a colliding draft slug instead of conflicting', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Hello World',
      content: 'draft copy',
      published: false,
    });
    expect(created.slug).toBe('hello-world-2');
    const updated = await updatePost(req, {
      id: created.id,
      title: 'First',
      content: 'draft copy',
      published: false,
    });
    expect(updated.slug).toBe('first-2');
  });

  it('should keep a manual slug when the title changes', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Manual Draft',
      content: 'v1',
      published: false,
      slug: 'chosen-slug',
    });
    expect(created.slug_manual).toBe(true);
    const updated = await updatePost(req, {
      id: created.id,
      title: 'Totally Different',
      content: 'v2',
      published: false,
    });
    expect(updated.slug).toBe('chosen-slug');
  });

  it('should freeze the slug on publish so later title edits keep it', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Freeze Me',
      content: 'v1',
      published: false,
    });
    const published = await updatePost(req, {
      id: created.id,
      title: 'Freeze Me',
      content: 'v1',
      published: true,
    });
    expect(published.slug_manual).toBe(true);
    const updated = await updatePost(req, {
      id: created.id,
      title: 'Freeze Me Renamed',
      content: 'v2',
      published: true,
    });
    expect(updated.slug).toBe('freeze-me');
  });

  it('should redirect the old slug after renaming a published post', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Redirect Source',
      content: 'v1',
      published: true,
    });
    const renamed = await updatePost(req, {
      id: created.id,
      title: 'Redirect Source',
      content: 'v1',
      published: true,
      slug: 'redirect-target',
    });
    expect(renamed.slug).toBe('redirect-target');
    expect(await getRedirectedPostSlug('redirect-source')).toBe(
      'redirect-target'
    );
    expect(await getRedirectedPostSlug('redirect-target')).toBeNull();
    expect(await getRedirectedPostSlug('never-existed')).toBeNull();
  });

  it('should allow renaming back and clear the stale redirect', async () => {
    const req = await buildAdminRequest();
    const posts = await listPublishedPosts();
    const target = posts.find((post) => post.slug === 'redirect-target');
    const renamed = await updatePost(req, {
      id: target!.id,
      title: 'Redirect Source',
      content: 'v2',
      published: true,
      slug: 'redirect-source',
    });
    expect(renamed.slug).toBe('redirect-source');
    expect(await getRedirectedPostSlug('redirect-target')).toBe(
      'redirect-source'
    );
    expect(await getRedirectedPostSlug('redirect-source')).toBeNull();
  });

  it('should reject an explicit slug that is another post redirect', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Redirect Thief',
      content: 'v1',
      published: false,
    });
    await expect(
      updatePost(req, {
        id: created.id,
        title: 'Redirect Thief',
        content: 'v1',
        published: false,
        slug: 'redirect-target',
      })
    ).rejects.toMatchObject({ status: 409 });
  });

  it('should keep the existing slug when a draft title derives none', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Punctuation Draft',
      content: 'v1',
      published: false,
    });
    const updated = await updatePost(req, {
      id: created.id,
      title: '!!!',
      content: 'v2',
      published: false,
    });
    expect(updated.slug).toBe('punctuation-draft');
  });
});

import * as postRedirectModel from 'models/post_redirect_model';

describe('postRedirectModel', () => {
  it('should list redirects by post and update them', async () => {
    const redirects = await postRedirectModel.getAllByPostId(
      (await listPublishedPosts()).find(
        (post) => post.slug === 'redirect-source'
      )!.id
    );
    expect(redirects.length).toBeGreaterThan(0);
    const updated = await postRedirectModel.update({
      ...redirects[0],
      created_at: new Date().toISOString(),
    });
    expect(updated?.old_slug).toBe(redirects[0].old_slug);
    expect(
      await postRedirectModel.update({ ...redirects[0], id: 999999 })
    ).toBeNull();
  });

  it('should return null redirect slug for an unpublished post', async () => {
    const req = await buildAdminRequest();
    const created = await createPost(req, {
      title: 'Soon Unpublished',
      content: 'v1',
      published: true,
    });
    await updatePost(req, {
      id: created.id,
      title: 'Soon Unpublished',
      content: 'v1',
      published: true,
      slug: 'soon-unpublished-moved',
    });
    expect(await getRedirectedPostSlug('soon-unpublished')).toBe(
      'soon-unpublished-moved'
    );
    await updatePost(req, {
      id: created.id,
      title: 'Soon Unpublished',
      content: 'v1',
      published: false,
    });
    expect(await getRedirectedPostSlug('soon-unpublished')).toBeNull();
  });
});

describe('postModel.convertToIso', () => {
  it('should convert dates and pass through strings', () => {
    expect(
      postModel.convertToIso(new Date('2026-01-02T03:04:05.000Z'))
    ).toBe('2026-01-02T03:04:05.000Z');
    expect(postModel.convertToIso('2026-01-02')).toBe('2026-01-02');
  });
});

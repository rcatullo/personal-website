import nock from 'nock';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checkIsEmpty,
  saveOrUnpublishDraft,
  loadDraft,
  publishPost,
  removePost,
  saveDraft,
  unpublishPost,
  writePost,
} from 'services/editor_service';

const origin = 'http://localhost:3000';

afterEach(() => {
  nock.cleanAll();
  window.localStorage.clear();
});

describe('writePost', () => {
  it('should POST a new post and return its id', async () => {
    const scope = nock(origin)
      .post('/api/posts', {
        title: 'Hello',
        content: 'Body',
        published: false,
      })
      .reply(201, { success: true, data: { id: 42 } });
    const result = await writePost({ title: 'Hello', content: 'Body' }, false);
    expect(result.id).toBe(42);
    expect(scope.isDone()).toBe(true);
  });

  it('should PUT an existing post and return its id', async () => {
    const scope = nock(origin)
      .put('/api/posts', {
        title: 'Hello',
        content: 'Body',
        id: 7,
        published: true,
      })
      .reply(200, { success: true, data: { id: 7 } });
    const result = await writePost({ title: 'Hello', content: 'Body', id: 7 }, true);
    expect(result.id).toBe(7);
    expect(scope.isDone()).toBe(true);
  });

  it('should coerce a string id from the url to a number', async () => {
    const scope = nock(origin)
      .put('/api/posts', {
        title: 'Hello',
        content: 'Body',
        id: 116,
        published: false,
      })
      .reply(200, { success: true, data: { id: 116 } });
    const result = await writePost(
      { title: 'Hello', content: 'Body', id: '116' as unknown as number },
      false
    );
    expect(result.id).toBe(116);
    expect(scope.isDone()).toBe(true);
  });

  it('should throw when the response is not ok', async () => {
    nock(origin).post('/api/posts').reply(500, { success: false });
    await expect(
      writePost({ title: 'Hello', content: 'Body' }, false)
    ).rejects.toThrow('Request failed: 500');
  });

  it('should throw when the response has no id', async () => {
    nock(origin).post('/api/posts').reply(201, { success: true, data: {} });
    await expect(
      writePost({ title: 'Hello', content: 'Body' }, false)
    ).rejects.toThrow('Invalid response format: missing data.id');
  });
});

describe('checkIsEmpty', () => {
  it('should return true when the title is blank', () => {
    expect(checkIsEmpty({ title: '  ', content: 'Body' })).toBe(true);
  });

  it('should return true when the content is blank', () => {
    expect(checkIsEmpty({ title: 'Hello', content: '' })).toBe(true);
  });

  it('should return false when title and content are present', () => {
    expect(checkIsEmpty({ title: 'Hello', content: 'Body' })).toBe(false);
  });
});

describe('loadDraft', () => {
  it('should return the draft title and content', async () => {
    nock(origin)
      .get('/api/posts')
      .query({ id: '7' })
      .reply(200, { success: true, data: { title: 'T', content: 'C' } });
    expect(await loadDraft(7)).toEqual({
      kind: 'loaded',
      title: 'T',
      content: 'C',
      version: 1,
      updated_at: '',
      slug: '',
      slug_manual: false,
    });
  });

  it('should report a deleted draft as missing', async () => {
    nock(origin).get('/api/posts').query({ id: '7' }).reply(404, {});
    expect(await loadDraft(7)).toEqual({ kind: 'missing' });
  });

  it('should report other failures as failed', async () => {
    nock(origin).get('/api/posts').query({ id: '7' }).reply(500, {});
    expect(await loadDraft(7)).toEqual({ kind: 'failed' });
  });
});

describe('saveDraft', () => {
  it('should skip the request when the post is empty', async () => {
    expect(await saveDraft({ title: '', content: '' })).toBeUndefined();
    expect(nock.pendingMocks()).toEqual([]);
  });

  it('should save as unpublished and return the id', async () => {
    nock(origin)
      .post('/api/posts', { title: 'T', content: 'C', published: false })
      .reply(201, { success: true, data: { id: 9 } });
    expect((await saveDraft({ title: 'T', content: 'C' }) as { id: number }).id).toBe(9);
  });

  it('should return undefined when saving fails', async () => {
    nock(origin).post('/api/posts').reply(500, {});
    expect(await saveDraft({ title: 'T', content: 'C' })).toBeUndefined();
  });

  it('should report a deleted draft as missing when saving', async () => {
    nock(origin).put('/api/posts').reply(404, {});
    expect(await saveDraft({ title: 'T', content: 'C', id: 7 })).toBe(
      'missing'
    );
  });
});

describe('publishPost', () => {
  it('should publish and return true', async () => {
    nock(origin)
      .post('/api/posts', { title: 'T', content: 'C', published: true })
      .reply(201, { success: true, data: { id: 9 } });
    expect(await publishPost({ title: 'T', content: 'C' })).toBe(true);
  });

  it('should return false without a request when the post is empty', async () => {
    expect(await publishPost({ title: '', content: 'C' })).toBe(false);
    expect(nock.pendingMocks()).toEqual([]);
  });

  it('should return false when publishing fails', async () => {
    nock(origin).post('/api/posts').reply(500, {});
    expect(await publishPost({ title: 'T', content: 'C' })).toBe(false);
  });

  it('should return false when publishing a deleted draft', async () => {
    nock(origin).put('/api/posts').reply(404, {});
    expect(await publishPost({ title: 'T', content: 'C', id: 7 })).toBe(false);
  });
});

describe('unpublishPost', () => {
  it('should read the post then write it back unpublished', async () => {
    nock(origin)
      .get('/api/posts')
      .query({ id: '7' })
      .reply(200, { success: true, data: { title: 'T', content: 'C' } });
    const scope = nock(origin)
      .put('/api/posts', { title: 'T', content: 'C', id: 7, published: false, expected_version: 1 })
      .reply(200, { success: true, data: { id: 7 } });
    expect(await unpublishPost(7)).toBe(true);
    expect(scope.isDone()).toBe(true);
  });

  it('should return false when reading fails', async () => {
    nock(origin).get('/api/posts').query({ id: '7' }).reply(404, {});
    expect(await unpublishPost(7)).toBe(false);
  });

  it('should return false when the post was deleted before writing', async () => {
    nock(origin)
      .get('/api/posts')
      .query({ id: '7' })
      .reply(200, { success: true, data: { title: 'T', content: 'C' } });
    nock(origin).put('/api/posts').reply(404, {});
    expect(await unpublishPost(7)).toBe(false);
  });
});

describe('removePost', () => {
  it('should DELETE the post and return true', async () => {
    const scope = nock(origin)
      .delete('/api/posts', { id: 7 })
      .reply(200, { success: true });
    expect(await removePost(7)).toBe(true);
    expect(scope.isDone()).toBe(true);
  });

  it('should return false when deleting fails', async () => {
    nock(origin).delete('/api/posts').reply(500, {});
    expect(await removePost(7)).toBe(false);
  });

  it('should coerce a string id and treat an already deleted post as deleted', async () => {
    const scope = nock(origin)
      .delete('/api/posts', { id: 116 })
      .reply(404, {});
    expect(await removePost('116' as unknown as number)).toBe(true);
    expect(scope.isDone()).toBe(true);
  });
});

describe('saveOrUnpublishDraft', () => {
  it('should save when the post is already a draft', async () => {
    nock(origin)
      .post('/api/posts')
      .reply(201, { success: true, data: { id: 9 } });
    expect(
      await saveOrUnpublishDraft({ title: 'T', content: 'C', draft: true })
    ).toEqual({ kind: 'saved', id: 9, version: 1, slug: '', slug_manual: false });
  });

  it('should unpublish when the post is published', async () => {
    nock(origin)
      .get('/api/posts')
      .query({ id: '7' })
      .reply(200, { success: true, data: { title: 'T', content: 'C' } });
    nock(origin)
      .put('/api/posts')
      .reply(200, { success: true, data: { id: 7 } });
    expect(
      await saveOrUnpublishDraft({ title: 'T', content: 'C', id: 7, draft: false })
    ).toEqual({ kind: 'unpublished', id: 7 });
  });

  it('should fail when the draft was deleted', async () => {
    nock(origin).put('/api/posts').reply(404, {});
    expect(
      await saveOrUnpublishDraft({ title: 'T', content: 'C', id: 7, draft: true })
    ).toEqual({ kind: 'failed' });
  });

  it('should fail when a draft is empty', async () => {
    expect(
      await saveOrUnpublishDraft({ title: '', content: '', draft: true })
    ).toEqual({ kind: 'failed' });
  });
});

import { autosave } from 'services/editor_service';

describe('autosave', () => {
  it('should skip empty posts without status changes', async () => {
    const statuses: string[] = [];
    await autosave({ title: '', content: '' }, (status) => statuses.push(status), () => undefined);
    expect(statuses).toEqual([]);
  });

  it('should report saving then saved and the new id', async () => {
    nock(origin)
      .post('/api/posts')
      .reply(201, { success: true, data: { id: 11 } });
    const statuses: string[] = [];
    const saved: Array<[number, boolean, number]> = [];
    await autosave(
      { title: 'T', content: 'C' },
      (status) => statuses.push(status),
      (id, isNew, version) => saved.push([id, isNew, version])
    );
    expect(statuses).toEqual(['saving', 'saved']);
    expect(saved).toEqual([[11, true, 1]]);
  });

  it('should report error and missing when the draft was deleted', async () => {
    nock(origin).put('/api/posts').reply(404, {});
    const statuses: string[] = [];
    let missing = false;
    await autosave(
      { title: 'T', content: 'C', id: 3 },
      (status) => statuses.push(status),
      () => undefined,
      () => {
        missing = true;
      }
    );
    expect(statuses).toEqual(['saving', 'error']);
    expect(missing).toBe(true);
  });

  it('should report error when saving fails', async () => {
    nock(origin).post('/api/posts').reply(500, {});
    const statuses: string[] = [];
    await autosave(
      { title: 'T', content: 'C', id: 3 },
      (status) => statuses.push(status),
      () => undefined
    );
    expect(statuses).toEqual(['saving', 'error']);
  });
});

import {
  buildBackupKey,
  checkBackupIsNewer,
  checkIsConflict,
  getDraftOrigin,
  saveLocalVersion,
  PostRequestError,
  readLocalBackup,
  removeLocalBackup,
  writeLocalBackup,
} from 'services/editor_service';

describe('writeLocalBackup', () => {
  it('should store title content version and timestamp under the draft key', () => {
    const backup = writeLocalBackup(
      { title: 'T', content: 'C', id: 7, version: 3 },
      '2026-12-20T00:00:00.000Z'
    );
    expect(backup).toEqual({
      id: 7,
      title: 'T',
      content: 'C',
      version: 3,
      saved_at: '2026-12-20T00:00:00.000Z',
    });
    expect(readLocalBackup(7)).toEqual(backup);
    expect(buildBackupKey(undefined)).toBe('post-draft-backup:new');
    removeLocalBackup(7);
    expect(readLocalBackup(7)).toBeNull();
  });

  it('should return null for missing or malformed backups', () => {
    expect(readLocalBackup(99)).toBeNull();
    window.localStorage.setItem(buildBackupKey(99), 'not json');
    expect(readLocalBackup(99)).toBeNull();
    window.localStorage.setItem(buildBackupKey(99), '{"title":1}');
    expect(readLocalBackup(99)).toBeNull();
  });
});

describe('getDraftOrigin', () => {
  it('should prefer a newer differing local backup', () => {
    const backup = {
      title: 'Local',
      content: 'Mine',
      saved_at: '2026-12-20T01:00:00.000Z',
    };
    expect(
      getDraftOrigin(
        { title: 'Server', content: 'Theirs', updated_at: '2026-12-20T00:00:00.000Z' },
        backup
      )
    ).toBe('local');
    expect(checkBackupIsNewer(backup, undefined)).toBe(true);
    expect(checkBackupIsNewer(null, undefined)).toBe(false);
  });

  it('should prefer the server when the backup is older or identical', () => {
    const server = {
      title: 'Server',
      content: 'Theirs',
      updated_at: '2026-12-20T02:00:00.000Z',
    };
    expect(
      getDraftOrigin(server, {
        title: 'Local',
        content: 'Mine',
        saved_at: '2026-12-20T01:00:00.000Z',
      })
    ).toBe('server');
    expect(
      getDraftOrigin(server, {
        title: 'Server',
        content: 'Theirs',
        saved_at: '2026-12-20T03:00:00.000Z',
      })
    ).toBe('server');
    expect(getDraftOrigin(server, null)).toBe('server');
  });
});

describe('saveDraft conflict', () => {
  it('should keep the local backup and report conflict on 409', async () => {
    nock(origin).put('/api/posts').reply(409, { success: false });
    expect(
      await saveDraft({ title: 'T', content: 'Mine', id: 7, version: 2 })
    ).toBe('conflict');
    expect(readLocalBackup(7)?.content).toBe('Mine');
    expect(checkIsConflict(new PostRequestError(409))).toBe(true);
    expect(checkIsConflict(new PostRequestError(500))).toBe(false);
  });

  it('should keep the local backup when saving fails', async () => {
    nock(origin).put('/api/posts').reply(500, {});
    expect(
      await saveDraft({ title: 'T', content: 'Unsaved', id: 8, version: 1 })
    ).toBeUndefined();
    expect(readLocalBackup(8)?.content).toBe('Unsaved');
  });

  it('should clear the local backup after a successful save', async () => {
    nock(origin)
      .put('/api/posts', {
        title: 'T',
        content: 'C',
        id: 7,
        published: false,
        expected_version: 2,
      })
      .reply(200, {
        success: true,
        data: { id: 7, version: 3, updated_at: '2026-12-20T00:00:00.000Z' },
      });
    const result = await saveDraft({ title: 'T', content: 'C', id: 7, version: 2 });
    expect(result).toEqual({
      id: 7,
      version: 3,
      updated_at: '2026-12-20T00:00:00.000Z',
      slug: '',
      slug_manual: false,
    });
    expect(readLocalBackup(7)).toBeNull();
  });
});

describe('saveLocalVersion', () => {
  it('should save the local copy against the latest server version', async () => {
    nock(origin)
      .get('/api/posts')
      .query({ id: '7' })
      .reply(200, {
        success: true,
        data: { title: 'Theirs', content: 'Theirs', version: 5, updated_at: '2026-12-20T00:00:00.000Z' },
      });
    nock(origin)
      .put('/api/posts', {
        title: 'Mine',
        content: 'Mine',
        id: 7,
        published: false,
        expected_version: 5,
      })
      .reply(200, { success: true, data: { id: 7, version: 6, updated_at: '2026-12-20T01:00:00.000Z' } });
    const result = await saveLocalVersion({
      title: 'Mine',
      content: 'Mine',
      id: 7,
      version: 2,
    });
    expect(result?.version).toBe(6);
    expect(readLocalBackup(7)).toBeNull();
  });

  it('should do nothing without an id', async () => {
    expect(await saveLocalVersion({ title: 'T', content: 'C' })).toBeUndefined();
  });
});

describe('autosave conflict', () => {
  it('should report conflict status and keep the backup', async () => {
    nock(origin).put('/api/posts').reply(409, {});
    const statuses: string[] = [];
    let conflict = false;
    await autosave(
      { title: 'T', content: 'Mine', id: 7, version: 1 },
      (status) => statuses.push(status),
      () => undefined,
      () => undefined,
      () => {
        conflict = true;
      }
    );
    expect(statuses).toEqual(['saving', 'conflict']);
    expect(conflict).toBe(true);
    expect(readLocalBackup(7)?.content).toBe('Mine');
  });
});

import { buildDraftSlug } from 'services/editor_service';

describe('buildDraftSlug', () => {
  it('should derive the slug from the title', () => {
    expect(buildDraftSlug('Hello World')).toBe('hello-world');
  });
});

describe('writePost slug', () => {
  it('should send a manual slug and return the saved slug', async () => {
    const scope = nock(origin)
      .put('/api/posts', {
        title: 'Hello',
        content: 'Body',
        id: 7,
        published: false,
        slug: 'custom',
      })
      .reply(200, {
        success: true,
        data: { id: 7, version: 2, slug: 'custom', slug_manual: true },
      });
    const result = await writePost(
      { title: 'Hello', content: 'Body', id: 7, slug: 'custom', slug_manual: true },
      false
    );
    expect(result.slug).toBe('custom');
    expect(result.slug_manual).toBe(true);
    expect(scope.isDone()).toBe(true);
  });

  it('should omit a derived slug so the server follows the title', async () => {
    const scope = nock(origin)
      .put('/api/posts', {
        title: 'Hello There',
        content: 'Body',
        id: 7,
        published: false,
      })
      .reply(200, {
        success: true,
        data: { id: 7, version: 2, slug: 'hello-there', slug_manual: false },
      });
    const result = await writePost(
      { title: 'Hello There', content: 'Body', id: 7, slug: 'hello', slug_manual: false },
      false
    );
    expect(result.slug).toBe('hello-there');
    expect(scope.isDone()).toBe(true);
  });
});

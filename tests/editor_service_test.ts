import nock from 'nock';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checkIsEmpty,
  handleDraftButton,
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
    const id = await writePost({ title: 'Hello', content: 'Body' }, false);
    expect(id).toBe(42);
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
    const id = await writePost({ title: 'Hello', content: 'Body', id: 7 }, true);
    expect(id).toBe(7);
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
    const id = await writePost(
      { title: 'Hello', content: 'Body', id: '116' as unknown as number },
      false
    );
    expect(id).toBe(116);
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
    expect(await saveDraft({ title: 'T', content: 'C' })).toBe(9);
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
      .put('/api/posts', { title: 'T', content: 'C', id: 7, published: false })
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

describe('handleDraftButton', () => {
  it('should save when the post is already a draft', async () => {
    nock(origin)
      .post('/api/posts')
      .reply(201, { success: true, data: { id: 9 } });
    expect(
      await handleDraftButton({ title: 'T', content: 'C', draft: true })
    ).toEqual({ kind: 'saved', id: 9 });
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
      await handleDraftButton({ title: 'T', content: 'C', id: 7, draft: false })
    ).toEqual({ kind: 'unpublished', id: 7 });
  });

  it('should fail when the draft was deleted', async () => {
    nock(origin).put('/api/posts').reply(404, {});
    expect(
      await handleDraftButton({ title: 'T', content: 'C', id: 7, draft: true })
    ).toEqual({ kind: 'failed' });
  });

  it('should fail when a draft is empty', async () => {
    expect(
      await handleDraftButton({ title: '', content: '', draft: true })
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
    const saved: Array<[number, boolean]> = [];
    await autosave(
      { title: 'T', content: 'C' },
      (status) => statuses.push(status),
      (id, isNew) => saved.push([id, isNew])
    );
    expect(statuses).toEqual(['saving', 'saved']);
    expect(saved).toEqual([[11, true]]);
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

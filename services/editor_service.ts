import { notifyError } from 'external/external_toast';
import { writeError } from 'external/external_logger';
import type { SaveStatus } from 'state/editor_state_actions';

export const AUTOSAVE_DELAY_MS = 1000;

const SAVED_STATUS_MS = 2000;

export class PostRequestError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Request failed: ${status}`);
    this.name = 'PostRequestError';
    this.status = status;
  }
}

export interface EditorPost {
  title: string;
  content: string;
  id?: number;
}

export async function writePost(
  { title, content, id }: EditorPost,
  published: boolean
): Promise<number> {
  const numericId = id === undefined ? undefined : Number(id);
  const res = await fetch(`${window.location.origin}/api/posts`, {
    method: numericId ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, content, id: numericId, published }),
  });
  if (!res.ok) {
    throw new PostRequestError(res.status);
  }
  const response = await res.json();
  if (!response.data?.id) {
    throw new Error('Invalid response format: missing data.id');
  }
  return response.data.id as number;
}

export function checkIsEmpty({ title, content }: EditorPost): boolean {
  return !title.trim() || !content.trim();
}

export function checkIsMissing(error: unknown): boolean {
  return error instanceof PostRequestError && error.status === 404;
}

export type DraftLoadOutcome =
  | { kind: 'loaded'; title: string; content: string }
  | { kind: 'missing' }
  | { kind: 'failed' };

export async function loadDraft(id: number): Promise<DraftLoadOutcome> {
  try {
    const res = await fetch(
      `${window.location.origin}/api/posts?id=${Number(id)}`
    );
    if (!res.ok) {
      throw new PostRequestError(res.status);
    }
    const { data } = await res.json();
    return {
      kind: 'loaded',
      title: data.title ? data.title : '',
      content: data.content ? data.content : '',
    };
  } catch (error) {
    writeError('draft_load_failed', error);
    if (checkIsMissing(error)) {
      notifyError('This draft no longer exists');
      return { kind: 'missing' };
    }
    notifyError('Failed to load draft');
    return { kind: 'failed' };
  }
}

export async function saveDraft(
  post: EditorPost
): Promise<number | 'missing' | undefined> {
  if (checkIsEmpty(post)) {
    return undefined;
  }
  try {
    return await writePost(post, false);
  } catch (error) {
    writeError('draft_save_failed', error);
    if (checkIsMissing(error)) {
      notifyError(
        'This draft no longer exists. Keep typing to save it as a new draft.'
      );
      return 'missing';
    }
    notifyError('Failed to save draft');
    return undefined;
  }
}

export async function publishPost(post: EditorPost): Promise<boolean> {
  if (checkIsEmpty(post)) {
    notifyError('Title and content are required to publish');
    return false;
  }
  try {
    await writePost(post, true);
    return true;
  } catch (error) {
    writeError('post_publish_failed', error);
    notifyError(
      checkIsMissing(error)
        ? 'This draft no longer exists'
        : 'Failed to publish post'
    );
    return false;
  }
}

export async function unpublishPost(id: number): Promise<boolean> {
  try {
    const res = await fetch(
      `${window.location.origin}/api/posts?id=${Number(id)}`,
      {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      }
    );
    if (!res.ok) {
      throw new PostRequestError(res.status);
    }
    const { data } = await res.json();
    await writePost(
      { title: data.title, content: data.content, id: Number(id) },
      false
    );
    return true;
  } catch (error) {
    writeError('post_unpublish_failed', error);
    notifyError(
      checkIsMissing(error)
        ? 'This post no longer exists'
        : 'Failed to convert post to draft'
    );
    return false;
  }
}

export async function removePost(id: number): Promise<boolean> {
  try {
    const res = await fetch(`${window.location.origin}/api/posts`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(id) }),
    });
    if (!res.ok) {
      throw new PostRequestError(res.status);
    }
    return true;
  } catch (error) {
    if (checkIsMissing(error)) {
      return true;
    }
    writeError('post_delete_failed', error);
    notifyError('Failed to delete post');
    return false;
  }
}

export type DraftButtonOutcome =
  | { kind: 'saved'; id: number }
  | { kind: 'unpublished'; id: number }
  | { kind: 'failed' };

export async function handleDraftButton(
  post: EditorPost & { draft: boolean }
): Promise<DraftButtonOutcome> {
  if (!post.draft) {
    const ok = await unpublishPost(post.id as number);
    return ok
      ? { kind: 'unpublished', id: post.id as number }
      : { kind: 'failed' };
  }
  if (checkIsEmpty(post)) {
    notifyError('Title and content are required to save a draft');
    return { kind: 'failed' };
  }
  const id = await saveDraft(post);
  return typeof id === 'number' ? { kind: 'saved', id } : { kind: 'failed' };
}

export async function autosave(
  post: EditorPost,
  onStatus: (status: SaveStatus) => void,
  onSaved: (id: number, isNew: boolean) => void,
  onMissing?: () => void
): Promise<void> {
  if (checkIsEmpty(post)) {
    return;
  }
  onStatus('saving');
  const id = await saveDraft(post);
  if (id === 'missing') {
    onStatus('error');
    onMissing?.();
    return;
  }
  if (!id) {
    onStatus('error');
    return;
  }
  onStatus('saved');
  onSaved(id, !post.id);
  setTimeout(() => onStatus('idle'), SAVED_STATUS_MS);
}

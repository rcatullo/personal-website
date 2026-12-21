import { notifyError } from 'external/external_toast';
import { writeError } from 'external/external_logger';
import type { SaveStatus } from 'app/actions/editor_actions';
import { slugify } from 'app/utils/slugify';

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
  version?: number;
  slug?: string;
  slug_manual?: boolean;
}

export function buildDraftSlug(title: string): string {
  return slugify(title);
}

export interface WritePostResult {
  id: number;
  version: number;
  updated_at: string;
  slug: string;
  slug_manual: boolean;
}

export interface LocalDraftBackup {
  id?: number;
  title: string;
  content: string;
  version?: number;
  slug?: string;
  slug_manual?: boolean;
  saved_at: string;
}

export function buildBackupKey(id?: number): string {
  return `post-draft-backup:${id === undefined ? 'new' : Number(id)}`;
}

export function writeLocalBackup(
  post: EditorPost,
  savedAt: string = new Date().toISOString()
): LocalDraftBackup | null {
  const backup: LocalDraftBackup = {
    title: post.title,
    content: post.content,
    saved_at: savedAt,
  };
  if (post.id !== undefined) backup.id = Number(post.id);
  if (post.version !== undefined) backup.version = post.version;
  if (post.slug !== undefined) backup.slug = post.slug;
  if (post.slug_manual !== undefined) backup.slug_manual = post.slug_manual;
  try {
    window.localStorage.setItem(buildBackupKey(post.id), JSON.stringify(backup));
    return backup;
  } catch (error) {
    writeError('draft_backup_failed', error);
    return null;
  }
}

export function readLocalBackup(id?: number): LocalDraftBackup | null {
  try {
    const raw = window.localStorage.getItem(buildBackupKey(id));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof (parsed as LocalDraftBackup).title !== 'string' ||
      typeof (parsed as LocalDraftBackup).content !== 'string' ||
      typeof (parsed as LocalDraftBackup).saved_at !== 'string'
    ) {
      return null;
    }
    return parsed as LocalDraftBackup;
  } catch (error) {
    writeError('draft_backup_read_failed', error);
    return null;
  }
}

export function removeLocalBackup(id?: number): void {
  try {
    window.localStorage.removeItem(buildBackupKey(id));
  } catch (error) {
    writeError('draft_backup_remove_failed', error);
  }
}

export function checkBackupIsNewer(
  backup: LocalDraftBackup | null,
  serverUpdatedAt?: string
): boolean {
  if (!backup) return false;
  if (!serverUpdatedAt) return true;
  return new Date(backup.saved_at).getTime() > new Date(serverUpdatedAt).getTime();
}

export function getDraftOrigin(
  server: { title: string; content: string; updated_at?: string },
  backup: LocalDraftBackup | null
): 'local' | 'server' {
  if (!backup || !checkBackupIsNewer(backup, server.updated_at)) {
    return 'server';
  }
  return backup.title !== server.title || backup.content !== server.content
    ? 'local'
    : 'server';
}

export async function writePost(
  { title, content, id, version, slug, slug_manual }: EditorPost,
  published: boolean
): Promise<WritePostResult> {
  const numericId = id === undefined ? undefined : Number(id);
  const res = await fetch(`${window.location.origin}/api/posts`, {
    method: numericId ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title,
      content,
      id: numericId,
      published,
      expected_version: numericId ? version : undefined,
      slug: slug_manual && slug ? slug : undefined,
    }),
  });
  if (!res.ok) {
    throw new PostRequestError(res.status);
  }
  const response = await res.json();
  if (!response.data?.id) {
    throw new Error('Invalid response format: missing data.id');
  }
  return {
    id: response.data.id as number,
    version: Number(response.data.version ?? 1),
    updated_at: String(response.data.updated_at ?? ''),
    slug: String(response.data.slug ?? ''),
    slug_manual: Boolean(response.data.slug_manual),
  };
}

export function checkIsEmpty({ title, content }: EditorPost): boolean {
  return !title.trim() || !content.trim();
}

export function checkIsMissing(error: unknown): boolean {
  return error instanceof PostRequestError && error.status === 404;
}

export function checkIsConflict(error: unknown): boolean {
  return error instanceof PostRequestError && error.status === 409;
}

export type DraftLoadOutcome =
  | {
      kind: 'loaded';
      title: string;
      content: string;
      version: number;
      updated_at: string;
      slug: string;
      slug_manual: boolean;
    }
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
      version: Number(data.version ?? 1),
      updated_at: String(data.updated_at ?? ''),
      slug: String(data.slug ?? ''),
      slug_manual: Boolean(data.slug_manual),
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
): Promise<WritePostResult | 'missing' | 'conflict' | undefined> {
  if (checkIsEmpty(post)) {
    return undefined;
  }
  writeLocalBackup(post);
  try {
    const result = await writePost(post, false);
    removeLocalBackup(post.id);
    if (post.id === undefined) removeLocalBackup(result.id);
    return result;
  } catch (error) {
    writeError('draft_save_failed', error);
    if (checkIsConflict(error)) {
      notifyError(
        'This post was changed elsewhere. Your local copy is kept in this browser.'
      );
      return 'conflict';
    }
    if (checkIsMissing(error)) {
      notifyError(
        'This draft no longer exists. Keep typing to save it as a new draft.'
      );
      return 'missing';
    }
    notifyError('Failed to save draft. Your local copy is kept in this browser.');
    return undefined;
  }
}

export async function saveLocalVersion(
  post: EditorPost
): Promise<WritePostResult | undefined> {
  if (post.id === undefined) return undefined;
  writeLocalBackup(post);
  const latest = await loadDraft(Number(post.id));
  if (latest.kind !== 'loaded') return undefined;
  const result = await saveDraft({ ...post, version: latest.version });
  return typeof result === 'object' ? result : undefined;
}

export async function publishPost(post: EditorPost): Promise<boolean> {
  if (checkIsEmpty(post)) {
    notifyError('Title and content are required to publish');
    return false;
  }
  writeLocalBackup(post);
  try {
    await writePost(post, true);
    removeLocalBackup(post.id);
    return true;
  } catch (error) {
    writeError('post_publish_failed', error);
    notifyError(
      checkIsConflict(error)
        ? 'This post was changed elsewhere. Your local copy is kept in this browser.'
        : checkIsMissing(error)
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
      {
        title: data.title,
        content: data.content,
        id: Number(id),
        version: Number(data.version ?? 1),
        slug: String(data.slug ?? ''),
        slug_manual: Boolean(data.slug_manual),
      },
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
  | { kind: 'saved'; id: number; version: number; slug: string; slug_manual: boolean }
  | { kind: 'unpublished'; id: number }
  | { kind: 'failed' };

export async function saveOrUnpublishDraft(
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
  const result = await saveDraft(post);
  return typeof result === 'object'
    ? {
        kind: 'saved',
        id: result.id,
        version: result.version,
        slug: result.slug,
        slug_manual: result.slug_manual,
      }
    : { kind: 'failed' };
}

export async function autosave(
  post: EditorPost,
  onStatus: (status: SaveStatus) => void,
  onSaved: (
    id: number,
    isNew: boolean,
    version: number,
    slug: string,
    slugManual: boolean
  ) => void,
  onMissing?: () => void,
  onConflict?: () => void
): Promise<void> {
  writeLocalBackup(post);
  if (checkIsEmpty(post)) {
    return;
  }
  onStatus('saving');
  const result = await saveDraft(post);
  if (result === 'missing') {
    onStatus('error');
    onMissing?.();
    return;
  }
  if (result === 'conflict') {
    onStatus('conflict');
    onConflict?.();
    return;
  }
  if (!result) {
    onStatus('error');
    return;
  }
  onStatus('saved');
  onSaved(result.id, !post.id, result.version, result.slug, result.slug_manual);
  setTimeout(() => onStatus('idle'), SAVED_STATUS_MS);
}

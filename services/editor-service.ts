import { notifyError } from 'external/toast';
import type { SaveStatus } from 'state/editor/actions';

// Editor service (client): ALL editor business logic lives here —
// empty checks, POST-vs-PUT decision, fetch to the CRUD posts route,
// response parsing, autosave policy, and error surfacing (toast).
// Components only render and dispatch; actions/reducers are dumb.

/** Debounce delay before autosave fires after the last keystroke. */
export const AUTOSAVE_DELAY_MS = 1000;
/** How long the "Saved" status stays before returning to idle. */
const SAVED_STATUS_MS = 2000;

export interface EditorPost {
  title: string;
  content: string;
  id?: number;
}

async function writePost(
  { title, content, id }: EditorPost,
  published: boolean
): Promise<number> {
  const res = await fetch('/api/posts', {
    // No id yet = create (POST); existing id = update (PUT).
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, content, id, published }),
  });
  if (!res.ok) {
    throw new Error(`Request failed: ${res.status}`);
  }
  const response = await res.json();
  if (!response.data?.id) {
    throw new Error('Invalid response format: missing data.id');
  }
  return response.data.id as number;
}

function isEmpty({ title, content }: EditorPost): boolean {
  return !title.trim() || !content.trim();
}

/** Load an existing post (draft or published) into the editor. */
export async function loadDraft(
  id: number
): Promise<{ title: string; content: string } | null> {
  try {
    const res = await fetch(`/api/posts?id=${id}`);
    if (!res.ok) {
      throw new Error(`Failed to fetch draft: ${res.status}`);
    }
    const { data } = await res.json();
    return {
      title: data.title ? data.title : '',
      content: data.content ? data.content : '',
    };
  } catch {
    notifyError('Failed to load draft');
    return null;
  }
}

/**
 * Save as draft. Returns the post id, or undefined when the post is
 * empty (skipped) or the save failed (error already toasted).
 */
export async function saveDraft(
  post: EditorPost
): Promise<number | undefined> {
  if (isEmpty(post)) {
    return undefined;
  }
  try {
    return await writePost(post, false);
  } catch {
    notifyError('Failed to save draft');
    return undefined;
  }
}

/** Publish. Returns true on success; empty posts are rejected. */
export async function publishPost(post: EditorPost): Promise<boolean> {
  if (isEmpty(post)) {
    notifyError('Title and content are required to publish');
    return false;
  }
  try {
    await writePost(post, true);
    return true;
  } catch {
    notifyError('Failed to publish post');
    return false;
  }
}

/**
 * Convert a published post back to a draft: read it, then PUT it
 * back with published=false. Returns true on success.
 */
export async function unpublishPost(id: number): Promise<boolean> {
  try {
    const res = await fetch(`/api/posts?id=${id}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Request failed: ${res.status}`);
    }
    const { data } = await res.json();
    await writePost(
      { title: data.title, content: data.content, id },
      false
    );
    return true;
  } catch {
    notifyError('Failed to convert post to draft');
    return false;
  }
}

/** Delete a post. Returns true on success. */
export async function removePost(id: number): Promise<boolean> {
  try {
    const res = await fetch('/api/posts', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      throw new Error(`Request failed: ${res.status}`);
    }
    return true;
  } catch {
    notifyError('Failed to delete post');
    return false;
  }
}

export type DraftButtonOutcome =
  | { kind: 'saved'; id: number }
  | { kind: 'unpublished'; id: number }
  | { kind: 'failed' };

/**
 * The draft button's decision: a published post converts back to a
 * draft; a draft saves. The component only routes on the outcome.
 */
export async function handleDraftButton(
  post: EditorPost & { draft: boolean }
): Promise<DraftButtonOutcome> {
  if (!post.draft) {
    const ok = await unpublishPost(post.id as number);
    return ok
      ? { kind: 'unpublished', id: post.id as number }
      : { kind: 'failed' };
  }
  if (isEmpty(post)) {
    notifyError('Title and content are required to save a draft');
    return { kind: 'failed' };
  }
  const id = await saveDraft(post);
  return id ? { kind: 'saved', id } : { kind: 'failed' };
}

/**
 * Autosave policy: skip empty posts silently, otherwise save as
 * draft and drive the status indicator (saving -> saved -> idle
 * after a pause, or error). Status transitions are decided here;
 * the component dispatches the finished status. onSaved receives
 * the id and whether this save created the post.
 */
export async function autosave(
  post: EditorPost,
  onStatus: (status: SaveStatus) => void,
  onSaved: (id: number, isNew: boolean) => void
): Promise<void> {
  if (isEmpty(post)) {
    return;
  }
  onStatus('saving');
  const id = await saveDraft(post);
  if (!id) {
    onStatus('error');
    return;
  }
  onStatus('saved');
  onSaved(id, !post.id);
  setTimeout(() => onStatus('idle'), SAVED_STATUS_MS);
}

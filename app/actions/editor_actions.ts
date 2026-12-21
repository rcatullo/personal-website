export const SET_TITLE = 'SET_TITLE';
export const SET_CONTENT = 'SET_CONTENT';
export const SET_ID = 'SET_ID';
export const SET_ACTIVE_TAB = 'SET_ACTIVE_TAB';
export const SET_SAVE_STATUS = 'SET_SAVE_STATUS';
export const SET_VERSION = 'SET_VERSION';
export const SET_CONFLICT = 'SET_CONFLICT';
export const SET_SLUG = 'SET_SLUG';
export const LOAD_DRAFT = 'LOAD_DRAFT';

export type EditorTab = 'edit' | 'preview';
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'conflict';

export interface EditorState {
  title: string;
  content: string;
  id: number | undefined;
  activeTab: EditorTab;
  saveStatus: SaveStatus;
  version: number | undefined;
  conflict: boolean;
  slug: string;
  slugManual: boolean;
}

export type EditorAction =
  | { type: typeof SET_TITLE; payload: { title: string } }
  | { type: typeof SET_CONTENT; payload: { content: string } }
  | { type: typeof SET_ID; payload: { id: number | undefined } }
  | { type: typeof SET_ACTIVE_TAB; payload: { activeTab: EditorTab } }
  | { type: typeof SET_SAVE_STATUS; payload: { saveStatus: SaveStatus } }
  | { type: typeof SET_VERSION; payload: { version: number | undefined } }
  | { type: typeof SET_CONFLICT; payload: { conflict: boolean } }
  | { type: typeof SET_SLUG; payload: { slug: string; slugManual: boolean } }
  | {
      type: typeof LOAD_DRAFT;
      payload: {
        title: string;
        content: string;
        version?: number;
        slug?: string;
        slugManual?: boolean;
      };
    };

export const setTitle = (title: string): EditorAction => ({
  type: SET_TITLE,
  payload: { title },
});

export const setContent = (content: string): EditorAction => ({
  type: SET_CONTENT,
  payload: { content },
});

export const setId = (id: number | undefined): EditorAction => ({
  type: SET_ID,
  payload: { id },
});

export const setActiveTab = (activeTab: EditorTab): EditorAction => ({
  type: SET_ACTIVE_TAB,
  payload: { activeTab },
});

export const setSaveStatus = (saveStatus: SaveStatus): EditorAction => ({
  type: SET_SAVE_STATUS,
  payload: { saveStatus },
});

export const setVersion = (version: number | undefined): EditorAction => ({
  type: SET_VERSION,
  payload: { version },
});

export const setConflict = (conflict: boolean): EditorAction => ({
  type: SET_CONFLICT,
  payload: { conflict },
});

export const setSlug = (slug: string, slugManual: boolean): EditorAction => ({
  type: SET_SLUG,
  payload: { slug, slugManual },
});

export const loadDraft = (
  title: string,
  content: string,
  version?: number,
  slug?: string,
  slugManual?: boolean
): EditorAction => ({
  type: LOAD_DRAFT,
  payload: { title, content, version, slug, slugManual },
});

export default {
  setTitle,
  setContent,
  setId,
  setActiveTab,
  setSaveStatus,
  setVersion,
  setConflict,
  setSlug,
  loadDraft,
};

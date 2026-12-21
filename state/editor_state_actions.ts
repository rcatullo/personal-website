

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
}

export type EditorAction =
  | { type: 'setTitle'; payload: { title: string } }
  | { type: 'setContent'; payload: { content: string } }
  | { type: 'setId'; payload: { id: number | undefined } }
  | { type: 'setActiveTab'; payload: { activeTab: EditorTab } }
  | { type: 'setSaveStatus'; payload: { saveStatus: SaveStatus } }
  | { type: 'setVersion'; payload: { version: number | undefined } }
  | { type: 'setConflict'; payload: { conflict: boolean } }
  | {
      type: 'loadDraft';
      payload: { title: string; content: string; version?: number };
    };

export const setTitle = (title: string): EditorAction => ({
  type: 'setTitle',
  payload: { title },
});

export const setContent = (content: string): EditorAction => ({
  type: 'setContent',
  payload: { content },
});

export const setId = (id: number | undefined): EditorAction => ({
  type: 'setId',
  payload: { id },
});

export const setActiveTab = (activeTab: EditorTab): EditorAction => ({
  type: 'setActiveTab',
  payload: { activeTab },
});

export const setSaveStatus = (saveStatus: SaveStatus): EditorAction => ({
  type: 'setSaveStatus',
  payload: { saveStatus },
});

export const setVersion = (version: number | undefined): EditorAction => ({
  type: 'setVersion',
  payload: { version },
});

export const setConflict = (conflict: boolean): EditorAction => ({
  type: 'setConflict',
  payload: { conflict },
});

export const loadDraft = (
  title: string,
  content: string,
  version?: number
): EditorAction => ({
  type: 'loadDraft',
  payload: { title, content, version },
});

// Dumb action creators: each returns { type, payload } and nothing
// else. All decisions about what the values should be happen in
// services/editor-service.ts (or are the raw value the user typed).

export type EditorTab = 'edit' | 'preview';
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface EditorState {
  title: string;
  content: string;
  id: number | undefined;
  activeTab: EditorTab;
  saveStatus: SaveStatus;
}

export type EditorAction =
  | { type: 'setTitle'; payload: { title: string } }
  | { type: 'setContent'; payload: { content: string } }
  | { type: 'setId'; payload: { id: number | undefined } }
  | { type: 'setActiveTab'; payload: { activeTab: EditorTab } }
  | { type: 'setSaveStatus'; payload: { saveStatus: SaveStatus } }
  | { type: 'loadDraft'; payload: { title: string; content: string } };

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

export const loadDraft = (title: string, content: string): EditorAction => ({
  type: 'loadDraft',
  payload: { title, content },
});

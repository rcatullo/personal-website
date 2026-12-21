import type { EditorAction, EditorState } from './editor_state_actions';

export const createInitialEditorState = (id?: number): EditorState => ({
  title: '',
  content: '',
  id,
  activeTab: 'edit',
  saveStatus: 'idle',
  version: undefined,
  conflict: false,
});

export function reduceEditorState(
  state: EditorState,
  action: EditorAction
): EditorState {
  switch (action.type) {
    case 'setTitle':
      return { ...state, title: action.payload.title };
    case 'setContent':
      return { ...state, content: action.payload.content };
    case 'setId':
      return { ...state, id: action.payload.id };
    case 'setActiveTab':
      return { ...state, activeTab: action.payload.activeTab };
    case 'setSaveStatus':
      return { ...state, saveStatus: action.payload.saveStatus };
    case 'setVersion':
      return { ...state, version: action.payload.version };
    case 'setConflict':
      return { ...state, conflict: action.payload.conflict };
    case 'loadDraft':
      return {
        ...state,
        title: action.payload.title,
        content: action.payload.content,
        version: action.payload.version ?? state.version,
      };
  }
}

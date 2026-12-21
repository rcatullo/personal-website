import type { EditorAction, EditorState } from './editor_state_actions';

export const createInitialEditorState = (id?: number): EditorState => ({
  title: '',
  content: '',
  id,
  activeTab: 'edit',
  saveStatus: 'idle',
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
    case 'loadDraft':
      return {
        ...state,
        title: action.payload.title,
        content: action.payload.content,
      };
  }
}

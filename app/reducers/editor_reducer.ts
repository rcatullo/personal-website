import {
  LOAD_DRAFT,
  SET_ACTIVE_TAB,
  SET_CONFLICT,
  SET_CONTENT,
  SET_ID,
  SET_SAVE_STATUS,
  SET_SLUG,
  SET_TITLE,
  SET_VERSION,
} from 'app/actions/editor_actions';
import type { EditorAction, EditorState } from 'app/actions/editor_actions';

export const createInitialEditorState = (id?: number): EditorState => ({
  title: '',
  content: '',
  id,
  activeTab: 'edit',
  saveStatus: 'idle',
  version: undefined,
  conflict: false,
  slug: '',
  slugManual: false,
});

export function reduceEditorState(
  state: EditorState,
  action: EditorAction
): EditorState {
  switch (action.type) {
    case SET_TITLE:
      return { ...state, title: action.payload.title };
    case SET_CONTENT:
      return { ...state, content: action.payload.content };
    case SET_ID:
      return { ...state, id: action.payload.id };
    case SET_ACTIVE_TAB:
      return { ...state, activeTab: action.payload.activeTab };
    case SET_SAVE_STATUS:
      return { ...state, saveStatus: action.payload.saveStatus };
    case SET_VERSION:
      return { ...state, version: action.payload.version };
    case SET_CONFLICT:
      return { ...state, conflict: action.payload.conflict };
    case SET_SLUG:
      return {
        ...state,
        slug: action.payload.slug,
        slugManual: action.payload.slugManual,
      };
    case LOAD_DRAFT:
      return {
        ...state,
        title: action.payload.title,
        content: action.payload.content,
        version: action.payload.version ?? state.version,
        slug: action.payload.slug ?? state.slug,
        slugManual: action.payload.slugManual ?? state.slugManual,
      };
  }
}

export default reduceEditorState;

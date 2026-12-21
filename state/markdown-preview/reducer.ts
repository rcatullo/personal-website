import type {
  MarkdownPreviewAction,
  MarkdownPreviewState,
} from './actions';

// Strictly dumb reducer: assigns payload fields to state, nothing else.

export const initialMarkdownPreviewState: MarkdownPreviewState = {
  renderedContent: null,
  isLoading: true,
  error: null,
};

export function markdownPreviewReducer(
  state: MarkdownPreviewState,
  action: MarkdownPreviewAction
): MarkdownPreviewState {
  switch (action.type) {
    case 'setPreview':
      return {
        renderedContent: action.payload.renderedContent,
        isLoading: action.payload.isLoading,
        error: action.payload.error,
      };
  }
}

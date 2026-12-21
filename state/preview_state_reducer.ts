import type {
  MarkdownPreviewAction,
  MarkdownPreviewState,
} from './preview_state_actions';

export const initialMarkdownPreviewState: MarkdownPreviewState = {
  renderedContent: null,
  isLoading: true,
  error: null,
};

export function reducePreviewState(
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

import { SET_PREVIEW } from 'app/actions/preview_actions';
import type {
  MarkdownPreviewAction,
  MarkdownPreviewState,
} from 'app/actions/preview_actions';

export const initialState: MarkdownPreviewState = {
  renderedContent: null,
  isLoading: true,
  error: null,
};

export function reducePreviewState(
  state: MarkdownPreviewState,
  action: MarkdownPreviewAction
): MarkdownPreviewState {
  switch (action.type) {
    case SET_PREVIEW:
      return {
        renderedContent: action.payload.renderedContent,
        isLoading: action.payload.isLoading,
        error: action.payload.error,
      };
  }
}

export default reducePreviewState;

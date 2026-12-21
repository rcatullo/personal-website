export const SET_PREVIEW = 'SET_PREVIEW';

import type { ReactNode } from 'react';

export interface MarkdownPreviewState {
  renderedContent: ReactNode;
  isLoading: boolean;
  error: string | null;
}

export type MarkdownPreviewAction = {
  type: typeof SET_PREVIEW;
  payload: MarkdownPreviewState;
};

export const setPreview = (
  payload: MarkdownPreviewState
): MarkdownPreviewAction => ({
  type: SET_PREVIEW,
  payload,
});

export default {
  setPreview,
};

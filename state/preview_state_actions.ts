import type { ReactNode } from 'react';

export interface MarkdownPreviewState {
  renderedContent: ReactNode;
  isLoading: boolean;
  error: string | null;
}

export type MarkdownPreviewAction = {
  type: 'setPreview';
  payload: MarkdownPreviewState;
};

export const setPreview = (
  payload: MarkdownPreviewState
): MarkdownPreviewAction => ({
  type: 'setPreview',
  payload,
});

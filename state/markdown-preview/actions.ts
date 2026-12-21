import type { ReactNode } from 'react';

// Dumb action creators: each returns { type, payload } and nothing
// else. Rendering decisions happen in services/preview-service.ts.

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

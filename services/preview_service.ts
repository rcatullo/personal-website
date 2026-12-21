import type { ReactNode } from 'react';
import type { MarkdownPreviewState } from 'state/preview_state_actions';

export async function renderPreview(
  content: string,
  render: (content: string) => Promise<ReactNode>
): Promise<MarkdownPreviewState> {
  try {
    const renderedContent = await render(content);
    return { renderedContent, isLoading: false, error: null };
  } catch {
    return {
      renderedContent: null,
      isLoading: false,
      error: 'Failed to render markdown preview',
    };
  }
}

import { CustomMDX } from 'app/components/mdx_component';
import type { MarkdownPreviewState } from 'state/preview_state_actions';

export async function renderPreview(
  content: string
): Promise<MarkdownPreviewState> {
  try {
    const renderedContent = await CustomMDX(content);
    return { renderedContent, isLoading: false, error: null };
  } catch {
    return {
      renderedContent: null,
      isLoading: false,
      error: 'Failed to render markdown preview',
    };
  }
}

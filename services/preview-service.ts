import { CustomMDX } from 'app/components/mdx';
import type { MarkdownPreviewState } from 'state/markdown-preview/actions';

// Preview service (client): compiles editor markdown to rendered
// output (via the MDX component map, which wraps external/mdx) and
// decides the preview state. Errors stay inline in the preview —
// no toast, since invalid markdown is routine while typing.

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

import type { ReactNode } from 'react';
import type { MarkdownPreviewState } from 'app/actions/preview_actions';
import { ValidationError } from './service_errors';

export const MAX_PREVIEW_CONTENT_LENGTH = 200_000;

export function validatePreviewContent(input: unknown): string {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('Request body must be a JSON object');
  }
  for (const field of Object.keys(input)) {
    if (field !== 'content') {
      throw new ValidationError('Unknown field in request body');
    }
  }
  const { content } = input as Record<string, unknown>;
  if (typeof content !== 'string') {
    throw new ValidationError('Content is required');
  }
  if (content.length > MAX_PREVIEW_CONTENT_LENGTH) {
    throw new ValidationError(
      `Content must be at most ${MAX_PREVIEW_CONTENT_LENGTH} characters`
    );
  }
  return content;
}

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

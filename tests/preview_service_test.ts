import { describe, expect, it } from 'vitest';
import { renderPreview } from 'services/preview_service';

describe('renderPreview', () => {
  it('should return rendered content with no error', async () => {
    const state = await renderPreview('hello', async (content) => content);
    expect(state).toEqual({
      renderedContent: 'hello',
      isLoading: false,
      error: null,
    });
  });

  it('should return an error state when rendering throws', async () => {
    const state = await renderPreview('hello', async () => {
      throw new Error('bad mdx');
    });
    expect(state).toEqual({
      renderedContent: null,
      isLoading: false,
      error: 'Failed to render markdown preview',
    });
  });
});

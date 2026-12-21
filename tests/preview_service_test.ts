import { describe, expect, it } from 'vitest';
import {
  renderPreview,
  validatePreviewContent,
} from 'services/preview_service';
import { ValidationError } from 'services/service_errors';

describe('renderPreview', () => {
  it('should return rendered content with no error', async () => {
    const state = await renderPreview('# Test', async (content) => content);
    expect(state).toEqual({
      renderedContent: '# Test',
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

describe('validatePreviewContent', () => {
  it('should return the content string', () => {
    expect(validatePreviewContent({ content: '# Test' })).toBe('# Test');
  });

  it('should reject a non-object body', () => {
    expect(() => validatePreviewContent('hello')).toThrow(ValidationError);
    expect(() => validatePreviewContent(null)).toThrow(ValidationError);
    expect(() => validatePreviewContent([])).toThrow(ValidationError);
  });

  it('should reject missing or non-string content', () => {
    expect(() => validatePreviewContent({})).toThrow('Content is required');
    expect(() => validatePreviewContent({ content: 7 })).toThrow(
      'Content is required'
    );
  });

  it('should reject content over the length cap', () => {
    expect(() =>
      validatePreviewContent({ content: 'x'.repeat(200_001) })
    ).toThrow('Content must be at most 200000 characters');
  });
});

'use client';

import React, { useEffect, useReducer } from 'react';
import * as previewService from 'services/preview-service';
import { setPreview } from 'state/markdown-preview/actions';
import {
  initialMarkdownPreviewState,
  markdownPreviewReducer,
} from 'state/markdown-preview/reducer';

interface MarkdownRendererProps {
  content: string;
}

/**
 * Renders a markdown string as HTML with KaTeX math support.
 * Render + dispatch only: compilation and error decisions live in
 * services/preview-service.ts; state in the dumb markdown-preview
 * reducer. The isMounted guard is lifecycle wiring, not logic.
 */
export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const [state, dispatch] = useReducer(
    markdownPreviewReducer,
    initialMarkdownPreviewState
  );

  useEffect(() => {
    let isMounted = true;

    previewService.renderPreview(content).then((preview) => {
      if (isMounted) {
        dispatch(setPreview(preview));
      }
    });

    return () => {
      isMounted = false;
    };
  }, [content]);

  if (state.isLoading) {
    return <div className="text-subtle">Loading...</div>;
  }

  if (state.error) {
    return <div className="text-error">{state.error}</div>;
  }

  return state.renderedContent;
}

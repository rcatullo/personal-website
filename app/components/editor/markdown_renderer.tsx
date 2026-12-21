'use client';

import React, { useEffect, useReducer } from 'react';
import * as previewService from 'services/preview_service';
import { renderPreviewAction } from './preview_action';
import { setPreview } from 'state/preview_state_actions';
import {
  initialMarkdownPreviewState,
  reducePreviewState,
} from 'state/preview_state_reducer';

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const [state, dispatch] = useReducer(
    reducePreviewState,
    initialMarkdownPreviewState
  );

  useEffect(() => {
    let isMounted = true;

    previewService.renderPreview(content, renderPreviewAction).then((preview) => {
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

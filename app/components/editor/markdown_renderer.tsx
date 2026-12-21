'use client';

import React, { useEffect, useReducer } from 'react';
import * as previewService from 'services/preview_service';
import { renderPreviewAction } from './preview_action';
import { setPreview } from 'app/actions/preview_actions';
import {
  initialState,
  reducePreviewState,
} from 'app/reducers/preview_reducer';

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const [state, dispatch] = useReducer(
    reducePreviewState,
    initialState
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

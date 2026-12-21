'use client';
import React, { useCallback, useEffect, useReducer, FormEvent } from 'react';
import { MdxEditor } from '../editor/mdx_editor';
import Actions from './drafting_actions';
import { useRouter } from 'next/navigation';
import * as editorService from 'services/editor_service';
import { loadDraft, setContent, setId, setTitle } from 'state/editor_state_actions';
import { reduceEditorState, createInitialEditorState } from 'state/editor_state_reducer';

interface PostFormProps {
  params?: { id: number };
}

export function PostForm({ params }: PostFormProps) {
  const [state, dispatch] = useReducer(
    reduceEditorState,
    createInitialEditorState(params?.id)
  );
  const router = useRouter();

  const handleContentChange = useCallback((newContent: string) => {
    dispatch(setContent(newContent));
  }, []);

  const handleTitleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dispatch(setTitle(e.target.value));
    },
    []
  );

  useEffect(() => {
    if (state.id) {

      editorService.loadDraft(state.id).then((draft) => {
        if (draft.kind === 'loaded') {
          dispatch(loadDraft(draft.title, draft.content));
        } else if (draft.kind === 'missing') {
          dispatch(setId(undefined));
        }
      });
    }

  }, []);

  const handlePublish = (e: FormEvent) => {
    e.preventDefault();
  };

  return (
    <form onSubmit={handlePublish}>
      <h1 className="title font-semibold text-2xl tracking-tighter">
        <input
          id="title"
          className="focus:outline-none placeholder-ink dark:placeholder-ink-inverse bg-transparent"
          value={state.title}
          onChange={handleTitleChange}
          placeholder="[Title]"
        />
      </h1>
      <div className="flex justify-between items-center mt-2 mb-8 text-sm">
        <p className="text-sm text-muted dark:text-muted-on-dark">
          {new Date().toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </p>
      </div>
      <MdxEditor
        state={state}
        dispatch={dispatch}
        onContentChange={handleContentChange}
        onSaveSuccess={(newId, isNew) => {
          dispatch(setId(newId));
          if (isNew) {
            router.push(`/stacks/new-post/${newId}`);
          }
        }}
        onDraftMissing={() => dispatch(setId(undefined))}
      />
      <Actions
        params={{
          id: state.id,
          title: state.title,
          content: state.content,
          draft: true,
        }}
        setId={(newId) => dispatch(setId(newId))}
      />
    </form>
  );
}

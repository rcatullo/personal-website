'use client';
import React, { useCallback, useEffect, useReducer, FormEvent } from 'react';
import { MdxEditor } from '../editor/mdx-editor';
import Actions from './actions';
import { useRouter } from 'next/navigation';
import * as editorService from 'services/editor-service';
import { loadDraft, setContent, setId, setTitle } from 'state/editor/actions';
import { editorReducer, initialEditorState } from 'state/editor/reducer';

interface PostFormProps {
  params?: { id: number };
}

// Render + dispatch only: state lives in the dumb editor reducer,
// all logic (loading, autosave, save/publish/delete) in
// services/editor-service.ts.
export function PostForm({ params }: PostFormProps) {
  const [state, dispatch] = useReducer(
    editorReducer,
    initialEditorState(params?.id)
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
      // Drafts are admin-only; the service fetches through the
      // authenticated API route instead of querying the database.
      editorService.loadDraft(state.id).then((draft) => {
        if (draft) {
          dispatch(loadDraft(draft.title, draft.content));
        }
      });
    }
    // Load once for the id the form opened with; later id changes
    // come from autosave creating the post, which must not reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

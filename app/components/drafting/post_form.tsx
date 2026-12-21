'use client';
import React, { useCallback, useEffect, useReducer, FormEvent } from 'react';
import { MdxEditor } from '../editor/mdx_editor';
import Actions from './drafting_actions';
import { useRouter } from 'next/navigation';
import * as editorService from 'services/editor_service';
import {
  loadDraft,
  setContent,
  setId,
  setTitle,
  setVersion,
} from 'app/actions/editor_actions';
import { reduceEditorState, createInitialEditorState } from 'app/reducers/editor_reducer';

interface PostFormProps {
  params?: { id: number };
}

export function PostForm({ params }: PostFormProps) {
  const [state, dispatch] = useReducer(
    reduceEditorState,
    createInitialEditorState(params?.id)
  );
  const router = useRouter();

  const handleContentChange = useCallback(
    (newContent: string) => {
      dispatch(setContent(newContent));
      editorService.writeLocalBackup({
        title: state.title,
        content: newContent,
        id: state.id,
        version: state.version,
      });
    },
    [state.title, state.id, state.version]
  );

  const handleTitleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dispatch(setTitle(e.target.value));
      editorService.writeLocalBackup({
        title: e.target.value,
        content: state.content,
        id: state.id,
        version: state.version,
      });
    },
    [state.content, state.id, state.version]
  );

  useEffect(() => {
    if (state.id) {
      editorService.loadDraft(state.id).then((draft) => {
        if (draft.kind === 'loaded') {
          const backup = editorService.readLocalBackup(state.id);
          if (editorService.getDraftOrigin(draft, backup) === 'local' && backup) {
            dispatch(loadDraft(backup.title, backup.content, draft.version));
          } else {
            dispatch(loadDraft(draft.title, draft.content, draft.version));
          }
        } else if (draft.kind === 'missing') {
          const backup = editorService.readLocalBackup(state.id);
          if (backup) {
            dispatch(loadDraft(backup.title, backup.content));
          }
          dispatch(setId(undefined));
          dispatch(setVersion(undefined));
        } else {
          const backup = editorService.readLocalBackup(state.id);
          if (backup) {
            dispatch(loadDraft(backup.title, backup.content, backup.version));
          }
        }
      });
    } else {
      const backup = editorService.readLocalBackup(undefined);
      if (backup && (backup.title || backup.content)) {
        dispatch(loadDraft(backup.title, backup.content));
      }
    }
  }, []);

  const publishCurrentDraft = (e: FormEvent) => {
    e.preventDefault();
  };

  return (
    <form onSubmit={publishCurrentDraft}>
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
        onSaveSuccess={(newId, isNew, version) => {
          dispatch(setId(newId));
          dispatch(setVersion(version));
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
          version: state.version,
          draft: true,
        }}
        setId={(newId) => dispatch(setId(newId))}
        setVersion={(version) => dispatch(setVersion(version))}
      />
    </form>
  );
}

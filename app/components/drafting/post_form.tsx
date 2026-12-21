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
  setSlug,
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
        slug: state.slug,
        slug_manual: state.slugManual,
      });
    },
    [state.title, state.id, state.version, state.slug, state.slugManual]
  );

  const handleTitleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dispatch(setTitle(e.target.value));
      const slug = state.slugManual
        ? state.slug
        : editorService.buildDraftSlug(e.target.value);
      if (!state.slugManual) {
        dispatch(setSlug(slug, false));
      }
      editorService.writeLocalBackup({
        title: e.target.value,
        content: state.content,
        id: state.id,
        version: state.version,
        slug,
        slug_manual: state.slugManual,
      });
    },
    [state.content, state.id, state.version, state.slug, state.slugManual]
  );

  const handleSlugChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dispatch(setSlug(e.target.value, true));
      editorService.writeLocalBackup({
        title: state.title,
        content: state.content,
        id: state.id,
        version: state.version,
        slug: e.target.value,
        slug_manual: true,
      });
    },
    [state.title, state.content, state.id, state.version]
  );

  useEffect(() => {
    if (state.id) {
      editorService.loadDraft(state.id).then((draft) => {
        if (draft.kind === 'loaded') {
          const backup = editorService.readLocalBackup(state.id);
          if (editorService.getDraftOrigin(draft, backup) === 'local' && backup) {
            dispatch(
              loadDraft(
                backup.title,
                backup.content,
                draft.version,
                backup.slug ?? draft.slug,
                backup.slug_manual ?? draft.slug_manual
              )
            );
          } else {
            dispatch(
              loadDraft(
                draft.title,
                draft.content,
                draft.version,
                draft.slug,
                draft.slug_manual
              )
            );
          }
        } else if (draft.kind === 'missing') {
          const backup = editorService.readLocalBackup(state.id);
          if (backup) {
            dispatch(
              loadDraft(
                backup.title,
                backup.content,
                undefined,
                backup.slug,
                backup.slug_manual
              )
            );
          }
          dispatch(setId(undefined));
          dispatch(setVersion(undefined));
        } else {
          const backup = editorService.readLocalBackup(state.id);
          if (backup) {
            dispatch(
              loadDraft(
                backup.title,
                backup.content,
                backup.version,
                backup.slug,
                backup.slug_manual
              )
            );
          }
        }
      });
    } else {
      const backup = editorService.readLocalBackup(undefined);
      if (backup && (backup.title || backup.content)) {
        dispatch(
          loadDraft(
            backup.title,
            backup.content,
            undefined,
            backup.slug,
            backup.slug_manual
          )
        );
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
      <div className="flex items-center gap-2 -mt-4 mb-8 text-sm">
        <label htmlFor="slug" className="text-muted dark:text-muted-on-dark">
          /stacks/
        </label>
        <input
          id="slug"
          className="focus:outline-none placeholder-ink dark:placeholder-ink-inverse bg-transparent"
          value={state.slug}
          onChange={handleSlugChange}
          placeholder="post-slug"
        />
      </div>
      <MdxEditor
        state={state}
        dispatch={dispatch}
        onContentChange={handleContentChange}
        onSaveSuccess={(newId, isNew, version, slug, slugManual) => {
          dispatch(setId(newId));
          dispatch(setVersion(version));
          if (!state.slugManual) {
            dispatch(setSlug(slug, slugManual));
          }
          if (isNew) {
            router.replace(`/stacks/new-post/${newId}`);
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
          slug: state.slug,
          slugManual: state.slugManual,
          draft: true,
        }}
        setId={(newId) => dispatch(setId(newId))}
        setVersion={(version) => dispatch(setVersion(version))}
        setSlug={(slug, slugManual) => {
          if (!state.slugManual) {
            dispatch(setSlug(slug, slugManual));
          }
        }}
      />
    </form>
  );
}

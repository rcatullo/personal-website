'use client';
import React, { useCallback, type Dispatch } from 'react';
import { EditorTabs } from './editor_tabs';
import { EditorContent } from './editor_content';
import { useDebounce } from 'app/hooks/use_debounce';
import StatusIndicator from '../ui/ui_status_indicator';
import * as editorService from 'services/editor_service';
import {
  setActiveTab,
  setConflict,
  setSaveStatus,
  setVersion,
  type EditorAction,
  type EditorState,
  type EditorTab,
} from 'app/actions/editor_actions';

interface MdxEditorProps {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  onContentChange: (newVal: string) => void;
  onSaveSuccess?: (
    id: number,
    isNew: boolean,
    version: number,
    slug: string,
    slugManual: boolean
  ) => void;
  onDraftMissing?: () => void;
}

export function MdxEditor({
  state,
  dispatch,
  onContentChange,
  onSaveSuccess,
  onDraftMissing,
}: MdxEditorProps) {
  const autosaveDraft = useDebounce((content: string) => {
    editorService.autosave(
      {
        title: state.title,
        content,
        id: state.id,
        version: state.version,
        slug: state.slug,
        slug_manual: state.slugManual,
      },
      (status) => dispatch(setSaveStatus(status)),
      (id, isNew, version, slug, slugManual) => {
        dispatch(setVersion(version));
        dispatch(setConflict(false));
        onSaveSuccess?.(id, isNew, version, slug, slugManual);
      },
      () => onDraftMissing?.(),
      () => dispatch(setConflict(true))
    );
  }, editorService.AUTOSAVE_DELAY_MS);

  const updateEditorContent = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onContentChange(e.target.value);
      autosaveDraft(e.target.value);
    },
    [onContentChange, autosaveDraft]
  );

  const updateActiveTab = useCallback(
    (tab: EditorTab) => {
      dispatch(setActiveTab(tab));
    },
    [dispatch]
  );

  const saveKeptVersion = useCallback(async () => {
    const result = await editorService.saveLocalVersion({
      title: state.title,
      content: state.content,
      id: state.id,
      version: state.version,
      slug: state.slug,
      slug_manual: state.slugManual,
    });
    if (result) {
      dispatch(setVersion(result.version));
      dispatch(setConflict(false));
      dispatch(setSaveStatus('saved'));
    }
  }, [dispatch, state.title, state.content, state.id, state.version, state.slug, state.slugManual]);

  const removeBackupAndReload = useCallback(() => {
    editorService.removeLocalBackup(state.id);
    window.location.reload();
  }, [state.id]);

  return (
    <div className="flex flex-col h-full">
      {state.conflict ? (
        <div
          role="alert"
          className="mb-4 rounded border border-current p-3 text-sm"
        >
          <p>
            This post was changed elsewhere. Your version is kept in this
            browser and has not overwritten the latest saved version.
          </p>
          <div className="mt-2 flex gap-3">
            <button type="button" onClick={saveKeptVersion} className="underline">
              Keep my version
            </button>
            <button
              type="button"
              onClick={removeBackupAndReload}
              className="underline"
            >
              Discard mine and reload latest
            </button>
          </div>
        </div>
      ) : null}
      <div className="flex-1 overflow-auto">
        <EditorContent
          activeTab={state.activeTab}
          value={state.content}
          onChange={updateEditorContent}
          previewContent={state.content}
        />
      </div>

      <div className="flex items-center justify-between mb-4">
        <EditorTabs activeTab={state.activeTab} onTabChange={updateActiveTab} />
        <StatusIndicator status={state.saveStatus} />
      </div>
    </div>
  );
}

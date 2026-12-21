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
  const debouncedAutosave = useDebounce((content: string) => {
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

  const handleEditorChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onContentChange(e.target.value);
      debouncedAutosave(e.target.value);
    },
    [onContentChange, debouncedAutosave]
  );

  const handleTabChange = useCallback(
    (tab: EditorTab) => {
      dispatch(setActiveTab(tab));
    },
    [dispatch]
  );

  const handleKeepMine = useCallback(async () => {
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

  const handleDiscardAndReload = useCallback(() => {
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
            <button type="button" onClick={handleKeepMine} className="underline">
              Keep my version
            </button>
            <button
              type="button"
              onClick={handleDiscardAndReload}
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
          onChange={handleEditorChange}
          previewContent={state.content}
        />
      </div>

      <div className="flex items-center justify-between mb-4">
        <EditorTabs activeTab={state.activeTab} onTabChange={handleTabChange} />
        <StatusIndicator status={state.saveStatus} />
      </div>
    </div>
  );
}

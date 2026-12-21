'use client';
import React, { useCallback, type Dispatch } from 'react';
import { EditorTabs } from './editor-tabs';
import { EditorContent } from './editor-content';
import { useDebounce } from 'app/hooks/use-debounce';
import StatusIndicator from '../ui/status-indicator';
import * as editorService from 'services/editor-service';
import {
  setActiveTab,
  setSaveStatus,
  type EditorAction,
  type EditorState,
  type EditorTab,
} from 'state/editor/actions';

interface MdxEditorProps {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  onContentChange: (newVal: string) => void;
  onSaveSuccess?: (id: number, isNew: boolean) => void;
}

/**
 * MDX editor with edit/preview tabs. Render + dispatch only: state
 * lives in the dumb editor reducer (owned by PostForm), autosave
 * policy in services/editor-service.ts. The debounce hook is a dumb
 * timer; the delay comes from the service. Preview renders the same
 * content being edited (the old duplicate previewContent state was
 * always kept in sync with value, so it is gone).
 */
export function MdxEditor({
  state,
  dispatch,
  onContentChange,
  onSaveSuccess,
}: MdxEditorProps) {
  const debouncedAutosave = useDebounce((content: string) => {
    editorService.autosave(
      { title: state.title, content, id: state.id },
      (status) => dispatch(setSaveStatus(status)),
      (id, isNew) => onSaveSuccess?.(id, isNew)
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

  return (
    <div className="flex flex-col h-full">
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

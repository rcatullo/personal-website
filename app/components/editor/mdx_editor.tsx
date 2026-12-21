'use client';
import React, { useCallback, type Dispatch } from 'react';
import { EditorTabs } from './editor_tabs';
import { EditorContent } from './editor_content';
import { useDebounce } from 'app/hooks/use_debounce';
import StatusIndicator from '../ui/ui_status_indicator';
import * as editorService from 'services/editor_service';
import {
  setActiveTab,
  setSaveStatus,
  type EditorAction,
  type EditorState,
  type EditorTab,
} from 'state/editor_state_actions';

interface MdxEditorProps {
  state: EditorState;
  dispatch: Dispatch<EditorAction>;
  onContentChange: (newVal: string) => void;
  onSaveSuccess?: (id: number, isNew: boolean) => void;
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
      { title: state.title, content, id: state.id },
      (status) => dispatch(setSaveStatus(status)),
      (id, isNew) => onSaveSuccess?.(id, isNew),
      () => onDraftMissing?.()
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

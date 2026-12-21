import { describe, expect, it } from 'vitest';
import {
  loadDraft,
  setActiveTab,
  setContent,
  setId,
  setConflict,
  setSaveStatus,
  setSlug,
  setTitle,
  setVersion,
} from 'app/actions/editor_actions';
import {
  createInitialEditorState,
  reduceEditorState,
} from 'app/reducers/editor_reducer';
import { setList, setPage } from 'app/actions/posts_list_actions';
import { reducePostsListState } from 'app/reducers/posts_list_reducer';
import { setPreview } from 'app/actions/preview_actions';
import {
  initialState,
  reducePreviewState,
} from 'app/reducers/preview_reducer';

describe('reduceEditorState', () => {
  it('should assign the title from setTitle', () => {
    const state = reduceEditorState(createInitialEditorState(), setTitle('T'));
    expect(state.title).toBe('T');
    expect(state.content).toBe('');
  });

  it('should assign content, id, tab and save status', () => {
    let state = createInitialEditorState();
    state = reduceEditorState(state, setContent('C'));
    state = reduceEditorState(state, setId(7));
    state = reduceEditorState(state, setActiveTab('preview'));
    state = reduceEditorState(state, setSaveStatus('saved'));
    expect(state).toEqual({
      title: '',
      content: 'C',
      id: 7,
      activeTab: 'preview',
      saveStatus: 'saved',
      version: undefined,
      conflict: false,
      slug: '',
      slugManual: false,
    });
  });

  it('should assign version and conflict', () => {
    let state = createInitialEditorState(7);
    state = reduceEditorState(state, setVersion(4));
    state = reduceEditorState(state, setConflict(true));
    expect(state.version).toBe(4);
    expect(state.conflict).toBe(true);
  });

  it('should assign title and content from loadDraft', () => {
    const state = reduceEditorState(
      createInitialEditorState(7),
      loadDraft('T', 'C')
    );
    expect(state.title).toBe('T');
    expect(state.content).toBe('C');
    expect(state.id).toBe(7);
  });
});

describe('createInitialEditorState', () => {
  it('should start empty in edit tab with idle status', () => {
    expect(createInitialEditorState()).toEqual({
      title: '',
      content: '',
      id: undefined,
      activeTab: 'edit',
      saveStatus: 'idle',
      version: undefined,
      conflict: false,
      slug: '',
      slugManual: false,
    });
  });
});

describe('reducePostsListState', () => {
  it('should assign the whole list from setList', () => {
    const list = {
      posts: [],
      drafts: [],
      currentPage: 1,
      paginatedPosts: [],
      totalPages: 0,
    };
    const state = reducePostsListState(
      { posts: [], drafts: [], currentPage: 9, paginatedPosts: [], totalPages: 9 },
      setList(list)
    );
    expect(state).toEqual(list);
  });

  it('should assign page fields from setPage and keep posts', () => {
    const posts = [
      {
        id: 1,
        title: 'T',
        slug: 't',
        published_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ];
    const state = reducePostsListState(
      { posts, drafts: [], currentPage: 1, paginatedPosts: posts, totalPages: 1 },
      setPage({ currentPage: 2, paginatedPosts: [], totalPages: 1 })
    );
    expect(state.currentPage).toBe(2);
    expect(state.posts).toEqual(posts);
  });
});

describe('reducePreviewState', () => {
  it('should assign the preview payload', () => {
    const state = reducePreviewState(
      initialState,
      setPreview({ renderedContent: 'x', isLoading: false, error: null })
    );
    expect(state).toEqual({
      renderedContent: 'x',
      isLoading: false,
      error: null,
    });
  });
});

describe('setSlug', () => {
  it('should assign slug and manual flag', () => {
    const state = reduceEditorState(
      createInitialEditorState(),
      setSlug('my-slug', true)
    );
    expect(state.slug).toBe('my-slug');
    expect(state.slugManual).toBe(true);
  });

  it('should assign slug fields from loadDraft', () => {
    const state = reduceEditorState(
      createInitialEditorState(7),
      loadDraft('T', 'C', 2, 't-slug', true)
    );
    expect(state.slug).toBe('t-slug');
    expect(state.slugManual).toBe(true);
    expect(state.version).toBe(2);
  });
});

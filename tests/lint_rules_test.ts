import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import {
  checkBannedNameWord,
  checkStartsWithVerb,
  noBannedNameWordsRule,
  noCommentsRule,
  noUnexportedFunctionsRule,
  snakeCaseFileNameRule,
  verbFirstFunctionRule,
} from '../lint/lint_rules.mjs';
import {
  buildCoveredLines,
  computePatchCoverage,
  parseAddedLines,
} from '../scripts/check_patch_coverage.mjs';

export function lintCode(code: string, filename: string) {
  const linter = new Linter();
  return linter.verify(
    code,
    {
      files: ['**/*.ts', '**/*.tsx'],
      languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
      plugins: {
        local: {
          rules: {
            'no-comments': noCommentsRule,
            'no-banned-name-words': noBannedNameWordsRule,
            'snake-case-file-name': snakeCaseFileNameRule,
            'verb-first-function': verbFirstFunctionRule,
            'no-unexported-functions': noUnexportedFunctionsRule,
          },
        },
      },
      rules: {
        'local/no-comments': 'error',
        'local/no-banned-name-words': 'error',
        'local/snake-case-file-name': 'error',
        'local/verb-first-function': 'error',
        'local/no-unexported-functions': 'error',
      },
    },
    { filename }
  );
}

describe('checkStartsWithVerb', () => {
  it('should accept verb-first names', () => {
    expect(checkStartsWithVerb('getPost')).toBe(true);
    expect(checkStartsWithVerb('add')).toBe(true);
    expect(checkStartsWithVerb('slugify')).toBe(true);
  });

  it('should reject noun-first names', () => {
    expect(checkStartsWithVerb('postList')).toBe(false);
    expect(checkStartsWithVerb('getter')).toBe(false);
  });
});

describe('checkBannedNameWord', () => {
  it('should find banned words in function names', () => {
    expect(checkBannedNameWord('handleDraftButton')).toBe('handle');
    expect(checkBannedNameWord('getDraftSource')).toBe('source');
  });

  it('should accept exact verb-first names', () => {
    expect(checkBannedNameWord('saveOrUnpublishDraft')).toBeUndefined();
    expect(checkBannedNameWord('getDraftOrigin')).toBeUndefined();
  });

  it('should report banned words through the lint rule', () => {
    const messages = lintCode(
      'export function processPost() { return 1; }\n',
      'post_service.ts'
    );
    expect(
      messages.filter(
        (message) => message.ruleId === 'local/no-banned-name-words'
      )
    ).toHaveLength(1);
  });
});

describe('noCommentsRule', () => {
  it('should report line and block comments', () => {
    const messages = lintCode('// hi\nexport const x = 1;\n/* there */\n', 'thing_util.ts');
    expect(messages.filter((message) => message.ruleId === 'local/no-comments')).toHaveLength(2);
  });

  it('should allow comment-free code', () => {
    expect(lintCode('export const x = 1;\n', 'thing_util.ts')).toEqual([]);
  });
});

describe('snakeCaseFileNameRule', () => {
  it('should report kebab-case and camelCase file names', () => {
    expect(
      lintCode('export const x = 1;\n', 'thing-util.ts').map((message) => message.ruleId)
    ).toContain('local/snake-case-file-name');
    expect(
      lintCode('export const x = 1;\n', 'thingUtil.ts').map((message) => message.ruleId)
    ).toContain('local/snake-case-file-name');
  });

  it('should allow snake_case and Next-required file names', () => {
    expect(lintCode('export const x = 1;\n', 'thing_util.ts')).toEqual([]);
    expect(lintCode('export const x = 1;\n', 'page.tsx')).toEqual([]);
  });
});

describe('verbFirstFunctionRule', () => {
  it('should report noun-first functions', () => {
    const messages = lintCode('export function postList() {}\n', 'thing_util.ts');
    expect(messages.map((message) => message.ruleId)).toContain(
      'local/verb-first-function'
    );
  });

  it('should allow verb functions, components and route handlers', () => {
    expect(lintCode('export function getPost() {}\n', 'thing_util.ts')).toEqual([]);
    expect(lintCode('export function PostForm() {}\n', 'thing_util.ts')).toEqual([]);
    expect(lintCode('export function GET() {}\n', 'route.ts')).toEqual([]);
    expect(lintCode('export const setTitle = () => 1;\n', 'thing_util.ts')).toEqual([]);
  });
});

describe('noUnexportedFunctionsRule', () => {
  it('should report unexported module-level functions', () => {
    const messages = lintCode('function getPost() {}\n', 'thing_util.ts');
    expect(messages.map((message) => message.ruleId)).toContain(
      'local/no-unexported-functions'
    );
    const arrowMessages = lintCode('const getPost = () => 1;\n', 'thing_util.ts');
    expect(arrowMessages.map((message) => message.ruleId)).toContain(
      'local/no-unexported-functions'
    );
  });

  it('should allow exported functions and components', () => {
    expect(lintCode('export function getPost() {}\n', 'thing_util.ts')).toEqual([]);
    expect(lintCode('function PostForm() {}\nexport default PostForm;\n', 'thing_util.ts')).toEqual([]);
  });
});

describe('parseAddedLines', () => {
  it('should collect added line numbers per file', () => {
    const diff = [
      '+++ b/services/editor_service.ts',
      '@@ -1,2 +1,3 @@',
      ' const a = 1;',
      '+const b = 2;',
      '-const c = 3;',
      '+const d = 4;',
    ].join('\n');
    const added = parseAddedLines(diff);
    expect(Array.from(added.get('services/editor_service.ts'))).toEqual([2, 3]);
  });
});

describe('buildCoveredLines', () => {
  it('should split executable and covered lines', () => {
    const { coveredLines, executableLines } = buildCoveredLines({
      statementMap: {
        0: { start: { line: 1 }, end: { line: 1 } },
        1: { start: { line: 2 }, end: { line: 3 } },
      },
      s: { 0: 1, 1: 0 },
    });
    expect(Array.from(executableLines)).toEqual([1, 2, 3]);
    expect(Array.from(coveredLines)).toEqual([1]);
  });
});

describe('computePatchCoverage', () => {
  it('should compute percent over changed executable lines', () => {
    const added = new Map([['services/editor_service.ts', new Set([1, 2, 99])]]);
    const coverage = {
      '/repo/services/editor_service.ts': {
        statementMap: {
          0: { start: { line: 1 }, end: { line: 1 } },
          1: { start: { line: 2 }, end: { line: 2 } },
        },
        s: { 0: 1, 1: 0 },
      },
    };
    const result = computePatchCoverage(added, coverage, '/repo');
    expect(result.covered).toBe(1);
    expect(result.total).toBe(2);
    expect(result.percent).toBe(50);
    expect(result.uncovered).toEqual(['services/editor_service.ts:2']);
  });

  it('should return 100 percent when nothing executable changed', () => {
    const result = computePatchCoverage(new Map(), {}, '/repo');
    expect(result.percent).toBe(100);
  });
});

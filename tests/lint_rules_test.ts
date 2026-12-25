import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import {
  checkBannedNameWord,
  checkIsComponentFile,
  checkIsFunctionValue,
  checkIsHookCallbackValue,
  checkIsTestFile,
  checkStartsWithVerb,
  collectExportedNames,
  noBannedNameWordsRule,
  noCommentsRule,
  noUnexportedFunctionsRule,
  snakeCaseFileNameRule,
  verbFirstFunctionRule,
} from '../lint/lint_rules.mjs';
import {
  buildCoveredLines,
  checkIsExecutableLine,
  checkPatchCoverage,
  checkIsExcludedFromPatchCoverage,
  computePatchCoverage,
  parseAddedLineTexts,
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
    expect(lintCode('export function PostForm() {}\n', 'app/components/post_form.tsx')).toEqual([]);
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
    expect(lintCode('function PostForm() {}\nexport default PostForm;\n', 'app/components/post_form.tsx')).toEqual([]);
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

export function collectRuleIds(code: string, filename: string) {
  return lintCode(code, filename).map((message) => message.ruleId);
}

describe('checkIsComponentFile', () => {
  it('should accept component, page, layout and external tsx files', () => {
    expect(checkIsComponentFile('app/components/post_form.tsx')).toBe(true);
    expect(checkIsComponentFile('/repo/app/components/ui/ui_button.tsx')).toBe(
      true
    );
    expect(checkIsComponentFile('app/page.tsx')).toBe(true);
    expect(checkIsComponentFile('app/layout.tsx')).toBe(true);
    expect(checkIsComponentFile('app/error.tsx')).toBe(true);
    expect(checkIsComponentFile('/repo/external/external_toast.tsx')).toBe(
      true
    );
  });

  it('should reject services, models and external ts files', () => {
    expect(checkIsComponentFile('services/post_service.ts')).toBe(false);
    expect(checkIsComponentFile('/repo/external/external_logger.ts')).toBe(
      false
    );
    expect(checkIsComponentFile('app/actions/editor_actions.ts')).toBe(false);
  });
});

describe('collectExportedNames', () => {
  it('should collect named, default and specifier exports', () => {
    const exportedNames = collectExportedNames({
      body: [
        {
          type: 'ExportNamedDeclaration',
          declaration: { id: { name: 'getPost' } },
          specifiers: [],
        },
        {
          type: 'ExportNamedDeclaration',
          declaration: {
            declarations: [
              { id: { type: 'Identifier', name: 'setTitle' } },
              { id: { type: 'ObjectPattern' } },
            ],
          },
          specifiers: [{ local: { name: 'buildPost' } }],
        },
        {
          type: 'ExportNamedDeclaration',
          declaration: null,
          specifiers: [{ local: { name: 'readPost' } }],
        },
        {
          type: 'ExportDefaultDeclaration',
          declaration: { id: { name: 'PostForm' } },
        },
        {
          type: 'ExportDefaultDeclaration',
          declaration: { type: 'Identifier', name: 'Footer' },
        },
        { type: 'FunctionDeclaration', id: { name: 'hiddenPost' } },
      ],
    });
    expect(Array.from(exportedNames).sort()).toEqual([
      'Footer',
      'PostForm',
      'buildPost',
      'getPost',
      'readPost',
      'setTitle',
    ]);
  });
});

describe('checkIsHookCallbackValue', () => {
  it('should accept useCallback and useMemo calls', () => {
    expect(
      checkIsHookCallbackValue({
        type: 'CallExpression',
        callee: { type: 'Identifier', name: 'useCallback' },
      })
    ).toBe(true);
    expect(
      checkIsHookCallbackValue({
        type: 'CallExpression',
        callee: {
          type: 'MemberExpression',
          property: { type: 'Identifier', name: 'useMemo' },
        },
      })
    ).toBe(true);
  });

  it('should reject other values', () => {
    expect(checkIsHookCallbackValue(null)).toBe(false);
    expect(checkIsHookCallbackValue({ type: 'Identifier' })).toBe(false);
    expect(
      checkIsHookCallbackValue({
        type: 'CallExpression',
        callee: { type: 'Identifier', name: 'useState' },
      })
    ).toBe(false);
    expect(
      checkIsHookCallbackValue({
        type: 'CallExpression',
        callee: { type: 'MemberExpression', property: { type: 'Literal' } },
      })
    ).toBe(false);
  });
});

describe('checkIsFunctionValue', () => {
  it('should accept arrows, function expressions and hook callbacks', () => {
    expect(checkIsFunctionValue(null)).toBe(false);
    expect(checkIsFunctionValue({ type: 'ArrowFunctionExpression' })).toBe(
      true
    );
    expect(checkIsFunctionValue({ type: 'FunctionExpression' })).toBe(true);
    expect(
      checkIsFunctionValue({
        type: 'CallExpression',
        callee: { type: 'Identifier', name: 'useCallback' },
      })
    ).toBe(true);
    expect(checkIsFunctionValue({ type: 'Literal' })).toBe(false);
  });
});

describe('checkIsTestFile', () => {
  it('should accept test paths only', () => {
    expect(checkIsTestFile('tests/post_service_test.ts')).toBe(true);
    expect(checkIsTestFile('/repo/tests/post_service_test.ts')).toBe(true);
    expect(checkIsTestFile('services/post_service.ts')).toBe(false);
  });
});

describe('verbFirstFunctionRule nested and hook assignments', () => {
  it('should report nested noun-first function declarations', () => {
    const ruleIds = collectRuleIds(
      'export function getPost() { function postList() { return 1; } return postList(); }\n',
      'post_service.ts'
    );
    expect(ruleIds).toContain('local/verb-first-function');
    expect(ruleIds).toContain('local/no-unexported-functions');
  });

  it('should report nested banned arrow helpers', () => {
    const ruleIds = collectRuleIds(
      'export function getPost() { const handleSave = () => 1; return handleSave(); }\n',
      'post_service.ts'
    );
    expect(ruleIds).toContain('local/no-banned-name-words');
    expect(ruleIds).toContain('local/no-unexported-functions');
  });

  it('should report handle names assigned from useCallback', () => {
    const ruleIds = collectRuleIds(
      'export function PostForm() { const handleSave = useCallback(() => 1, []); return handleSave; }\n',
      'app/components/post_form.tsx'
    );
    expect(ruleIds).toContain('local/no-banned-name-words');
    expect(ruleIds).toContain('local/verb-first-function');
    expect(ruleIds).not.toContain('local/no-unexported-functions');
  });

  it('should report noun names assigned from useMemo and React.useCallback', () => {
    expect(
      collectRuleIds(
        'export function PostForm() { const postList = useMemo(() => [], []); return postList; }\n',
        'app/components/post_form.tsx'
      )
    ).toContain('local/verb-first-function');
    expect(
      collectRuleIds(
        'export function PostForm() { const handleSave = React.useCallback(() => 1, []); return handleSave; }\n',
        'app/components/post_form.tsx'
      )
    ).toContain('local/no-banned-name-words');
  });

  it('should report noun names assigned from useDebounce', () => {
    expect(
      collectRuleIds(
        'export function MdxEditor() { const debouncedAutosave = useDebounce(() => 1, 100); return debouncedAutosave; }\n',
        'app/components/editor/mdx_editor.tsx'
      )
    ).toContain('local/verb-first-function');
    expect(
      lintCode(
        'export function MdxEditor() { const autosaveDraft = useDebounce(() => 1, 100); return autosaveDraft; }\n',
        'app/components/editor/mdx_editor.tsx'
      )
    ).toEqual([]);
  });

  it('should allow verb-first hook callbacks in components', () => {
    expect(
      lintCode(
        'export function PostForm() { const updateTitle = useCallback(() => 1, []); return updateTitle; }\n',
        'app/components/post_form.tsx'
      )
    ).toEqual([]);
  });
});

describe('verbFirstFunctionRule component names', () => {
  it('should report PascalCase functions outside component files', () => {
    expect(
      collectRuleIds('export function PostForm() {}\n', 'post_service.ts')
    ).toContain('local/verb-first-function');
    expect(
      collectRuleIds('export function DataTable() {}\n', 'post_service.ts')
    ).toContain('local/no-banned-name-words');
  });

  it('should report unexported PascalCase functions in component files', () => {
    const ruleIds = collectRuleIds(
      'export function createHeading() { const Heading = () => null; return Heading; }\n',
      'app/components/mdx_component.tsx'
    );
    expect(ruleIds).toContain('local/verb-first-function');
    expect(ruleIds).toContain('local/no-unexported-functions');
  });

  it('should allow exported components and pages', () => {
    expect(
      lintCode(
        'export const PostForm = () => null;\n',
        'app/components/post_form.tsx'
      )
    ).toEqual([]);
    expect(lintCode('export default function Page() {}\n', 'page.tsx')).toEqual(
      []
    );
    expect(
      lintCode(
        'export function DataTable() {}\n',
        'app/components/data_table.tsx'
      )
    ).toEqual([]);
  });

  it('should allow test helpers but still check their names', () => {
    expect(
      lintCode(
        'export function getPost() { const buildRequest = () => 1; return buildRequest(); }\n',
        'tests/post_service_test.ts'
      )
    ).toEqual([]);
    expect(
      collectRuleIds(
        'export function getPost() { const postList = () => 1; return postList(); }\n',
        'tests/post_service_test.ts'
      )
    ).toContain('local/verb-first-function');
  });

  it('should allow functions exported by specifier', () => {
    expect(
      lintCode('function getPost() {}\nexport { getPost };\n', 'post_service.ts')
    ).toEqual([]);
  });
});

describe('checkStartsWithVerb handle names', () => {
  it('should reject handle as a verb', () => {
    expect(checkStartsWithVerb('handleSave')).toBe(false);
    expect(checkStartsWithVerb('updateTitle')).toBe(true);
    expect(checkStartsWithVerb('collectExportedNames')).toBe(true);
  });
});

describe('parseAddedLineTexts', () => {
  it('should collect added line text and stop at deleted files', () => {
    const diff = [
      '+++ b/app/components/post_form.tsx',
      '@@ -1,1 +1,2 @@',
      ' const a = 1;',
      '+const b = 2;',
      '+++ /dev/null',
      '@@ -1,1 +0,0 @@',
      '-const c = 3;',
    ].join('\n');
    const texts = parseAddedLineTexts(diff);
    expect(texts.get('app/components/post_form.tsx').get(2)).toBe(
      'const b = 2;'
    );
    expect(texts.size).toBe(1);
  });
});

describe('checkIsExcludedFromPatchCoverage', () => {
  it('should exclude tests, docs, config, theme and styles', () => {
    for (const file of [
      'tests/post_service_test.ts',
      'README.md',
      'AGENTS.md',
      '.github/workflows/ci.yml',
      'next.config.js',
      'vitest.config.mts',
      'eslint.config.mjs',
      'theme/theme_colors.ts',
      'app/global_styles.css',
      'package.json',
      'db/migrations/123.sql',
      'app/bio.mdx',
      'foo.config.ts',
    ]) {
      expect(checkIsExcludedFromPatchCoverage(file)).toBe(true);
    }
  });

  it('should include production code', () => {
    for (const file of [
      'app/components/post_form.tsx',
      'app/page.tsx',
      'services/post_service.ts',
      'external/external_logger.ts',
      'middleware.ts',
      'lint/lint_rules.mjs',
      'scripts/check_patch_coverage.mjs',
    ]) {
      expect(checkIsExcludedFromPatchCoverage(file)).toBe(false);
    }
  });
});

describe('checkIsExecutableLine', () => {
  it('should reject blank, import, type and closing lines', () => {
    for (const text of [
      '',
      '   ',
      '});',
      "'use client';",
      "import { getPost } from './post_service';",
      'export type Post = { id: number };',
      'export interface Post { id: number }',
      'type Post = { id: number };',
      'interface Post { id: number }',
      'export { getPost };',
      '// a comment',
      '/* a comment */',
    ]) {
      expect(checkIsExecutableLine(text)).toBe(false);
    }
  });

  it('should accept code lines', () => {
    expect(checkIsExecutableLine('const value = getPost();')).toBe(true);
    expect(checkIsExecutableLine('export const value = 1;')).toBe(true);
    expect(checkIsExecutableLine('return <div>{value}</div>;')).toBe(true);
  });
});

describe('computePatchCoverage absent files', () => {
  it('should count changed production files absent from coverage as uncovered', () => {
    const added = new Map([
      ['app/components/post_form.tsx', new Set([1, 2, 3])],
    ]);
    const texts = new Map([
      [
        'app/components/post_form.tsx',
        new Map([
          [1, "'use client';"],
          [2, 'const updateTitle = useCallback(() => 1, []);'],
          [3, 'return <form onSubmit={updateTitle} />;'],
        ]),
      ],
    ]);
    const result = computePatchCoverage(added, {}, '/repo', texts);
    expect(result.covered).toBe(0);
    expect(result.total).toBe(2);
    expect(result.percent).toBe(0);
    expect(result.uncovered).toEqual([
      'app/components/post_form.tsx:2',
      'app/components/post_form.tsx:3',
    ]);
  });

  it('should count absent lines without text as uncovered', () => {
    const added = new Map([['middleware.ts', new Set([4])]]);
    const result = computePatchCoverage(added, {}, '/repo');
    expect(result.total).toBe(1);
    expect(result.uncovered).toEqual(['middleware.ts:4']);
  });

  it('should skip excluded files even when absent from coverage', () => {
    const added = new Map([
      ['tests/post_service_test.ts', new Set([1])],
      ['README.md', new Set([1])],
      ['next.config.js', new Set([1])],
      ['theme/theme_colors.ts', new Set([1])],
    ]);
    const result = computePatchCoverage(added, {}, '/repo');
    expect(result.total).toBe(0);
    expect(result.percent).toBe(100);
  });
});

describe('checkPatchCoverage', () => {
  it('should fail below ninety percent and pass when changed lines are covered', () => {
    const rootDir = mkdtempSync(
      path.join(process.cwd(), '.patch-coverage-test-')
    );
    const scriptPath = path.join(
      process.cwd(),
      'scripts/check_patch_coverage.mjs'
    );
    const runCheck = () =>
      spawnSync(process.execPath, [scriptPath], {
        cwd: rootDir,
        encoding: 'utf8',
        env: { ...process.env, PATCH_COVERAGE_BASE: 'HEAD' },
      });
    try {
      mkdirSync(path.join(rootDir, 'services'), { recursive: true });
      mkdirSync(path.join(rootDir, 'coverage'), { recursive: true });
      writeFileSync(
        path.join(rootDir, 'services/thing_service.ts'),
        'export const value = 1;\n'
      );
      spawnSync('git', ['init', '-q'], { cwd: rootDir });
      spawnSync('git', ['add', '.'], { cwd: rootDir });
      spawnSync(
        'git',
        [
          '-c',
          'user.email=test@example.com',
          '-c',
          'user.name=Test',
          'commit',
          '-qm',
          'init',
        ],
        { cwd: rootDir }
      );
      writeFileSync(
        path.join(rootDir, 'services/thing_service.ts'),
        'export const value = 1;\nexport const other = 2;\n'
      );
      writeFileSync(
        path.join(rootDir, 'coverage/coverage-final.json'),
        JSON.stringify({})
      );
      const failing = runCheck();
      expect(failing.status).toBe(1);
      expect(failing.stdout).toContain(
        'Uncovered changed line: services/thing_service.ts:2'
      );
      writeFileSync(
        path.join(rootDir, 'coverage/coverage-final.json'),
        JSON.stringify({
          [path.join(rootDir, 'services/thing_service.ts')]: {
            statementMap: {
              0: { start: { line: 2 }, end: { line: 2 } },
            },
            s: { 0: 1 },
          },
        })
      );
      const passing = runCheck();
      expect(passing.status).toBe(0);
      expect(passing.stdout).toContain('Patch coverage: 1/1');
      const previousCwd = process.cwd();
      const previousBase = process.env.PATCH_COVERAGE_BASE;
      process.chdir(rootDir);
      process.env.PATCH_COVERAGE_BASE = 'HEAD';
      try {
        expect(checkPatchCoverage().percent).toBe(100);
      } finally {
        process.chdir(previousCwd);
        if (previousBase === undefined) {
          delete process.env.PATCH_COVERAGE_BASE;
        } else {
          process.env.PATCH_COVERAGE_BASE = previousBase;
        }
      }
    } finally {
      rmSync(rootDir, { recursive: true, force: true });
    }
  });
});

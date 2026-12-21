import typescriptParser from '@typescript-eslint/parser';
import {
  noBannedNameWordsRule,
  noCommentsRule,
  noUnexportedFunctionsRule,
  snakeCaseFileNameRule,
  verbFirstFunctionRule,
} from './lint/lint_rules.mjs';

const thirdPartyPackages = [
  '@electric-sql/*',
  '@neondatabase/*',
  '@vercel/*',
  'geist',
  'geist/*',
  'katex',
  'next-auth',
  'next-auth/*',
  'next-mdx-remote',
  'next-mdx-remote/*',
  'react-hot-toast',
  'rehype-katex',
  'remark-math',
  'sugar-high',
  'tailwindcss-border-gradients',
];

const localPlugin = {
  rules: {
    'no-comments': noCommentsRule,
    'no-banned-name-words': noBannedNameWordsRule,
    'snake-case-file-name': snakeCaseFileNameRule,
    'verb-first-function': verbFirstFunctionRule,
    'no-unexported-functions': noUnexportedFunctionsRule,
  },
};

export default [
  {
    ignores: ['.next/**', 'node_modules/**', 'public/**', 'next-env.d.ts', 'coverage/**'],
  },
  {
    files: ['**/*.{ts,tsx,js,mjs,cjs}'],
    languageOptions: {
      parser: typescriptParser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    plugins: { local: localPlugin },
    rules: {
      'local/no-comments': 'error',
      'local/no-banned-name-words': 'error',
      'local/snake-case-file-name': 'error',
      'local/verb-first-function': 'error',
      'local/no-unexported-functions': 'error',
    },
  },
  {
    files: ['app/**/*.{ts,tsx}', 'models/**/*.ts', 'services/**/*.ts', 'theme/**/*.{ts,cjs}', 'middleware.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: thirdPartyPackages,
              message: 'Third-party packages are imported only in external/.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['app/components/**/*.{ts,tsx}', 'app/actions/**/*.ts', 'app/reducers/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: thirdPartyPackages,
              message: 'Third-party packages are imported only in external/.',
            },
            {
              group: ['models/*', '**/models/*'],
              message: 'Components, actions, and reducers must not import models. Go through services.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['services/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: thirdPartyPackages,
              message: 'Third-party packages are imported only in external/.',
            },
            {
              group: ['app/components/*', '**/components/*'],
              message: 'Services must not import components.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['models/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: thirdPartyPackages,
              message: 'Third-party packages are imported only in external/.',
            },
            {
              group: ['services/*', '**/services/*', 'app/components/*', '**/components/*'],
              message: 'Models must not import services or components.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['external/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['app/*', '**/app/*', 'services/*', '**/services/*', 'models/*', '**/models/*'],
              message: 'External wrappers must not import app, services, or models.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['app/actions/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: thirdPartyPackages,
              message: 'Third-party packages are imported only in external/.',
            },
            {
              group: ['models/*', '**/models/*', 'app/components/*', '**/components/*', 'app/reducers/*', '**/reducers/*'],
              message: 'Actions must not import models, components, or reducers. Actions may call client services.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['app/reducers/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: thirdPartyPackages,
              message: 'Third-party packages are imported only in external/.',
            },
            {
              group: ['services/*', '**/services/*', 'models/*', '**/models/*', 'app/components/*', '**/components/*', 'external/*', '**/external/*'],
              message: 'Reducers are dumb: they import only action constants and types from app/actions/.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['app/utils/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['*'],
              message: 'Utils are generic and import nothing.',
            },
          ],
        },
      ],
    },
  },
];

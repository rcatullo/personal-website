import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: {
    jsx: {
      runtime: 'automatic',
    },
  },
  resolve: {
    alias: {
      app: path.resolve(__dirname, 'app'),
      external: path.resolve(__dirname, 'external'),
      models: path.resolve(__dirname, 'models'),
      services: path.resolve(__dirname, 'services'),
      theme: path.resolve(__dirname, 'theme'),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          include: ['tests/**/*_test.ts'],
          exclude: ['tests/post_model_test.ts', 'tests/logger_health_test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['tests/post_model_test.ts', 'tests/logger_health_test.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json'],
      include: [
        'services/**/*.ts',
        'models/**/*.ts',
        'app/actions/**/*.ts',
        'app/reducers/**/*.ts',
        'app/utils/**/*.ts',
        'lint/**/*.mjs',
        'external/external_logger.ts',
        'external/external_resend.ts',
      ],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90,
      },
    },
  },
});

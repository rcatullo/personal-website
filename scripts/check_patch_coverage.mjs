import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const patchCoverageExcludedPrefixes = [
  'tests/',
  '.github/',
  'theme/',
  'db/',
  'public/',
  'coverage/',
];

export const patchCoverageExcludedFileNames = new Set([
  'next.config.js',
  'postcss.config.js',
  'tailwind.config.js',
  'eslint.config.mjs',
  'vitest.config.mts',
  'package.json',
  'pnpm-lock.yaml',
  '.env.example',
  '.gitignore',
]);

export function checkIsExcludedFromPatchCoverage(file) {
  const normalized = file.replaceAll('\\', '/');
  if (
    patchCoverageExcludedPrefixes.some((prefix) =>
      normalized.startsWith(prefix)
    )
  ) {
    return true;
  }
  if (patchCoverageExcludedFileNames.has(path.basename(normalized))) {
    return true;
  }
  if (normalized.includes('.config.')) {
    return true;
  }
  return /\.(md|mdx|css|yml|yaml|json|sql|lock|txt)$/.test(normalized);
}

export function checkIsExecutableLine(text) {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return false;
  }
  if (/^[})\];,]+$/.test(trimmed)) {
    return false;
  }
  if (/^['"]use (client|server)['"];?$/.test(trimmed)) {
    return false;
  }
  if (/^(import|export\s+(type|interface|\{)|type\s|interface\s)/.test(trimmed)) {
    return false;
  }
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
    return false;
  }
  return true;
}

export function parseAddedLineTexts(diff) {
  const addedLineTextsByFile = new Map();
  let currentFile = null;
  let currentLine = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ b/')) {
      currentFile = line.slice('+++ b/'.length);
      if (!addedLineTextsByFile.has(currentFile)) {
        addedLineTextsByFile.set(currentFile, new Map());
      }
    } else if (line.startsWith('+++ ')) {
      currentFile = null;
    } else if (line.startsWith('@@')) {
      const match = line.match(/\+(\d+)/);
      currentLine = match ? Number(match[1]) : 0;
    } else if (currentFile && line.startsWith('+') && !line.startsWith('+++')) {
      addedLineTextsByFile.get(currentFile).set(currentLine, line.slice(1));
      currentLine += 1;
    } else if (currentFile && line.startsWith('-') && !line.startsWith('---')) {
      continue;
    } else if (currentFile && line.length > 0) {
      currentLine += 1;
    }
  }
  return addedLineTextsByFile;
}

export function parseAddedLines(diff) {
  const addedLinesByFile = new Map();
  for (const [file, lineTexts] of parseAddedLineTexts(diff)) {
    addedLinesByFile.set(file, new Set(lineTexts.keys()));
  }
  return addedLinesByFile;
}

export function buildCoveredLines(coverageEntry) {
  const coveredLines = new Set();
  const executableLines = new Set();
  for (const [statementId, location] of Object.entries(
    coverageEntry.statementMap
  )) {
    for (let line = location.start.line; line <= location.end.line; line += 1) {
      executableLines.add(line);
      if (coverageEntry.s[statementId] > 0) {
        coveredLines.add(line);
      }
    }
  }
  return { coveredLines, executableLines };
}

export function computePatchCoverage(
  addedLinesByFile,
  coverage,
  rootDir,
  addedLineTextsByFile = new Map()
) {
  let covered = 0;
  let total = 0;
  const uncovered = [];
  for (const [file, addedLines] of addedLinesByFile) {
    if (checkIsExcludedFromPatchCoverage(file)) {
      continue;
    }
    const entry = coverage[path.join(rootDir, file)];
    if (!entry) {
      for (const line of addedLines) {
        const text = addedLineTextsByFile.get(file)?.get(line);
        if (text !== undefined && !checkIsExecutableLine(text)) {
          continue;
        }
        total += 1;
        uncovered.push(`${file}:${line}`);
      }
      continue;
    }
    const { coveredLines, executableLines } = buildCoveredLines(entry);
    for (const line of addedLines) {
      if (!executableLines.has(line)) {
        continue;
      }
      total += 1;
      if (coveredLines.has(line)) {
        covered += 1;
      } else {
        uncovered.push(`${file}:${line}`);
      }
    }
  }
  return {
    covered,
    total,
    percent: total === 0 ? 100 : (covered / total) * 100,
    uncovered,
  };
}

export function checkPatchCoverage() {
  const rootDir = process.cwd();
  const base = process.env.PATCH_COVERAGE_BASE || 'origin/main';
  const diff = execSync(
    `git diff ${base} --unified=0 -- "*.ts" "*.tsx" "*.mjs" "*.js" "*.cjs"`,
    {
      encoding: 'utf8',
    }
  );
  const coverage = JSON.parse(
    readFileSync(path.join(rootDir, 'coverage/coverage-final.json'), 'utf8')
  );
  const result = computePatchCoverage(
    parseAddedLines(diff),
    coverage,
    rootDir,
    parseAddedLineTexts(diff)
  );
  console.log(
    `Patch coverage: ${result.covered}/${result.total} changed executable lines (${result.percent.toFixed(2)}%)`
  );
  for (const line of result.uncovered) {
    console.log(`Uncovered changed line: ${line}`);
  }
  if (result.percent < 90) {
    console.error('Patch coverage is below 90%');
    process.exit(1);
  }
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  checkPatchCoverage();
}

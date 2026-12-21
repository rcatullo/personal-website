import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function parseAddedLines(diff) {
  const addedLinesByFile = new Map();
  let currentFile = null;
  let currentLine = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ b/')) {
      currentFile = line.slice('+++ b/'.length);
      if (!addedLinesByFile.has(currentFile)) {
        addedLinesByFile.set(currentFile, new Set());
      }
    } else if (line.startsWith('@@')) {
      const match = line.match(/\+(\d+)/);
      currentLine = match ? Number(match[1]) : 0;
    } else if (currentFile && line.startsWith('+') && !line.startsWith('+++')) {
      addedLinesByFile.get(currentFile).add(currentLine);
      currentLine += 1;
    } else if (currentFile && line.startsWith('-') && !line.startsWith('---')) {
      continue;
    } else if (currentFile && line.length > 0) {
      currentLine += 1;
    }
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

export function computePatchCoverage(addedLinesByFile, coverage, rootDir) {
  let covered = 0;
  let total = 0;
  const uncovered = [];
  for (const [file, addedLines] of addedLinesByFile) {
    const entry = coverage[path.join(rootDir, file)];
    if (!entry) {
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
  const diff = execSync(`git diff ${base} --unified=0 -- "*.ts" "*.tsx" "*.mjs"`, {
    encoding: 'utf8',
  });
  const coverage = JSON.parse(
    readFileSync(path.join(rootDir, 'coverage/coverage-final.json'), 'utf8')
  );
  const result = computePatchCoverage(parseAddedLines(diff), coverage, rootDir);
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
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  checkPatchCoverage();
}

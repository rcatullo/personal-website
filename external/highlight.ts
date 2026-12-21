// Wrapper for sugar-high — the only place that package is imported.
// Colors come from the --sh-* variables generated from theme tokens
// (see tailwind.config.js addBase).
import { highlight } from 'sugar-high';

export function highlightCode(code: string): string {
  return highlight(code);
}

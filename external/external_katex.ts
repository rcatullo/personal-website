

import type { KatexOptions } from 'katex';
import { standardOperatorsSty } from './external_katex_macros';

export type { KatexOptions };

export const katexCssHref =
  'https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css';
export const katexCssIntegrity =
  'sha384-WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG';

export function findBalancedClosing(input: string, start: number) {
  let stack = 0;

  for (let i = start; i < input.length; i++) {
      const char = input[i];

      if (char === '{') stack++;
      if (char === '}') {
          stack--;
          if (stack === 0) return i;
      }
  }

  return 0;
}

export function parseStytoMacros(fileContent: string) {
    const selectCmds = ["\\newcommand", "\\renewcommand", "\\DeclareMathOperator"];
    let macros = {};
    let i = 0;

    while (i < fileContent.length) {
        const command = selectCmds.find((cmd) => fileContent.startsWith(cmd, i));
        if (command) {
          const start = i;
          i = findBalancedClosing(fileContent, start);
          const firstArg = fileContent.slice(fileContent.indexOf('{', start) + 1, i);
          i = fileContent.indexOf('{', i)
          const end = findBalancedClosing(fileContent, i);
          const secondArg = fileContent.slice(i + 1, end);
          i = end + 1;
          if (command === "\\DeclareMathOperator") {
            macros = {
              ...macros,
              [firstArg]: `\\operatorname{${secondArg}}`
            }
          } else {
            macros = {
              ...macros,
              [firstArg]: secondArg
            }
          }
        } else {
            i++;
        }
    }

    const customMacros = {
      "\\gradient": "\\htmlClass{text-transparent}{#1}"
    };
    return { ...macros, ...customMacros };
}

let cachedMacros: Record<string, string> | null = null;

export async function generateMacros(): Promise<Record<string, string>> {
  if (!cachedMacros) {
    cachedMacros = parseStytoMacros(standardOperatorsSty);
  }
  return { ...cachedMacros };
}

export function checkKatexTrust(context: {
  command: string;
  class?: string;
}): boolean {
  return (
    context.command === '\\htmlClass' && context.class === 'text-transparent'
  );
}

export async function getKatexOptions(): Promise<KatexOptions> {
  return {
    macros: await generateMacros(),
    trust: (context) =>
      checkKatexTrust(context as { command: string; class?: string }),
    strict: false,
    throwOnError: false,
    globalGroup: true,
    maxExpand: 1000,
    maxSize: 10,
  };
}


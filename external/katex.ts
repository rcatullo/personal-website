// Wrapper for KaTeX — the only place the katex package (types) and
// its stylesheet/macros are referenced. The vendored macro source
// lives in katex-macros.ts (see that file for provenance).
import type { KatexOptions } from 'katex';
import { standardOperatorsSty } from './katex-macros';

export type { KatexOptions };

// KaTeX stylesheet, version-aligned with the katex JS package
// (package.json: katex ^0.19.1). The SRI hash is the sha384 of
// https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css as
// served by jsDelivr; the CSS references its fonts relatively, so
// they load from the same jsDelivr package path (allowed by the CSP
// font-src in middleware.ts). When bumping katex, update the version
// and recompute the hash:
//   curl -sL https://cdn.jsdelivr.net/npm/katex@<version>/dist/katex.min.css \
//     | openssl dgst -sha384 -binary | openssl base64 -A
export const katexCSS = `
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css" integrity="sha384-WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG" crossOrigin="anonymous"/>
`



// Macros are vendored in katex-macros.ts (see that file for provenance).
// They used to be fetched at runtime from the unpinned main branch of
// another repo on every render — a supply-chain/availability risk if
// that repo changed or went down.

function findBalancedClosing(input: string, start: number) {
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

function parseStytoMacros(fileContent: string) {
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
  return cachedMacros;
}
/**
 * KaTeX options for rendering post math. Only \htmlClass is trusted
 * (the \gradient macro needs it); \href, \url, \htmlStyle, etc.
 * stay blocked so post content can't inject links or styles.
 */
export async function katexOptions(): Promise<KatexOptions> {
  return {
    macros: await generateMacros(),
    trust: (context) => context.command === '\\htmlClass',
    strict: false,
    throwOnError: false,
    globalGroup: true,
  };
}


// TypeScript entry point for the theme tokens. The values live in
// colors.cjs so tailwind.config.js (CommonJS) can require the same
// single source at build time; this file only re-exports them typed.
// Use this from TS code that needs a raw value (e.g. the OG image
// route); components should use token classes instead.
// eslint-disable-next-line @typescript-eslint/no-var-requires
import colors from './colors.cjs';

export const themeColors = colors as Record<string, string>;
export type ThemeColor = keyof typeof colors;

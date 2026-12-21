// Semantic color tokens — the single source of truth for every color
// on the site. Components reference token classes (text-muted,
// bg-surface, border-line, ...); raw palette classes (neutral-*/gray-*)
// and hex values do not appear outside this file.
//
// This is a .cjs file because tailwind.config.js (CommonJS) must require
// it at build time; theme/colors.ts re-exports it for TypeScript code
// (e.g. the OG image route, which cannot use Tailwind theme classes).
// One definition, two loaders — no duplicated values.
//
// Values are the exact colors the site already used (Tailwind
// neutral/gray/red palette hexes and the brand gradient stops), so
// adopting tokens is a visual no-op. The old palette name is noted
// where a token replaces one. "-on-dark" tokens are the value used
// under a `dark:` variant; the variant stays in the class name.
module.exports = {
  // Page/editor background and its dark-mode counterpart.
  surface: '#ffffff', // was bg-white
  'surface-inverse': '#000000', // was dark:bg-black
  // Primary foreground (text/border/placeholder) and its dark counterpart.
  ink: '#000000', // was text-black / border-black / placeholder-black
  'ink-inverse': '#ffffff', // was dark:text-white / dark:border-white / text-white on dark chips
  // Headings / post titles.
  strong: '#171717', // neutral-900
  'strong-on-dark': '#f5f5f5', // neutral-100
  // Prose body text.
  body: '#262626', // neutral-800
  'body-on-dark': '#e5e5e5', // neutral-200
  // Dates, captions, secondary text.
  muted: '#525252', // neutral-600
  'muted-on-dark': '#a3a3a3', // neutral-400
  // Footer text in dark mode (lighter than muted-on-dark).
  'soft-on-dark': '#d4d4d4', // neutral-300
  // Decorative icons (drafts pencil).
  faint: '#a3a3a3', // neutral-400
  // Inline-code background, pagination hover/active-in-dark background.
  'surface-muted': '#f5f5f5', // neutral-100
  'surface-muted-on-dark': '#262626', // neutral-800
  // Code block background.
  'surface-code': '#fafafa', // neutral-50
  'surface-code-on-dark': '#171717', // neutral-900
  // Hairlines (post list rule, code block border).
  line: '#e5e5e5', // neutral-200
  'line-on-dark': '#262626', // neutral-800
  'line-code-on-dark': '#171717', // neutral-900
  // Prose link underline.
  'link-line': '#a3a3a3', // neutral-400
  'link-line-on-dark': '#525252', // neutral-600
  // Heading anchor "#" on hover.
  anchor: '#d4d4d4', // neutral-300
  'anchor-on-dark': '#404040', // neutral-700
  // Editor action icons and their hover background (gray, not neutral —
  // kept distinct to stay pixel-identical).
  icon: '#374151', // gray-700
  'icon-on-dark': '#d1d5db', // gray-300
  'surface-icon-hover': '#f3f4f6', // gray-100
  'surface-icon-hover-on-dark': '#1f2937', // gray-800
  // Status/loading text, inactive editor tab.
  subtle: '#6b7280', // gray-500
  'subtle-hover': '#374151', // gray-700
  // New-post divider rule.
  divider: '#e5e7eb', // gray-200
  // Destructive actions and error text.
  danger: '#dc2626', // red-600
  'danger-surface': '#fef2f2', // red-50
  'danger-surface-on-dark': '#7f1d1d', // red-900 (used at /30 opacity)
  error: '#ef4444', // red-500
  // Brand gradient stops (unchanged names/values; light-* are the
  // light-mode stops, despite light-platinum being near-black).
  'dirty-brown': '#a97125',
  'aztec-gold': '#ca9f55',
  platinum: '#e6e5df',
  'light-dirty-brown': '#daa458',
  'light-aztec-gold': '#ae8337',
  'light-platinum': '#1d1c16',
  // Text selection (applied via tailwind addBase).
  selection: '#47a3f3',
  'selection-text': '#fefefe',
  // Syntax highlighting (sugar-high --sh-* variables, set via addBase;
  // tokens without an -on-dark twin keep their light value in dark mode,
  // exactly as the old global.css behaved).
  'syntax-class': '#2d5e9d',
  'syntax-class-on-dark': '#4c97f8',
  'syntax-identifier': '#354150',
  'syntax-identifier-on-dark': '#ffffff',
  'syntax-sign': '#8996a3',
  'syntax-string': '#007f7a',
  'syntax-string-on-dark': '#0fa295',
  'syntax-keyword': '#e02518',
  'syntax-keyword-on-dark': '#f47067',
  'syntax-comment': '#a19595',
  'syntax-jsx-literals': '#6266d1',
  'syntax-property': '#e25a1c',
  'syntax-entity': '#e25a1c',
};

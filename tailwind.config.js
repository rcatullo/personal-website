const colors = require('./theme/colors.cjs');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './external/**/*.{ts,tsx}'],
  theme: {
    linearBorderGradients: {
      colors: {
        'brown-platinum': [colors['dirty-brown'], colors['aztec-gold'], colors.platinum]
      }
    },
    extend: {
      // Semantic tokens from theme/colors.cjs — the only colors
      // components may reference.
      colors,
    },
  },
  variants: {
    linearBorderGradients: [],
  },
  plugins: [
    require('tailwindcss-border-gradients')(),
    function({ addBase, addComponents }) {
      // Base colors that used to be raw hex in app/global.css
      // (::selection and the sugar-high --sh-* variables), now driven
      // by the same tokens. Dark overrides match the old media query:
      // only class/identifier/keyword/string change in dark mode.
      addBase({
        '::selection': {
          'background-color': colors.selection,
          color: colors['selection-text'],
        },
        ':root': {
          '--sh-class': colors['syntax-class'],
          '--sh-identifier': colors['syntax-identifier'],
          '--sh-sign': colors['syntax-sign'],
          '--sh-string': colors['syntax-string'],
          '--sh-keyword': colors['syntax-keyword'],
          '--sh-comment': colors['syntax-comment'],
          '--sh-jsxliterals': colors['syntax-jsx-literals'],
          '--sh-property': colors['syntax-property'],
          '--sh-entity': colors['syntax-entity'],
        },
        '@media (prefers-color-scheme: dark)': {
          ':root': {
            '--sh-class': colors['syntax-class-on-dark'],
            '--sh-identifier': colors['syntax-identifier-on-dark'],
            '--sh-keyword': colors['syntax-keyword-on-dark'],
            '--sh-string': colors['syntax-string-on-dark'],
          },
          html: {
            'color-scheme': 'dark',
          },
        },
      });
      addComponents({
        '.katex .base': {
          'background': `linear-gradient(to right, ${colors['dirty-brown']}, ${colors['aztec-gold']}, ${colors.platinum})`,
          'background-clip': 'text'
        }
      })
    }
  ],
}

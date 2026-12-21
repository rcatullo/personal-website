const colors = require('./theme/theme_colors.cjs');

module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './external/**/*.{ts,tsx}'],
  theme: {
    linearBorderGradients: {
      colors: {
        'brown-platinum': [colors['dirty-brown'], colors['aztec-gold'], colors.platinum]
      }
    },
    extend: {

      colors,
    },
  },
  variants: {
    linearBorderGradients: [],
  },
  plugins: [
    require('tailwindcss-border-gradients')(),
    function({ addBase, addComponents }) {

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

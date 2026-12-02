/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          // Finalized palette: Midnight Navy, Electric Tangerine, Clean White, Subtle Slate
          navy: '#0D1B2A',
          orange: '#F2541B',
          hover: '#D9430E',
          active: '#B8360A',
          highlight: '#FF7849',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          soft: '#FFF3EE',
          midnightNavy: '#0D1B2A',
          electricTangerine: '#F2541B',
          cleanWhite: '#FFFFFF',
          subtleSlate: '#E2E8F0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

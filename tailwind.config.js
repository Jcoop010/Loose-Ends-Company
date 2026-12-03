/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#0D1B2A',
          orange: '#F2541B',
          hover: '#D9430E',
          active: '#B8360A',
          highlight: '#FF7849',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          soft: '#FFF3EE',
        },
      },
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

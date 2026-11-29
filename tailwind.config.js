import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ibl: {
          50: '#fff1f1',
          100: '#ffe1e1',
          200: '#ffc7c7',
          300: '#ffa0a0',
          400: '#ff6969',
          500: '#f53636',
          600: '#e52427', // Brand IBL Red
          700: '#c0181b',
          800: '#9e171a',
          900: '#82191b',
          950: '#470708',
        },
        fiber: {
          400: '#38bdf8',
          500: '#1ba7d9', // Brand IBL Fiber Cyan
          600: '#0284c7',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'glow-ibl': '0 10px 30px -10px rgba(229, 36, 39, 0.45)',
        'glow-whatsapp': '0 10px 28px -10px rgba(16, 185, 129, 0.48)',
      },
    },
  },
  plugins: [
    plugin(function ({ addVariant }) {
      addVariant('light', ['&:where(.light, .light *)', ':root:not(.dark) &']);
    }),
  ],
};

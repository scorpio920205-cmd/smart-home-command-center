/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Inter',
          '"Noto Sans TC"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"Segoe UI"',
          'sans-serif',
        ],
      },
      colors: {
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          elevated: 'rgb(var(--surface-elevated) / <alpha-value>)',
          subtle: 'rgb(var(--surface-subtle) / <alpha-value>)',
        },
        border: 'rgb(var(--border-color) / <alpha-value>)',
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted) / <alpha-value>)',
        },
        accent: {
          amber: '#f59e0b',
          blue: '#38bdf8',
          emerald: '#10b981',
          violet: '#8b5cf6',
          rose: '#f43f5e',
        },
      },
      borderRadius: {
        bubble: '1.5rem',
        pill: '9999px',
      },
      boxShadow: {
        glass: '0 8px 30px -12px rgba(0, 0, 0, 0.25)',
        'glass-light': '0 8px 28px -12px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};

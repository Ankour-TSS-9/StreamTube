/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        border: 'var(--border)',
        text: 'var(--text)',
        'text-muted': 'var(--text-muted)',
        accent: 'var(--accent)',
        'on-accent': 'var(--on-accent)',
        'on-light': 'var(--on-light)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      borderRadius: {
        control: '8px',
        panel: '12px',
        'panel-lg': '16px',
        pill: '9999px',
      },
      spacing: {
        gutter: 'var(--page-gutter)',
        'nav-desktop': '72px',
        'nav-mobile': '56px',
      },
    },
  },
  plugins: [],
};

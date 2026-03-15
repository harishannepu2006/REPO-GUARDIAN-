/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        guardian: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
          950: '#082f49',
        },
        cyber: {
          pink: '#f472b6',
          purple: '#a78bfa',
          blue: '#60a5fa',
          cyan: '#22d3ee',
          green: '#34d399',
          yellow: '#fbbf24',
          orange: '#fb923c',
          red: '#f87171',
        },
        background: 'var(--bg-primary)',
        'background-secondary': 'var(--bg-secondary)',
        'background-card': 'var(--bg-card)',
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        border: 'var(--border-color)',
        'border-hover': 'var(--border-hover)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'hero-gradient': 'linear-gradient(135deg, var(--hero-start) 0%, var(--hero-mid) 50%, var(--hero-end) 100%)',
        'card-gradient': 'linear-gradient(135deg, rgba(15,12,41,0.9) 0%, rgba(48,43,99,0.9) 100%)',
        'accent-gradient': 'linear-gradient(90deg, #f472b6 0%, #a78bfa 50%, #60a5fa 100%)',
        'score-gradient': 'linear-gradient(135deg, #34d399 0%, #22d3ee 50%, #60a5fa 100%)',
        'danger-gradient': 'linear-gradient(135deg, #f87171 0%, #fb923c 100%)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'shimmer': 'shimmer 2s linear infinite',
        'float': 'float 6s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        glow: {
          '0%': { boxShadow: '0 0 20px rgba(168, 85, 247, 0.3)' },
          '100%': { boxShadow: '0 0 40px rgba(168, 85, 247, 0.6)' },
        },
      },
    },
  },
  plugins: [],
};

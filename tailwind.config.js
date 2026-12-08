/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Noto Sans Devanagari', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#030B17',
          900: '#06152B',
          800: '#0A2142',
          700: '#103463',
          600: '#194B8A',
        },
        aqua: {
          50: '#ECFEFF',
          100: '#CFFAFE',
          200: '#A5F3FC',
          300: '#67E8F9',
          400: '#22D3EE',
          500: '#00F0FF',
          600: '#00B4D8',
          700: '#0284C7',
        },
      },
      boxShadow: {
        neon: '0 0 18px rgba(0, 240, 255, 0.32), 0 0 4px rgba(0, 240, 255, 0.5)',
        'neon-sm': '0 0 10px rgba(0, 240, 255, 0.25)',
        'neon-emerald': '0 0 16px rgba(16, 185, 129, 0.28)',
        'neon-rose': '0 0 16px rgba(244, 63, 94, 0.3)',
      },
      animation: {
        'fade-in': 'fadeIn 0.25s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};

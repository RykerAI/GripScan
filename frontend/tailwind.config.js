/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        grip: {
          50: '#fdf8f0',
          100: '#f9eddb',
          200: '#f2d8b6',
          300: '#e9bc87',
          400: '#df9856',
          500: '#d87c34',
          600: '#c9642a',
          700: '#a74d24',
          800: '#873e23',
          900: '#6e341f',
          950: '#3b190f',
        },
        lyric: {
          black: '#060608',
          ink: '#0E0E10',
          border: '#1E1E22',
          gold: '#C8922A',
          amber: '#D4A853',
          glow: '#F5C842',
          cream: '#F2EDD7',
          muted: '#9A9080',
          dim: '#6B6457',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      backgroundImage: {
        'gold-gradient': 'linear-gradient(135deg, #C8922A 0%, #F5C842 50%, #C8922A 100%)',
      },
    },
  },
  plugins: [],
};

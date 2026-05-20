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
      },
    },
  },
  plugins: [],
};

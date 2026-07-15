/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Safety-orange accent — camera-tape hot. Same keys as before so all
        // existing grip-* utilities across pages pick up the new tone.
        grip: {
          50: '#FFF4EC',
          100: '#FFE6D5',
          200: '#FFC9A8',
          300: '#FFA470',
          400: '#FF7A3D',
          500: '#FF5C1A',
          600: '#F04A0E',
          700: '#C73A0C',
          800: '#9E300F',
          900: '#7F2B10',
          950: '#451204',
        },
        // Remap gray so the whole app shifts to the near-black editorial base
        // (Elva #151515 family) without touching page markup.
        gray: {
          50: '#F7F7F8',
          100: '#F1F1F4',
          200: '#E2E2E6',
          300: '#C5C5CC',
          400: '#9D9DA6',
          500: '#77777F',
          600: '#4A4A52',
          700: '#2A2A30',
          800: '#1B1B1F',
          900: '#121214',
          950: '#0B0B0C',
        },
      },
      fontFamily: {
        sans: ['"Space Grotesk"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Anton', 'Impact', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'glow-pulse': {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.7s cubic-bezier(0.22, 1, 0.36, 1) both',
        marquee: 'marquee 28s linear infinite',
        'glow-pulse': 'glow-pulse 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

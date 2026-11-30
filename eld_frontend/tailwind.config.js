/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0E1A2B',
        ink2: '#1B2B44',
        mist: '#EDF0F5',
        line: '#E1E6EE',
        mut: '#5B6779',
        blue: {
          DEFAULT: '#2B5BFF',
          soft: '#E6ECFF',
        },
        ok: {
          DEFAULT: '#0E9F6E',
          soft: '#E3F6EE',
        },
        warn: {
          DEFAULT: '#9A6200',
          soft: '#FFF1D1',
        },
        bad: {
          DEFAULT: '#D8344A',
          soft: '#FDE7EA',
        },
        amber: '#FFB020',
      },
      fontFamily: {
        bricolage: [
          '"Bricolage Grotesque"',
          '"Noto Sans Gujarati"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Tamil"',
          '"Noto Sans Bengali"',
          'sans-serif',
        ],
        figtree: [
          'Figtree',
          '"Noto Sans Gujarati"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Tamil"',
          '"Noto Sans Bengali"',
          'system-ui',
          'sans-serif',
        ],
        sans: [
          'Figtree',
          '"Noto Sans Gujarati"',
          '"Noto Sans Devanagari"',
          '"Noto Sans Tamil"',
          '"Noto Sans Bengali"',
          'system-ui',
          'sans-serif',
        ],
      },
      borderRadius: {
        'xl': '1rem',
        '2xl': '1.2rem',
        '3xl': '1.4rem',
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
};

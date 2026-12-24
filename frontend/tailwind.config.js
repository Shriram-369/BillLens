export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { display: ['Fraunces', 'Georgia', 'serif'] },
      colors: {
        navy: {
          900: '#0A1F33',
          800: '#12304A',
          700: '#14507A',
        },
        paper: '#F8F6F1',
        lens: '#F5A524',
        teal: {
          600: '#0D9488',
          700: '#0F766E',
        },
      },
    },
  },
  plugins: [],
};

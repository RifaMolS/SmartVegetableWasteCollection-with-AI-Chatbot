/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'sans-serif'],
        display: ['Space Grotesk', 'sans-serif'],
      },
      colors: {
        ink: '#122019',
        forest: '#164c36',
        leaf: '#2f8f63',
        mint: '#9fe3bd',
        cream: '#f5f7f2',
        citrus: '#f4bf4f',
        coral: '#ef766b',
      },
      boxShadow: {
        soft: '0 18px 60px rgba(18, 32, 25, 0.12)',
        panel: '0 12px 34px rgba(18, 32, 25, 0.08)',
      },
    },
  },
  plugins: [],
};

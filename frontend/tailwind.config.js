export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Hanken Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
      },
      // Papier et encres. Les palettes par défaut sont remplacées : toutes les pages héritent du nouveau système.
      colors: {
        sheet: '#FBFAF6',
        slate: { 50: '#F5F2EA', 100: '#E9E4D6', 200: '#DAD4C2', 300: '#C6C0AD', 400: '#706B58', 500: '#5C5847', 600: '#46433A', 700: '#34322B', 800: '#25241F', 900: '#171713', 950: '#0E0E0B' },
        brand: { 50: '#EAF1EC', 100: '#D3E2D8', 200: '#A9C7B5', 300: '#7BA68E', 400: '#4E8368', 500: '#2F6A52', 600: '#1F5742', 700: '#174636', 800: '#113829', 900: '#0C2A1F', 950: '#071A13' },
        emerald: { 50: '#E8F2EC', 100: '#D2E7DA', 600: '#1E6B49', 700: '#175538', 800: '#12432C' },
        red: { 50: '#FBEDEA', 100: '#F6D9D3', 200: '#EBB5AB', 500: '#C23B2B', 600: '#B02A1B', 700: '#8F2014' },
        amber: { 100: '#F4E6C1', 700: '#7A5200' },
        blue: { 50: '#E9EEF7', 100: '#D5DFF0', 800: '#1F3A74' },
      },
    },
  },
  plugins: [],
}

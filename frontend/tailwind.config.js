const police = ['"IBM Plex Sans"', 'system-ui', 'sans-serif']

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: police, serif: police, mono: police },
      // Les noms de classes existants sont conservés : toutes les pages suivent.
      colors: {
        canvas: '#E8EBEA', sidebar: '#E8EBEA', sheet: '#F2F4F3', elevated: '#DCE1E0',
        stroke: '#D0D6D5', 'stroke-strong': '#B7C0BF',
        steel: { 400: '#0F5C63', 500: '#0F5C63', 600: '#0A464C' },
        sage: { 400: '#1B7350', 500: '#1B7350', 600: '#145A3E' },
        amber: { 400: '#8F5B06', 500: '#A86F10', 950: '#FCF3E1' },
        crimson: { 400: '#B3382C', 500: '#B3382C', 950: '#FCEDEB' },
        // Échelle inversée : 50 = encre, 950 = presque blanc
        slate: { 50: '#101C26', 100: '#1A2833', 200: '#263642', 300: '#435461', 400: '#4C5A66', 500: '#55626D', 600: '#9BA6B1', 700: '#BCC5C6', 800: '#D0D6D5', 900: '#101C26', 950: '#F7F8F9' },
        emerald: { 50: '#EAF5EF' },
        blue: { 50: '#E8F2F3', 800: '#0A464C' },
      },
      borderColor: { slate: { 100: '#D0D6D5' } },
      boxShadow: { card: '0 1px 2px rgba(16, 28, 38, 0.12)' },
    },
  },
  plugins: [],
}

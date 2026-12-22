// À lancer une fois depuis frontend/ : node recolor-dashboard.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const fichier = 'src/pages/Dashboard.jsx'
const couleurs = { 'Hanken Grotesk': 'Figtree', '#1F5742': '#3544C8', '#B02A1B': '#C2412D', '#171713': '#101A33', '#5C5847': '#56607A', '#DAD4C2': '#E0E4EF', '#FBFAF6': '#FFFFFF', '#34322B': '#2F3854' }
let code = readFileSync(fichier, 'utf8')
for (const [avant, apres] of Object.entries(couleurs)) code = code.replaceAll(avant, apres)
writeFileSync(fichier, code)

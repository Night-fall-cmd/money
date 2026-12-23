// À lancer une fois depuis frontend/ : node restyle-dashboard.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const fichier = 'src/pages/Dashboard.jsx'
let code = readFileSync(fichier, 'utf8')
  // courbes en double des barres
  .replace(/\s*\{\s*type: 'line',[\s\S]*?order: [01],\s*\},/g, '')
  // statuts sans aucune donnée derrière
  .replace(/\s*<th className="th text-right">Statut<\/th>/, '')
  .replace(/\s*<td className="td text-right">\s*\{t\.type === 'revenu' \? \([\s\S]*?Rapproché[\s\S]*?<\/td>/, '')

for (const [avant, apres] of [
  ['colSpan={5}', 'colSpan={4}'],
  ['Seuil cible : 20,0 %', 'Résultat sur chiffre d’affaires'],
  ['Chiffre d’affaires consolidé', 'Chiffre d’affaires'],
  ['rgba(39, 46, 59, 0.7)', '#EDF0F2'], ['#272E3B', '#CBD2D8'],
  ['#5C93C4', '#0F5C63'], ['#3B6E9C', '#0F5C63'], ['#4C82B4', '#0A464C'],
  ['#49A38F', '#7D8B95'], ['#2F7D6D', '#C3CCD2'], ['#3A9481', '#A9B5BD'],
  ['bg-sage-500', 'bg-slate-600'],
  ['JetBrains Mono', 'IBM Plex Sans'], ['Inter, system-ui', 'IBM Plex Sans, system-ui'],
]) code = code.replaceAll(avant, apres)

writeFileSync(fichier, code)
console.log('Dashboard mis à jour.')

export const argent = (valeur, devise = 'MAD') =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: devise || 'MAD', maximumFractionDigits: 2 }).format(valeur ?? 0)

export function moisPrecedent(d = new Date()) {
  const annee = d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear()
  const mois = d.getMonth() === 0 ? 12 : d.getMonth()
  return `${annee}-${String(mois).padStart(2, '0')}`
}

/** Décale une période AAAA-MM de n mois. */
export function decaler(periode, n) {
  const total = Number(periode.slice(0, 4)) * 12 + (Number(periode.slice(5, 7)) - 1) + n
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

export const peut = (user, ...roles) => !!user && (user.role === 'admin' || roles.includes(user.role))

/** Marque : un compte en T (le grand livre) et le nom en capitales basses. */
export function Marque({ clair = false, taille = 'text-[1.75rem]' }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" aria-hidden="true">
        <rect width="28" height="28" rx="3" className={clair ? 'fill-slate-50' : 'fill-brand-900'} />
        <path d="M7 10h14M14 10v11" fill="none" strokeWidth="2.6" className={clair ? 'stroke-brand-950' : 'stroke-slate-50'} />
      </svg>
      <span className={`font-serif font-semibold leading-none tracking-tight ${taille} ${clair ? 'text-slate-50' : 'text-brand-900'}`}>FinDash</span>
    </span>
  )
}

/** Chiffre clé : grands chiffres, devise en petit, variation dessous. */
export function KpiCard({ label, valeur, devise, sub, tone = 'text-slate-900' }) {
  return (
    <div className="bg-slate-50 p-5">
      <div className="label !mb-3">{label}</div>
      <div className={`whitespace-nowrap font-serif text-[1.75rem] font-medium leading-none tracking-tight lining-nums tabular-nums xl:text-[2rem] ${tone}`}>
        {new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(valeur ?? 0)}
        <span className="ml-1.5 font-sans text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">{devise}</span>
      </div>
      {sub && <div className="mt-3 text-xs leading-snug">{sub}</div>}
    </div>
  )
}

export function Titre({ children, action }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-slate-300 pb-4">
      <h1 className="titre-page font-serif text-[2.25rem] font-medium leading-none tracking-tight text-slate-900 sm:text-[2.75rem]">{children}</h1>
      {action}
    </div>
  )
}

/** Rubrique : filet épais puis intitulé en petites capitales. */
export function Rubrique({ titre, note, className = '', children }) {
  return (
    <section className={className}>
      <div className="mb-4 flex items-baseline justify-between gap-3 border-t-2 border-slate-900 pt-2">
        <h2 className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-slate-900">{titre}</h2>
        {note && <span className="text-xs text-slate-500">{note}</span>}
      </div>
      {children}
    </section>
  )
}

const ICONES = {
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></>,
  erreur: <path d="M12 4 3 20h18L12 4zM12 10v4M12 17v.01" />,
  ok: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16 9.5" /></>,
  vide: <><circle cx="12" cy="12" r="9" /><path d="M8 12h8" /></>,
}
const STYLES = {
  info: 'border-blue-800/25 bg-blue-50 text-blue-800',
  erreur: 'border-red-700/30 bg-red-50 text-red-700',
  ok: 'border-emerald-800/25 bg-emerald-50 text-emerald-800',
  vide: 'border-slate-300 bg-slate-100 text-slate-700',
}

export function Message({ type = 'info', children }) {
  return children ? (
    <div role={type === 'erreur' ? 'alert' : 'status'} className={`mb-5 flex items-start gap-2.5 rounded-sm border px-3.5 py-2.5 text-sm ${STYLES[type]}`}>
      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONES[type]}</svg>
      <div>{children}</div>
    </div>
  ) : null
}

export function AucuneEntite() {
  return <Message type="vide">Aucune entité accessible. Demandez à un administrateur de vous associer à une société.</Message>
}

/** Institutional FinDash Mark: clean precision bars in steel blue & crisp white. */
export function Marque({ taille = 'text-lg' }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" aria-hidden="true">
        <rect width="28" height="28" rx="6" className="fill-elevated stroke-stroke-strong" strokeWidth="1" />
        <path d="M8 20v-5M14 20v-9" stroke="#9DA8B8" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M20 20V8" stroke="#5C93C4" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span translate="no" className={`font-sans font-semibold leading-none tracking-tight text-slate-50 ${taille}`}>
        FinDash
      </span>
    </span>
  )
}

export function Titre({ children, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="titre-page font-sans text-lg font-semibold tracking-tight text-slate-50">{children}</h1>
      {action}
    </div>
  )
}

export function Rubrique({ titre, note, action, className = '', children }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stroke/70 pb-3">
        <div className="flex items-baseline gap-2.5">
          <h2>{titre}</h2>
          {note && <span className="text-xs text-slate-400">{note}</span>}
        </div>
        {action}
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
  info: 'border-steel-500/30 bg-blue-50 text-blue-800',
  erreur: 'border-crimson-500/30 bg-crimson-950 text-crimson-400',
  ok: 'border-sage-500/30 bg-emerald-50 text-sage-400',
  vide: 'border-stroke bg-sheet text-slate-300',
}

export function Message({ type = 'info', children }) {
  return children ? (
    <div role={type === 'erreur' ? 'alert' : 'status'} className={`mb-4 flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-xs ${STYLES[type]}`}>
      <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {ICONES[type]}
      </svg>
      <div className="leading-relaxed">{children}</div>
    </div>
  ) : null
}

export function AucuneEntite() {
  return <Message type="vide">Aucune entité accessible. Demandez à un administrateur de vous associer à une société.</Message>
}

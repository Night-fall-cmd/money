export function KpiCard({ label, value, sub, tone = 'text-slate-900' }) {
  return (
    <div className="card">
      <div className="label">{label}</div>
      <div className={`text-2xl font-bold ${tone}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  )
}

export function Titre({ children, action }) {
  return (
    <div className="mb-5 flex items-center justify-between">
      <h1 className="text-2xl font-bold text-slate-900">{children}</h1>
      {action}
    </div>
  )
}

export function Message({ type = 'info', children }) {
  const styles = { info: 'bg-blue-50 text-blue-800', erreur: 'bg-red-50 text-red-700', ok: 'bg-emerald-50 text-emerald-800', vide: 'bg-slate-100 text-slate-600' }
  return children ? <div className={`mb-4 rounded-lg px-4 py-3 text-sm ${styles[type]}`}>{children}</div> : null
}

export function AucuneEntite() {
  return <Message type="vide">Aucune entité accessible. Demandez à un administrateur de vous associer à une société.</Message>
}

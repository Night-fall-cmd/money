import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../AuthContext'
import { useEntite } from '../EntiteContext'

const LIENS = [
  ['/', 'Tableau de bord'],
  ['/transactions', 'Transactions'],
  ['/budgets', 'Budgets'],
  ['/alertes', 'Alertes'],
  ['/rapports', 'Rapports'],
  ['/consolidation', 'Consolidation'],
]

export default function Layout() {
  const { user, logout } = useAuth()
  const { entites, entiteId, setEntiteId, periode, setPeriode } = useEntite()
  const [nonLues, setNonLues] = useState(0)
  const location = useLocation()

  useEffect(() => {
    api.get('/notifications', { params: { non_lues: true } }).then((r) => setNonLues(r.data.length)).catch(() => {})
  }, [location.pathname, entiteId, periode])

  const lien = ({ isActive }) =>
    `flex items-center justify-between rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-white/15 font-semibold text-white' : 'text-blue-100 hover:bg-white/10'}`

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col bg-brand-900 p-4 md:flex">
        <div className="mb-6 px-3 text-xl font-bold tracking-tight text-white">Fin<span className="text-sky-300">Dash</span></div>
        <nav className="flex flex-col gap-1">
          {LIENS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={lien}>
              {label}
              {to === '/alertes' && nonLues > 0 && <span className="rounded-full bg-red-500 px-2 text-xs text-white">{nonLues}</span>}
            </NavLink>
          ))}
          {user.role === 'admin' && <NavLink to="/admin" className={lien}>Administration</NavLink>}
        </nav>
        <div className="mt-auto px-3 text-xs text-blue-200">
          <div className="font-medium text-white">{user.nom || user.email}</div>
          <div className="mb-2 capitalize">{user.role}</div>
          <button onClick={logout} className="underline hover:text-white">Se déconnecter</button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-end gap-4 border-b border-slate-200 bg-white px-6 py-3">
          <div className="min-w-48">
            <label className="label">Entité</label>
            <select className="input" value={entiteId ?? ''} onChange={(e) => setEntiteId(Number(e.target.value))}>
              {entites.length === 0 && <option value="">Aucune entité</option>}
              {entites.map((e) => <option key={e.id} value={e.id}>{e.nom} ({e.devise})</option>)}
            </select>
          </div>
          <div>
            <label className="label">Période</label>
            <input type="month" className="input" value={periode} onChange={(e) => e.target.value && setPeriode(e.target.value)} />
          </div>
          <nav className="ml-auto flex flex-wrap gap-2 md:hidden">
            {LIENS.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'} className="text-xs text-brand-600 underline">{label}</NavLink>)}
          </nav>
        </header>
        <main className="flex-1 p-6"><Outlet /></main>
      </div>
    </div>
  )
}

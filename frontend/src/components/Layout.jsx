import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../AuthContext'
import { useEntite } from '../EntiteContext'
import { Marque } from './ui'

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

  const liens = user.role === 'admin' ? [...LIENS, ['/admin', 'Administration']] : LIENS
  const lien = ({ isActive }) =>
    `flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-0.5 text-sm font-medium transition-colors ${isActive ? 'border-brand-700 text-slate-900' : 'border-transparent text-slate-500 hover:border-slate-400 hover:text-slate-900'}`

  return (
    <div className="min-h-screen">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-slate-900 focus:px-3 focus:py-2 focus:text-sm focus:text-slate-50">Aller au contenu</a>
      <header className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        <div className="flex items-center justify-between gap-4 pb-4">
          <NavLink to="/" aria-label="FinDash, accueil"><Marque /></NavLink>
          <div className="flex items-center gap-4">
            <div className="hidden text-right text-xs leading-tight sm:block">
              <div className="font-semibold text-slate-900">{user.nom || user.email}</div>
              <div className="capitalize text-slate-500">{user.role}</div>
            </div>
            <button onClick={logout} className="btn-light">Se déconnecter</button>
          </div>
        </div>
        <div className="rule-double" />
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 border-b border-slate-300">
          <nav aria-label="Navigation principale" className="-mb-px flex max-w-full gap-6 overflow-x-auto">
            {liens.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} className={lien}>
                {label}
                {to === '/alertes' && nonLues > 0 && (
                  <span className="rounded-sm bg-red-600 px-1.5 text-xs font-semibold leading-5 text-white">
                    <span className="sr-only">{nonLues} non lues</span><span aria-hidden="true">{nonLues}</span>
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-end gap-5 pb-2">
            <label className="block">
              <span className="label">Société</span>
              <select className="input !w-auto min-w-44" value={entiteId ?? ''} onChange={(e) => setEntiteId(Number(e.target.value))}>
                {entites.length === 0 && <option value="">Aucune entité</option>}
                {entites.map((e) => <option key={e.id} value={e.id}>{e.nom} ({e.devise})</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">Période</span>
              <input type="month" className="input !w-auto" value={periode} onChange={(e) => e.target.value && setPeriode(e.target.value)} />
            </label>
          </div>
        </div>
      </header>
      <main id="contenu" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10"><Outlet /></main>
    </div>
  )
}

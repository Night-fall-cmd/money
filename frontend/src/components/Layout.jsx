import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../AuthContext'
import { useEntite } from '../EntiteContext'
import { Marque } from './ui'

const LIENS = [
  ['/', 'Vue d’ensemble'],
  ['/consolidation', 'Consolidation'],
  ['/transactions', 'Grand livre'],
  ['/budgets', 'Budgets'],
  ['/rapports', 'Rapports'],
  ['/alertes', 'Alertes'],
]

const lienClass = ({ isActive }) =>
  `flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors ${
    isActive
      ? 'bg-steel-500/10 font-semibold text-steel-500'
      : 'font-medium text-slate-400 hover:bg-elevated/70 hover:text-slate-50'
  }`

const choix =
  'min-h-9 cursor-pointer rounded-lg border border-stroke bg-slate-950 px-3 text-sm font-medium text-slate-50 transition-colors hover:border-stroke-strong focus:border-steel-500'

export default function Layout() {
  const { user, logout } = useAuth()
  const { entites, entiteId, setEntiteId, periode, setPeriode } = useEntite()
  const [nonLues, setNonLues] = useState(0)
  const { pathname } = useLocation()

  useEffect(() => {
    api.get('/notifications', { params: { non_lues: true } }).then((r) => setNonLues(r.data.length)).catch(() => {})
  }, [pathname, entiteId, periode])

  const liens = user.role === 'admin' ? [...LIENS, ['/admin', 'Administration']] : LIENS

  return (
    <div className="min-h-screen bg-canvas">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-950 focus:p-3 focus:shadow-card">
        Aller au contenu
      </a>

      <header className="sticky top-0 z-30 border-b border-stroke bg-slate-950/95 backdrop-blur">
        <div className="mx-auto max-w-[82rem] px-4 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-6">
              <NavLink to="/" aria-label="FinDash, accueil"><Marque taille="text-base" /></NavLink>
              <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
                {liens.map(([to, label]) => (
                  <NavLink key={to} to={to} end={to === '/'} className={lienClass}>
                    {label}
                    {to === '/alertes' && nonLues > 0 && (
                      <span className="rounded-full bg-amber-950 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-amber-400">
                        {nonLues}<span className="sr-only"> non lues</span>
                      </span>
                    )}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <div className="hidden items-center gap-2 rounded-full border border-stroke bg-sheet px-3 py-1 text-xs text-slate-300 sm:flex">
                <span className="font-medium text-slate-50">{user.nom || user.email}</span>
                <span className="text-slate-600">•</span>
                <span className="capitalize text-steel-500">{user.role}</span>
              </div>
              <button onClick={logout} className="btn-light">Déconnexion</button>
            </div>
          </div>

          <nav aria-label="Navigation mobile" className="flex gap-1 overflow-x-auto pb-2 lg:hidden">
            {liens.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} className={lienClass}>
                {label}
                {to === '/alertes' && nonLues > 0 && (
                  <span className="rounded-full bg-amber-950 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-amber-400">
                    {nonLues}<span className="sr-only"> non lues</span>
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-[82rem] px-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-400">
            <label className="flex items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Société</span>
              <select className={choix} value={entiteId ?? ''} onChange={(e) => setEntiteId(Number(e.target.value))}>
                {entites.length === 0 && <option value="">Aucune entité</option>}
                {entites.map((e) => <option key={e.id} value={e.id}>{e.nom} ({e.devise})</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">Période</span>
              <input type="month" className={choix} value={periode} onChange={(e) => e.target.value && setPeriode(e.target.value)} />
            </label>
          </div>
          <span className="hidden text-xs text-slate-400 sm:inline">
            {entites.length > 0 ? `${entites.length} société${entites.length > 1 ? 's' : ''} active${entites.length > 1 ? 's' : ''}` : 'Aucune société'}
          </span>
        </div>

        <main id="contenu" className="pb-14"><Outlet /></main>
      </div>
    </div>
  )
}

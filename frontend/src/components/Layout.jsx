import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import api from '../api'
import { useAuth } from '../AuthContext'
import { useEntite } from '../EntiteContext'
import { Marque } from './ui'

const NAV_ICONS = {
  '/': (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 shrink-0">
      <rect x="3" y="3" width="6" height="6" rx="1" />
      <rect x="11" y="3" width="6" height="6" rx="1" />
      <rect x="3" y="11" width="6" height="6" rx="1" />
      <rect x="11" y="11" width="6" height="6" rx="1" />
    </svg>
  ),
  '/consolidation': (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 shrink-0">
      <circle cx="5" cy="10" r="2.2" />
      <circle cx="15" cy="5.5" r="2.2" />
      <circle cx="15" cy="14.5" r="2.2" />
      <path d="M7.1 9.1 12.9 6.4M7.1 10.9l5.8 2.7" />
    </svg>
  ),
  '/transactions': (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 shrink-0">
      <rect x="3.5" y="2.5" width="13" height="15" rx="1.5" />
      <path d="M7 6.5h6M7 10h6M7 13.5h4" strokeLinecap="round" />
    </svg>
  ),
  '/budgets': (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 shrink-0">
      <circle cx="10" cy="10" r="7" />
      <path d="M10 6v8M12.2 7.8c0-.9-.9-1.5-2.2-1.5s-2.2.6-2.2 1.5c0 2.2 4.4 1.4 4.4 3.7 0 .9-.9 1.6-2.2 1.6s-2.2-.7-2.2-1.6" strokeLinecap="round" />
    </svg>
  ),
  '/rapports': (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 shrink-0">
      <path d="M5 2.5h7l3.5 3.5V17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1Z" />
      <path d="M12 2.5V6h3.5M7 10h6M7 13.5h6" strokeLinecap="round" />
    </svg>
  ),
  '/alertes': (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 shrink-0">
      <path d="M10 2.5a5 5 0 0 0-5 5v3.2L3.5 13v1h13v-1L15 10.7V7.5a5 5 0 0 0-5-5ZM8.3 16a1.8 1.8 0 0 0 3.4 0" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  '/admin': (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4 shrink-0">
      <circle cx="10" cy="10" r="2.5" />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" strokeLinecap="round" />
    </svg>
  ),
}

const LIENS = [
  ['/', 'Vue d’ensemble', 'Overview'],
  ['/consolidation', 'Consolidation', 'Consolidation'],
  ['/transactions', 'Grand livre', 'Ledger'],
  ['/budgets', 'Budgets', 'Budgets'],
  ['/rapports', 'Rapports', 'Reports'],
  ['/alertes', 'Alertes', 'Alerts'],
]

const lienClass = ({ isActive }) =>
  `flex min-h-9 shrink-0 items-center justify-between gap-2 rounded-md px-3 text-[0.8125rem] transition-colors ${
    isActive
      ? 'bg-elevated font-medium text-slate-50 shadow-sm ring-1 ring-stroke-strong'
      : 'font-normal text-slate-400 hover:bg-white/[0.03] hover:text-slate-200'
  }`

export default function Layout() {
  const { user, logout } = useAuth()
  const { entite, entites, entiteId, setEntiteId, periode, setPeriode } = useEntite()
  const [nonLues, setNonLues] = useState(0)
  const { pathname } = useLocation()

  useEffect(() => {
    api.get('/notifications', { params: { non_lues: true } }).then((r) => setNonLues(r.data.length)).catch(() => {})
  }, [pathname, entiteId, periode])

  const liens = user.role === 'admin' ? [...LIENS, ['/admin', 'Administration', 'Settings']] : LIENS
  const pageCourante = liens.find(([to]) => to === pathname)?.[1] || 'Vue d’ensemble'
  const initiales = (user.nom || user.email || 'FD')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('')

  return (
    <div className="min-h-screen bg-canvas text-slate-100 lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-elevated focus:px-3 focus:py-2 focus:text-xs focus:text-white">
        Aller au contenu
      </a>

      {/* Left Institutional Sidebar */}
      <aside className="border-b border-stroke bg-sidebar lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex h-14 items-center justify-between border-b border-stroke px-4">
          <NavLink to="/" aria-label="FinDash, accueil">
            <Marque />
          </NavLink>
          <button onClick={logout} className="text-xs font-medium text-slate-400 hover:text-white lg:hidden">
            Déconnexion
          </button>
        </div>

        <nav aria-label="Navigation principale" className="flex gap-1 overflow-x-auto px-2.5 py-2.5 lg:flex-col lg:space-y-0.5 lg:overflow-y-auto lg:py-4">
          {liens.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={lienClass}>
              <span className="flex items-center gap-2.5 truncate">
                <span className="text-slate-400">{NAV_ICONS[to]}</span>
                <span className="truncate">{label}</span>
              </span>
              {to === '/alertes' && nonLues > 0 && (
                <span className="rounded bg-amber-950 px-1.5 py-0.5 font-mono text-[11px] font-medium text-amber-400 ring-1 ring-amber-500/30">
                  <span className="sr-only">{nonLues} non lues</span>
                  <span aria-hidden="true">{nonLues}</span>
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto hidden border-t border-stroke px-4 py-3 lg:block">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-sage-400" aria-hidden="true" />
              Système synchronisé
            </span>
            <span className="font-mono text-[10px] text-slate-500">v2.4.1</span>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-col">
        {/* Top Breadcrumb & User Header */}
        <header className="border-b border-stroke bg-sidebar/80 backdrop-blur-sm">
          <div className="flex h-14 flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Groupe</span>
              <span className="text-slate-600">/</span>
              <span className="font-medium text-slate-100">{pageCourante}</span>
            </div>

            <div className="flex items-center gap-3">
              <NavLink
                to="/alertes"
                aria-label="Notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-stroke bg-canvas text-slate-400 transition-colors hover:border-stroke-strong hover:text-slate-100"
              >
                {NAV_ICONS['/alertes']}
                {nonLues > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />
                )}
              </NavLink>

              <div className="flex items-center gap-2.5 border-l border-stroke pl-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-full border border-stroke-strong bg-elevated font-mono text-[11px] font-semibold text-slate-200">
                  {initiales}
                </div>
                <div className="hidden text-left sm:block">
                  <div className="max-w-36 truncate text-xs font-medium leading-tight text-slate-100">
                    {user.nom || user.email}
                  </div>
                  <div className="text-[11px] capitalize leading-tight text-slate-400">{user.role}</div>
                </div>
                <button
                  onClick={logout}
                  title="Se déconnecter"
                  className="ml-1 hidden rounded px-2 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:bg-elevated hover:text-slate-100 lg:inline-block"
                >
                  Quitter
                </button>
              </div>
            </div>
          </div>

          {/* Sub-bar: Institutional Context Selectors */}
          <div className="flex flex-wrap items-center gap-3 border-t border-stroke/70 bg-canvas/60 px-4 py-2.5 sm:px-6">
            <div className="flex items-center gap-2 rounded-md border border-stroke bg-sheet px-2.5 py-1">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-3.5 w-3.5 text-slate-400">
                <circle cx="10" cy="10" r="7" />
                <path d="M3 10h14M10 3a11 11 0 0 1 0 14M10 3a11 11 0 0 0 0 14" />
              </svg>
              <label htmlFor="select-entite" className="sr-only">Société</label>
              <select
                id="select-entite"
                className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none sm:min-w-48"
                value={entiteId ?? ''}
                onChange={(e) => setEntiteId(Number(e.target.value))}
              >
                {entites.length === 0 && <option value="" className="bg-sheet">Aucune entité</option>}
                {entites.map((e) => (
                  <option key={e.id} value={e.id} className="bg-sheet text-slate-100">
                    {e.nom} · {e.devise}
                  </option>
                ))}
              </select>
              <span className="rounded border border-stroke bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                {entites.length} {entites.length > 1 ? 'Entités' : 'Entité'}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-md border border-stroke bg-sheet px-2.5 py-1">
              <label htmlFor="select-periode" className="text-[11px] font-medium text-slate-400">
                Période
              </label>
              <input
                id="select-periode"
                type="month"
                className="bg-transparent font-mono text-xs font-medium text-slate-100 focus:outline-none"
                value={periode}
                onChange={(e) => e.target.value && setPeriode(e.target.value)}
              />
            </div>

            {entite?.devise && (
              <div className="flex items-center gap-1 rounded-md border border-stroke bg-sheet px-2.5 py-1 font-mono text-xs">
                <span className="font-semibold text-slate-100">{entite.devise}</span>
                <span className="text-slate-600">/</span>
                <NavLink to="/consolidation" className="text-slate-400 hover:text-slate-200">
                  Multi-devises
                </NavLink>
              </div>
            )}
          </div>
        </header>

        <main id="contenu" className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

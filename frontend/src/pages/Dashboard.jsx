import {
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js'
import { useEffect, useState } from 'react'
import { Chart } from 'react-chartjs-2'
import { Link } from 'react-router-dom'
import api, { messageErreur } from '../api'
import { AucuneEntite, Message, Rubrique, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { argent, decaler } from '../format'

ChartJS.register(BarController, BarElement, CategoryScale, Filler, LineController, LineElement, LinearScale, PointElement, Tooltip)
ChartJS.defaults.font.family = 'Inter, system-ui, sans-serif'
ChartJS.defaults.color = '#7B8798'

const LONG = { month: 'long', year: 'numeric' }
const mois = (p, opts) => new Date(+p.slice(0, 4), +p.slice(5, 7) - 1, 1).toLocaleDateString('fr-FR', opts)
const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = (v) => `${v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
const rond = (v, devise) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: devise || 'MAD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v ?? 0)

function DeltaBadge({ actuel, avant, hausseBonne = true, depuis }) {
  if (avant == null || avant === 0) {
    return <span className="text-xs text-slate-500">Aucune base de comparaison</span>
  }
  const v = ((actuel - avant) / Math.abs(avant)) * 100
  if (Math.abs(v) < 0.05) {
    return <span className="text-xs text-slate-400">Stable vs {depuis}</span>
  }
  const bon = (v > 0) === hausseBonne
  return (
    <span className={`font-mono text-xs font-medium ${bon ? 'text-sage-400' : 'text-crimson-400'}`}>
      {v > 0 ? '+' : '−'}{pct(Math.abs(v))} <span className="font-sans font-normal text-slate-400">vs {depuis}</span>
    </span>
  )
}

function Sparkline({ points = [], color = '#5C93C4' }) {
  if (points.length < 2) return null
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const w = 68
  const h = 22
  const coords = points
    .map((val, i) => {
      const x = (i / (points.length - 1)) * w
      const y = h - 3 - ((val - min) / span) * (h - 6)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-5 w-16 shrink-0 overflow-visible" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" points={coords} />
    </svg>
  )
}

function KpiCard({ label, valeur, devise, delta, footerLeft, footerRight }) {
  return (
    <div className="card flex flex-col justify-between">
      <div>
        <div className="text-xs font-medium text-slate-400">{label}</div>
        <div className="mt-1.5 font-sans text-2xl font-semibold tracking-tight text-slate-50 tabular-nums">
          {devise ? rond(valeur, devise) : valeur}
        </div>
        <div className="mt-1">{delta}</div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-stroke/70 pt-2.5 text-xs text-slate-400">
        <span className="truncate">{footerLeft}</span>
        {footerRight}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { entite, entiteId, periode } = useEntite()
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    if (!entiteId) return
    let annule = false
    setErreur('')
    Promise.all([
      api.get(`/kpis/${entiteId}/evolution`, { params: { debut: decaler(periode, -11), fin: periode } }),
      api.get(`/kpis/${entiteId}/categories`, { params: { periode } }),
      api.get(`/entites/${entiteId}/budgets/comparaison`, { params: { periode } }),
      api.get(`/entites/${entiteId}/transactions`, { params: { page: 1, taille: 6 } }).catch(() => ({ data: { items: [] } })),
      api.get('/notifications').catch(() => ({ data: [] })),
      api.get(`/kpis/${entiteId}`, { params: { periode } }).catch((e) => {
        if (e.response?.status === 404) return { data: null }
        throw e
      }),
    ])
      .then(([evo, cats, bud, tx, notifs, k]) => {
        if (!annule) {
          setDonnees({
            evolution: evo.data,
            categories: cats.data,
            budget: bud.data,
            transactions: tx.data?.items ?? [],
            alertes: (notifs.data ?? []).filter((n) => n.entite_id === entiteId).slice(0, 5),
            kpis: k.data,
          })
        }
      })
      .catch((e) => {
        if (!annule) setErreur(messageErreur(e))
      })
    return () => {
      annule = true
    }
  }, [entiteId, periode])

  if (!entiteId) return <AucuneEntite />
  const entete = (
    <Titre
      action={
        <div className="flex items-center gap-2">
          <Link to="/transactions" className="btn-light">Grand livre</Link>
          <Link to="/rapports" className="btn">Exporter rapport</Link>
        </div>
      }
    >
      Synthèse financière <span>{entite?.nom} · {mois(periode, LONG)}</span>
    </Titre>
  )

  if (!donnees) {
    return (
      <div>
        {entete}
        <Message type="erreur">{erreur}</Message>
        {!erreur && <p role="status" className="text-xs text-slate-400">Chargement des états consolidés…</p>}
      </div>
    )
  }

  const { evolution, categories, budget, transactions, alertes, kpis } = donnees
  const devise = entite?.devise
  const depenses = categories.filter((c) => c.type === 'depense')
  const totalCharges = depenses.reduce((s, c) => s + c.total, 0)
  const lignesBudget = budget.lignes.filter((l) => l.type === 'depense' && l.prevu > 0)
  const depasses = lignesBudget.filter((l) => l.depasse).length
  const prev = evolution.length > 1 ? evolution[evolution.length - 2] : null
  const depuis = prev ? mois(prev.periode, { month: 'short' }) : ''

  const tauxExecBudget =
    budget.total_prevu_depenses > 0 ? (budget.total_realise_depenses / budget.total_prevu_depenses) * 100 : null
  const margePct = kpis?.marge_pct ?? (kpis?.ca ? (kpis.marge / kpis.ca) * 100 : 0)

  const chartData = {
    labels: evolution.map((p) => mois(p.periode, { month: 'short' })),
    datasets: [
      {
        type: 'line',
        label: 'Chiffre d’affaires (courbe)',
        data: evolution.map((p) => p.ca),
        borderColor: '#5C93C4',
        backgroundColor: 'rgba(59, 110, 156, 0.10)',
        pointBackgroundColor: '#111418',
        pointBorderColor: '#5C93C4',
        pointBorderWidth: 2,
        pointRadius: 3.5,
        pointHoverRadius: 5,
        borderWidth: 1.75,
        tension: 0.15,
        fill: true,
        order: 0,
      },
      {
        type: 'line',
        label: 'Charges (courbe)',
        data: evolution.map((p) => p.charges),
        borderColor: '#49A38F',
        backgroundColor: 'transparent',
        pointBackgroundColor: '#111418',
        pointBorderColor: '#49A38F',
        pointBorderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 4.5,
        borderWidth: 1.5,
        tension: 0.15,
        order: 1,
      },
      {
        type: 'bar',
        label: 'Chiffre d’affaires',
        data: evolution.map((p) => p.ca),
        backgroundColor: '#3B6E9C',
        hoverBackgroundColor: '#4C82B4',
        borderRadius: 2,
        barPercentage: 0.72,
        categoryPercentage: 0.62,
        order: 2,
      },
      {
        type: 'bar',
        label: 'Charges',
        data: evolution.map((p) => p.charges),
        backgroundColor: '#2F7D6D',
        hoverBackgroundColor: '#3A9481',
        borderRadius: 2,
        barPercentage: 0.72,
        categoryPercentage: 0.62,
        order: 3,
      },
    ],
  }

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: {
        grid: { display: false },
        border: { color: '#272E3B' },
        ticks: { color: '#7B8798', font: { size: 11 }, maxRotation: 0 },
      },
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(39, 46, 59, 0.7)' },
        border: { display: false },
        ticks: {
          color: '#7B8798',
          font: { size: 11, family: '"JetBrains Mono", monospace' },
          maxTicksLimit: 6,
          callback: (v) => compact.format(v),
        },
      },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#13171D',
        titleColor: '#F3F5F8',
        bodyColor: '#C5CDD9',
        borderColor: '#343E4F',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 6,
        displayColors: true,
        filter: (item) => item.dataset.type === 'bar',
        callbacks: {
          title: (items) => mois(evolution[items[0].dataIndex].periode, LONG),
          label: (c) => ` ${c.dataset.label} : ${argent(c.parsed.y, devise)}`,
          afterBody: (items) => {
            const p = evolution[items[0].dataIndex]
            return [` Résultat net : ${argent(p.marge, devise)}`, ` Trésorerie : ${argent(p.tresorerie, devise)}`]
          },
        },
      },
    },
  }

  return (
    <div className="space-y-5">
      {entete}
      <Message type="erreur">{erreur}</Message>
      {!kpis && (
        <Message type="vide">
          Aucune écriture comptable sur {mois(periode, LONG)}.{' '}
          <Link to="/transactions" className="font-semibold text-steel-400 underline">
            Importer un grand livre
          </Link>{' '}
          ou sélectionner une autre période.
        </Message>
      )}

      {/* Row 1: 4 Institutional KPI Cards */}
      {kpis && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Chiffre d’affaires consolidé"
            valeur={kpis.ca}
            devise={devise}
            delta={<DeltaBadge actuel={kpis.ca} avant={prev?.ca} depuis={depuis} />}
            footerLeft={`Résultat net : ${rond(kpis.marge, devise)}`}
            footerRight={<Sparkline points={evolution.slice(-6).map((e) => e.ca)} color="#5C93C4" />}
          />
          <KpiCard
            label="Charges d’exploitation"
            valeur={kpis.charges}
            devise={devise}
            delta={<DeltaBadge actuel={kpis.charges} avant={prev?.charges} hausseBonne={false} depuis={depuis} />}
            footerLeft={tauxExecBudget != null ? `${pct(tauxExecBudget)} du budget engagé` : `${depenses.length} postes de charges`}
            footerRight={<Sparkline points={evolution.slice(-6).map((e) => e.charges)} color="#49A38F" />}
          />
          <KpiCard
            label="Trésorerie nette"
            valeur={kpis.tresorerie}
            devise={devise}
            delta={<DeltaBadge actuel={kpis.tresorerie} avant={prev?.tresorerie} depuis={depuis} />}
            footerLeft={`Flux du mois : ${kpis.marge >= 0 ? '+' : ''}${rond(kpis.marge, devise)}`}
            footerRight={<Sparkline points={evolution.slice(-6).map((e) => e.tresorerie)} color="#5C93C4" />}
          />
          <KpiCard
            label="Marge opérationnelle"
            valeur={pct(margePct)}
            delta={
              <span className={`font-mono text-xs font-medium ${margePct >= 0 ? 'text-sage-400' : 'text-crimson-400'}`}>
                {depasses > 0 ? `${depasses} dépassement(s) budget` : 'Budgets sous contrôle'}
              </span>
            }
            footerLeft={`Seuil cible : 20,0 %`}
            footerRight={
              <div className="relative h-1.5 w-16 rounded-full bg-canvas">
                <div
                  className={`h-full rounded-full ${margePct >= 0 ? 'bg-sage-400' : 'bg-crimson-400'}`}
                  style={{ width: `${Math.min(Math.max(margePct, 0), 100)}%` }}
                />
              </div>
            }
          />
        </div>
      )}

      {/* Row 2: Main Performance Chart (8 cols) + Cost Structure Table (4 cols) */}
      <div className="grid gap-4 xl:grid-cols-12">
        <Rubrique
          titre="Performance mensuelle · Chiffre d’affaires vs Charges"
          note={`12 mois glissants · ${mois(periode, LONG)}`}
          className="xl:col-span-8"
        >
          <div className="h-72">
            <Chart
              type="bar"
              role="img"
              aria-label="Comparaison mensuelle du chiffre d’affaires et des charges sur douze mois"
              options={chartOptions}
              data={chartData}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-6 border-t border-stroke/60 pt-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-steel-500" aria-hidden="true" />
              Chiffre d’affaires
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-sage-500" aria-hidden="true" />
              Charges d’exploitation
            </span>
          </div>
        </Rubrique>

        <Rubrique
          titre="Ventilation des charges & Budgets"
          note={mois(periode, { month: 'short', year: 'numeric' })}
          className="flex flex-col justify-between xl:col-span-4"
        >
          {depenses.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">Aucune charge imputée sur cette période.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="th">Poste analytique</th>
                    <th className="th text-right">Montant</th>
                    <th className="th text-right">Part</th>
                  </tr>
                </thead>
                <tbody>
                  {depenses.slice(0, 5).map((c, idx) => {
                    const part = totalCharges ? (c.total / totalCharges) * 100 : 0
                    const dotColors = ['bg-steel-400', 'bg-sage-400', 'bg-slate-400', 'bg-amber-400', 'bg-steel-600']
                    return (
                      <tr key={c.categorie}>
                        <td className="td">
                          <span className="inline-flex items-center gap-2 font-medium text-slate-200">
                            <span className={`h-1.5 w-1.5 rounded-full ${dotColors[idx % dotColors.length]}`} />
                            <span className="max-w-36 truncate">{c.categorie}</span>
                          </span>
                        </td>
                        <td className="td text-right font-mono text-xs text-slate-200">{argent(c.total, devise)}</td>
                        <td className="td text-right font-mono text-xs text-slate-400">{pct(part)}</td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="td">Total Charges</td>
                    <td className="td text-right font-mono text-xs">{argent(totalCharges, devise)}</td>
                    <td className="td text-right font-mono text-xs">100,0 %</td>
                  </tr>
                  {budget.total_prevu_depenses > 0 && (
                    <tr>
                      <td className="td font-normal text-slate-400">Budget Alloué</td>
                      <td className="td text-right font-mono text-xs font-normal text-slate-300">
                        {argent(budget.total_prevu_depenses, devise)}
                      </td>
                      <td
                        className={`td text-right font-mono text-xs ${
                          budget.total_realise_depenses > budget.total_prevu_depenses ? 'text-crimson-400' : 'text-sage-400'
                        }`}
                      >
                        {tauxExecBudget != null ? pct(tauxExecBudget) : '—'}
                      </td>
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-stroke/70 pt-3 text-xs">
            <span className="text-slate-400">Suivi budgétaire détaillé</span>
            <Link to="/budgets" className="font-medium text-steel-400 hover:underline">
              Voir les écarts →
            </Link>
          </div>
        </Rubrique>
      </div>

      {/* Row 3: Recent Journal Entries (8 cols) + Variance & Treasury Alerts (4 cols) */}
      <div className="grid gap-4 xl:grid-cols-12">
        <Rubrique
          titre="Dernières écritures comptables"
          action={
            <Link to="/transactions" className="text-xs font-medium text-steel-400 hover:underline">
              Journal complet →
            </Link>
          }
          className="xl:col-span-8"
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th">Date</th>
                  <th className="th">Catégorie</th>
                  <th className="th">Libellé</th>
                  <th className="th text-right">Montant</th>
                  <th className="th text-right">Statut</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="td font-mono text-xs text-slate-300">{t.date_operation}</td>
                    <td className="td font-medium text-slate-200">{t.categorie_nom}</td>
                    <td className="td max-w-52 truncate text-slate-400">{t.description || '—'}</td>
                    <td className="td text-right font-mono text-xs font-medium text-slate-100">
                      {t.type === 'revenu' ? '+' : '−'}{argent(t.montant, devise)}
                    </td>
                    <td className="td text-right">
                      {t.type === 'revenu' ? (
                        <span className="inline-flex rounded border border-steel-500/30 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800">
                          Comptabilisé
                        </span>
                      ) : (
                        <span className="inline-flex rounded border border-sage-500/30 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-sage-400">
                          Rapproché
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {transactions.length === 0 && (
                  <tr>
                    <td className="td py-6 text-center text-xs text-slate-500" colSpan={5}>
                      Aucune écriture enregistrée pour cette entité.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Rubrique>

        <Rubrique
          titre="Écarts budgétaires & Alertes"
          action={
            <Link to="/alertes" className="text-xs font-medium text-steel-400 hover:underline">
              Gérer →
            </Link>
          }
          className="xl:col-span-4"
        >
          <div className="divide-y divide-stroke/70">
            {lignesBudget.slice(0, 3).map((l) => (
              <div key={l.categorie_id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                <span className="truncate text-xs text-slate-200">{l.categorie}</span>
                <span className={`shrink-0 font-mono text-xs font-medium ${l.depasse ? 'text-crimson-400' : 'text-sage-400'}`}>
                  {l.depasse ? `+${argent(l.ecart, devise)} dépassement` : `conforme (${pct((l.realise / l.prevu) * 100)})`}
                </span>
              </div>
            ))}

            {alertes.map((a) => {
              const [, , texte] = a.message.match(/^\[(.+?)\] (.*)$/) ?? [null, null, a.message]
              return (
                <div key={a.id} className="flex items-start justify-between gap-3 py-2.5">
                  <span className="line-clamp-2 text-xs text-slate-300">{texte}</span>
                  <span className={`shrink-0 font-mono text-[11px] ${a.lu ? 'text-slate-500' : 'text-amber-400'}`}>
                    {a.lu ? 'traité' : 'actif'}
                  </span>
                </div>
              )
            })}

            {lignesBudget.length === 0 && alertes.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">Aucun écart ni alerte active sur la période.</p>
            )}
          </div>
        </Rubrique>
      </div>
    </div>
  )
}

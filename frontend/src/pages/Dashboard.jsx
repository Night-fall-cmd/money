import { CategoryScale, Chart as ChartJS, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js'
import { useEffect, useState } from 'react'
import { Line } from 'react-chartjs-2'
import api, { messageErreur } from '../api'
import { AucuneEntite, KpiCard, Message, Rubrique, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { argent, decaler } from '../format'

ChartJS.register(CategoryScale, LineElement, LinearScale, PointElement, Tooltip)
ChartJS.defaults.font.family = '"Hanken Grotesk", system-ui, sans-serif'
ChartJS.defaults.color = '#5C5847'

// Le style de trait (plein / pointillé) double la couleur : on ne lit pas le graphique à la couleur seule.
const SERIES = [
  { cle: 'ca', nom: 'Chiffre d’affaires', couleur: '#1F5742' },
  { cle: 'charges', nom: 'Charges', couleur: '#B02A1B' },
  { cle: 'tresorerie', nom: 'Trésorerie', couleur: '#171713', pointille: true },
]
const LONG = { month: 'long', year: 'numeric' }
const mois = (p, opts) => new Date(+p.slice(0, 4), +p.slice(5, 7) - 1, 1).toLocaleDateString('fr-FR', opts)
const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })
const pct = (v) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}\u00a0%`

function Variation({ actuel, avant, hausseBonne = true, depuis }) {
  if (!avant) return <span className="text-slate-500">Pas de mois précédent à comparer</span>
  const v = ((actuel - avant) / Math.abs(avant)) * 100
  if (Math.abs(v) < 0.05) return <span className="text-slate-500">Stable depuis {depuis}</span>
  const bon = (v > 0) === hausseBonne
  return (
    <span className={bon ? 'text-emerald-700' : 'text-red-600'}>
      <span aria-hidden="true">{v > 0 ? '↑' : '↓'}</span> {v > 0 ? '+' : '−'}{pct(Math.abs(v))} <span className="text-slate-500">vs {depuis}</span>
      <span className="sr-only"> ({bon ? 'favorable' : 'défavorable'})</span>
    </span>
  )
}

export default function Dashboard() {
  const { entite, entiteId, periode } = useEntite()
  const [kpis, setKpis] = useState(null)
  const [evolution, setEvolution] = useState([])
  const [categories, setCategories] = useState([])
  const [budget, setBudget] = useState(null)
  const [erreur, setErreur] = useState('')
  const [vide, setVide] = useState(false)

  useEffect(() => {
    if (!entiteId) return
    let annule = false
    ;(async () => {
      setErreur(''); setVide(false)
      try {
        const [evo, cats, bud] = await Promise.all([
          api.get(`/kpis/${entiteId}/evolution`, { params: { debut: decaler(periode, -11), fin: periode } }),
          api.get(`/kpis/${entiteId}/categories`, { params: { periode } }),
          api.get(`/entites/${entiteId}/budgets/comparaison`, { params: { periode } }),
        ])
        const k = await api.get(`/kpis/${entiteId}`, { params: { periode } }).then((r) => r.data).catch((e) => {
          if (e.response?.status === 404) return null
          throw e
        })
        if (annule) return
        setKpis(k); setVide(!k); setEvolution(evo.data); setCategories(cats.data); setBudget(bud.data)
      } catch (e) { if (!annule) setErreur(messageErreur(e)) }
    })()
    return () => { annule = true }
  }, [entiteId, periode])

  if (!entiteId) return <AucuneEntite />
  const devise = entite?.devise
  const depenses = categories.filter((c) => c.type === 'depense')
  const totalCharges = depenses.reduce((s, c) => s + c.total, 0)
  const lignesBudget = (budget?.lignes ?? []).filter((l) => l.type === 'depense' && l.prevu > 0)
  const depasses = lignesBudget.filter((l) => l.depasse).length
  const prev = evolution.length > 1 ? evolution[evolution.length - 2] : null
  const depuis = prev ? mois(prev.periode, { month: 'long' }) : ''

  const data = {
    labels: evolution.map((p) => mois(p.periode, { month: 'short' })),
    datasets: SERIES.map((s) => ({
      label: s.nom, data: evolution.map((p) => p[s.cle]), borderColor: s.couleur, backgroundColor: s.couleur,
      borderWidth: 2, borderDash: s.pointille ? [5, 4] : [], pointRadius: 0, pointHoverRadius: 4, tension: 0,
    })),
  }
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: { grid: { display: false }, border: { color: '#171713' }, ticks: { maxRotation: 0 } },
      y: { grid: { color: '#DAD4C2' }, border: { display: false }, ticks: { maxTicksLimit: 6, callback: (v) => compact.format(v) } },
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#FBFAF6', titleColor: '#171713', bodyColor: '#34322B', borderColor: '#171713', borderWidth: 1,
        padding: 10, cornerRadius: 2, boxPadding: 4, titleFont: { weight: '600' },
        callbacks: {
          title: (items) => mois(evolution[items[0].dataIndex].periode, LONG),
          label: (c) => `${c.dataset.label} : ${argent(c.parsed.y, devise)}`,
        },
      },
    },
  }

  return (
    <div>
      <Titre>Tableau de bord <span>· {entite?.nom}</span></Titre>
      <Message type="erreur">{erreur}</Message>
      {vide && <Message type="vide">Aucune donnée pour {periode}. Importez des transactions ou choisissez une autre période.</Message>}

      {kpis && (
        <>
          <p className="mb-8 max-w-3xl font-serif text-[1.5rem] leading-snug text-slate-800">
            {entite?.nom} {kpis.marge >= 0 ? 'dégage un résultat de' : 'enregistre une perte de'}{' '}
            <strong className="font-semibold text-slate-900">{argent(Math.abs(kpis.marge), devise)}</strong> en {mois(periode, LONG)}
            {kpis.marge_pct != null && <>, soit {pct(kpis.marge_pct)} du chiffre d’affaires</>}.
            {lignesBudget.length > 0 && (depasses
              ? ` ${depasses} budget${depasses > 1 ? 's' : ''} de charges ${depasses > 1 ? 'sont dépassés' : 'est dépassé'}.`
              : ' Tous les budgets de charges sont respectés.')}
          </p>
          <section aria-label="Chiffres du mois" className="mb-12 grid grid-cols-1 gap-px border-y border-slate-900 bg-slate-300 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Chiffre d’affaires" valeur={kpis.ca} devise={devise} sub={<Variation actuel={kpis.ca} avant={prev?.ca} depuis={depuis} />} />
            <KpiCard label="Charges" valeur={kpis.charges} devise={devise} sub={<Variation actuel={kpis.charges} avant={prev?.charges} hausseBonne={false} depuis={depuis} />} />
            <KpiCard label="Marge" valeur={kpis.marge} devise={devise} tone={kpis.marge >= 0 ? 'text-emerald-700' : 'text-red-600'} sub={<Variation actuel={kpis.marge} avant={prev?.marge} depuis={depuis} />} />
            <KpiCard label="Trésorerie" valeur={kpis.tresorerie} devise={devise} tone={kpis.tresorerie >= 0 ? 'text-slate-900' : 'text-red-600'} sub={<Variation actuel={kpis.tresorerie} avant={prev?.tresorerie} depuis={depuis} />} />
          </section>
        </>
      )}

      <Rubrique titre="Évolution sur 12 mois" note={`jusqu’à ${mois(periode, LONG)}`} className="mb-12">
        <ul className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-700">
          {SERIES.map((s) => (
            <li key={s.cle} className="flex items-center gap-2">
              <svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" stroke={s.couleur} strokeWidth="2" strokeDasharray={s.pointille ? '5 4' : undefined} /></svg>
              {s.nom}
            </li>
          ))}
        </ul>
        <div className="h-72">
          <Line role="img" aria-label="Courbes mensuelles du chiffre d’affaires, des charges et de la trésorerie sur douze mois" options={options} data={data} />
        </div>
      </Rubrique>

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <Rubrique titre="Où part l’argent" note={`charges de ${mois(periode, LONG)}`}>
          {depenses.length ? (
            <ol className="space-y-4">
              {depenses.map((c) => {
                const part = totalCharges ? (c.total / totalCharges) * 100 : 0
                return (
                  <li key={c.categorie} className="text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-slate-800">{c.categorie}</span>
                      <span className="tabular-nums text-slate-900">{argent(c.total, devise)} <span className="ml-1 text-xs text-slate-500">{pct(part)}</span></span>
                    </div>
                    <div className="mt-1.5 h-1.5 bg-slate-200" aria-hidden="true"><div className="h-full bg-brand-700" style={{ width: `${part}%` }} /></div>
                  </li>
                )
              })}
            </ol>
          ) : <p className="text-sm text-slate-500">Aucune charge sur la période.</p>}
        </Rubrique>

        <Rubrique titre="Budget des charges" note="réalisé / prévu, repère noir = prévu">
          {lignesBudget.length ? (
            <ul className="space-y-5">
              {lignesBudget.map((l) => {
                const echelle = Math.max(l.prevu, l.realise) || 1
                return (
                  <li key={l.categorie_id} className="text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-slate-800">{l.categorie}</span>
                      <span className={`tabular-nums ${l.depasse ? 'font-semibold text-red-600' : 'text-slate-900'}`}>{argent(l.realise, devise)} <span className="font-normal text-slate-500">/ {argent(l.prevu, devise)}</span></span>
                    </div>
                    <div className="relative mt-1.5 flex h-1.5 bg-slate-200" aria-hidden="true">
                      <div className="h-full bg-brand-700" style={{ width: `${(Math.min(l.realise, l.prevu) / echelle) * 100}%` }} />
                      <div className="h-full bg-red-600" style={{ width: `${(Math.max(l.realise - l.prevu, 0) / echelle) * 100}%` }} />
                      <div className="absolute inset-y-[-4px] w-px bg-slate-900" style={{ left: `${(l.prevu / echelle) * 100}%` }} />
                    </div>
                    {l.depasse && <div className="mt-1.5 text-xs text-red-600">Dépassé de {argent(l.ecart, devise)}{l.ecart_pct != null && ` (${pct(l.ecart_pct)})`}</div>}
                  </li>
                )
              })}
            </ul>
          ) : <p className="text-sm text-slate-500">Aucun budget défini pour {periode}. Rendez-vous dans « Budgets ».</p>}
        </Rubrique>
      </div>
    </div>
  )
}

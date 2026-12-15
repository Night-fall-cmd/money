import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js'
import { useEffect, useState } from 'react'
import { Bar, Doughnut, Line } from 'react-chartjs-2'
import api, { messageErreur } from '../api'
import { AucuneEntite, KpiCard, Message, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { argent, decaler } from '../format'

ChartJS.register(ArcElement, BarElement, CategoryScale, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip)
const COULEURS = ['#1f5fa8', '#0ea5a4', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b', '#22c55e']
const options = { responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false } }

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
  const lignesBudget = (budget?.lignes ?? []).filter((l) => l.type === 'depense' && l.prevu > 0)

  return (
    <div>
      <Titre>Tableau de bord <span className="text-slate-400">· {entite?.nom}</span></Titre>
      <Message type="erreur">{erreur}</Message>
      {vide && <Message type="vide">Aucune donnée pour {periode}. Importez des transactions ou choisissez une autre période.</Message>}

      {kpis && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="Chiffre d’affaires" value={argent(kpis.ca, devise)} />
          <KpiCard label="Charges" value={argent(kpis.charges, devise)} />
          <KpiCard label="Marge" value={argent(kpis.marge, devise)} sub={kpis.marge_pct != null ? `${kpis.marge_pct} % du CA` : ''} tone={kpis.marge >= 0 ? 'text-emerald-600' : 'text-red-600'} />
          <KpiCard label="Trésorerie" value={argent(kpis.tresorerie, devise)} tone={kpis.tresorerie >= 0 ? 'text-slate-900' : 'text-red-600'} />
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="card xl:col-span-2">
          <h2 className="mb-3 font-semibold">Évolution sur 12 mois</h2>
          <div className="h-72">
            <Line options={options} data={{
              labels: evolution.map((p) => p.periode),
              datasets: [
                { label: 'Chiffre d’affaires', data: evolution.map((p) => p.ca), borderColor: COULEURS[0], backgroundColor: COULEURS[0], tension: 0.3 },
                { label: 'Charges', data: evolution.map((p) => p.charges), borderColor: COULEURS[3], backgroundColor: COULEURS[3], tension: 0.3 },
                { label: 'Trésorerie', data: evolution.map((p) => p.tresorerie), borderColor: COULEURS[1], backgroundColor: COULEURS[1], borderDash: [6, 4], tension: 0.3 },
              ],
            }} />
          </div>
        </div>
        <div className="card">
          <h2 className="mb-3 font-semibold">Répartition des charges</h2>
          <div className="h-72">
            {depenses.length ? (
              <Doughnut options={{ responsive: true, maintainAspectRatio: false }} data={{ labels: depenses.map((c) => c.categorie), datasets: [{ data: depenses.map((c) => c.total), backgroundColor: COULEURS }] }} />
            ) : <p className="text-sm text-slate-500">Aucune charge sur la période.</p>}
          </div>
        </div>
        <div className="card xl:col-span-3">
          <h2 className="mb-3 font-semibold">Budget prévisionnel vs réalisé (charges)</h2>
          {lignesBudget.length ? (
            <div className="h-64">
              <Bar options={options} data={{
                labels: lignesBudget.map((l) => l.categorie),
                datasets: [
                  { label: 'Prévu', data: lignesBudget.map((l) => l.prevu), backgroundColor: '#94a3b8' },
                  { label: 'Réalisé', data: lignesBudget.map((l) => l.realise), backgroundColor: lignesBudget.map((l) => (l.depasse ? '#ef4444' : COULEURS[0])) },
                ],
              }} />
            </div>
          ) : <p className="text-sm text-slate-500">Aucun budget défini pour {periode}. Rendez-vous dans « Budgets ».</p>}
        </div>
      </div>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import api, { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { AucuneEntite, Message, Rubrique, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { argent, peut } from '../format'

const KPI = { ca: 'Chiffre d’affaires', charges: 'Charges', marge: 'Marge', tresorerie: 'Trésorerie' }
const OPERATEUR = { '>': 'au-dessus de', '<': 'en dessous de' }
const CANAL = { app: 'Application', email: 'Email', both: 'Application + email' }
const VIDE = { kpi: 'charges', operateur: '>', seuil: '', canal: 'app', destinataire: '' }
const choix = (o) => Object.entries(o).map(([k, v]) => <option key={k} value={k}>{v}</option>)

export default function Alertes() {
  const { user } = useAuth()
  const { entite, entiteId, periode } = useEntite()
  const [alertes, setAlertes] = useState([])
  const [notifs, setNotifs] = useState([])
  const [filtre, setFiltre] = useState('nonlues')
  const [form, setForm] = useState(VIDE)
  const [msg, setMsg] = useState({ type: 'info', texte: '' })
  const ecriture = peut(user, 'dirigeant')

  const charger = useCallback(async () => {
    if (!entiteId) return
    try {
      const [a, n] = await Promise.all([api.get(`/entites/${entiteId}/alertes`), api.get('/notifications')])
      setAlertes(a.data); setNotifs(n.data.filter((x) => x.entite_id === entiteId))
    } catch (e) { setMsg({ type: 'erreur', texte: messageErreur(e) }) }
  }, [entiteId])
  useEffect(() => { charger() }, [charger])

  const agir = async (fn) => {
    try { await fn(); await charger() } catch (e) { setMsg({ type: 'erreur', texte: messageErreur(e) }) }
  }
  const champ = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const creer = (e) => {
    e.preventDefault()
    agir(async () => { await api.post(`/entites/${entiteId}/alertes`, form); setForm(VIDE); setMsg({ type: 'ok', texte: 'Règle créée.' }) })
  }
  const supprimer = (id) => window.confirm('Supprimer cette règle ?') && agir(() => api.delete(`/entites/${entiteId}/alertes/${id}`))
  const basculer = ({ id, ...a }) => agir(() => api.put(`/entites/${entiteId}/alertes/${id}`, { ...a, active: !a.active }))
  const lire = (id) => agir(() => api.patch(`/notifications/${id}/lu`))
  const verifier = () => agir(async () => {
    const { data } = await api.post(`/entites/${entiteId}/alertes/verifier`, null, { params: { periode } })
    const n = data.declenchees.length
    setMsg({ type: n ? 'info' : 'ok', texte: n ? `Dépassements pour ${periode} : ${n}, dont ${data.nouvelles} nouveau(x).` : `Aucun dépassement pour ${periode}.` })
  })

  if (!entiteId) return <AucuneEntite />
  const nonLues = notifs.filter((n) => !n.lu)
  const visibles = filtre === 'nonlues' ? nonLues : notifs

  return (
    <div>
      <Titre action={<button className="btn" onClick={verifier}>Vérifier {periode}</button>}>Alertes <span>{entite?.nom}</span></Titre>
      <Message type={msg.type}>{msg.texte}</Message>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="card min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <h2>Notifications</h2>
            <div className="flex gap-1 rounded-lg border border-stroke bg-canvas p-1">
              {[['nonlues', `Non lues (${nonLues.length})`], ['toutes', `Toutes (${notifs.length})`]].map(([k, v]) => (
                <button key={k} type="button" aria-pressed={filtre === k} onClick={() => setFiltre(k)} className={`min-h-9 rounded-md px-3 text-sm font-medium ${filtre === k ? 'bg-sheet text-slate-900 shadow-card' : 'text-slate-500'}`}>{v}</button>
              ))}
            </div>
          </div>
          {visibles.length === 0 && <p className="py-12 text-center text-sm text-slate-500">{filtre === 'nonlues' ? 'Aucune notification à lire.' : 'Aucune notification. Lancez une vérification pour contrôler vos seuils.'}</p>}
          <ul className="divide-y divide-slate-100">
            {visibles.map((n) => {
              const [, per, texte] = n.message.match(/^\[(.+?)\] (.*)$/) ?? [null, null, n.message]
              return (
                <li key={n.id} className="flex flex-wrap items-start gap-3 py-4">
                  <span aria-hidden="true" className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.lu ? 'bg-slate-300' : n.kind === 'budget' ? 'bg-amber-400' : 'bg-crimson-400'}`} />
                  <div className="min-w-0 flex-1 basis-56">
                    <p className={`break-words text-sm ${n.lu ? 'text-slate-500' : 'font-medium text-slate-900'}`}>{texte}</p>
                    <p className="mt-1 text-xs text-slate-500">{n.kind === 'budget' ? 'Budget' : 'Seuil'}{per && ` pour ${per}`}</p>
                  </div>
                  {!n.lu && <button className="btn-light" onClick={() => lire(n.id)}>Marquer comme lu</button>}
                </li>
              )
            })}
          </ul>
        </section>

        <div className="space-y-6">
          <Rubrique titre="Règles surveillées">
            {alertes.length === 0 && <p className="text-sm text-slate-500">Aucune règle définie.</p>}
            <ul className="divide-y divide-slate-100">
              {alertes.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  {ecriture && (
                    <button type="button" role="switch" aria-checked={a.active} aria-label={`Activer la règle ${KPI[a.kpi]} ${OPERATEUR[a.operateur]} ${a.seuil}`} onClick={() => basculer(a)} className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${a.active ? 'bg-steel-500' : 'bg-slate-700'}`}>
                      <span className={`h-5 w-5 rounded-full bg-white transition-transform ${a.active ? 'translate-x-5' : ''}`} />
                    </button>
                  )}
                  <div className="min-w-0 flex-1 text-sm">
                    <div className={`font-medium ${a.active ? 'text-slate-900' : 'text-slate-400'}`}>{KPI[a.kpi]} {OPERATEUR[a.operateur]} {argent(a.seuil, entite?.devise)}</div>
                    <div className="text-xs text-slate-500">{CANAL[a.canal]}{!a.active && ', en pause'}</div>
                  </div>
                  {ecriture && <button className="btn-danger" onClick={() => supprimer(a.id)}>Supprimer</button>}
                </li>
              ))}
            </ul>
          </Rubrique>
          {ecriture && (
            <Rubrique titre="Nouvelle règle">
              <form onSubmit={creer} className="grid grid-cols-2 gap-3">
                <label className="col-span-2"><span className="label">Quand</span><select className="input" value={form.kpi} onChange={champ('kpi')}>{choix(KPI)}</select></label>
                <label><span className="label">Passe</span><select className="input" value={form.operateur} onChange={champ('operateur')}>{choix(OPERATEUR)}</select></label>
                <label><span className="label">Seuil ({entite?.devise})</span><input type="number" inputMode="decimal" step="0.01" required className="input" value={form.seuil} onChange={champ('seuil')} /></label>
                <label className="col-span-2"><span className="label">Me prévenir par</span><select className="input" value={form.canal} onChange={champ('canal')}>{choix(CANAL)}</select></label>
                {form.canal !== 'app' && <label className="col-span-2"><span className="label">Email du destinataire</span><input type="email" required spellCheck={false} className="input" value={form.destinataire} onChange={champ('destinataire')} /></label>}
                <button className="btn col-span-2">Créer la règle</button>
              </form>
            </Rubrique>
          )}
        </div>
      </div>
    </div>
  )
}

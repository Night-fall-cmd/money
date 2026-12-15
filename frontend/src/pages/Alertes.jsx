import { useCallback, useEffect, useState } from 'react'
import api, { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { AucuneEntite, Message, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { argent, peut } from '../format'

const KPI = { ca: 'Chiffre d’affaires', charges: 'Charges', marge: 'Marge', tresorerie: 'Trésorerie' }
const CANAL = { app: 'Application', email: 'Email', both: 'Application + email' }
const VIDE = { kpi: 'charges', operateur: '>', seuil: '', canal: 'app', destinataire: '' }

export default function Alertes() {
  const { user } = useAuth()
  const { entite, entiteId, periode } = useEntite()
  const [alertes, setAlertes] = useState([])
  const [notifs, setNotifs] = useState([])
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

  const creer = async (e) => {
    e.preventDefault()
    try { await api.post(`/entites/${entiteId}/alertes`, form); setForm(VIDE); charger() } catch (err) { setMsg({ type: 'erreur', texte: messageErreur(err) }) }
  }
  const supprimer = async (id) => { await api.delete(`/entites/${entiteId}/alertes/${id}`); charger() }
  const basculer = async (a) => {
    const { id, ...reste } = a
    await api.put(`/entites/${entiteId}/alertes/${id}`, { ...reste, active: !a.active }); charger()
  }
  const verifier = async () => {
    try {
      const r = await api.post(`/entites/${entiteId}/alertes/verifier`, null, { params: { periode } })
      setMsg({ type: r.data.declenchees.length ? 'erreur' : 'ok', texte: r.data.declenchees.length ? `${r.data.declenchees.length} dépassement(s) détecté(s) pour ${periode} (${r.data.nouvelles} nouvelle(s) notification(s)).` : `Aucun dépassement pour ${periode}.` })
      charger()
    } catch (err) { setMsg({ type: 'erreur', texte: messageErreur(err) }) }
  }
  const lire = async (id) => { await api.patch(`/notifications/${id}/lu`); charger() }

  if (!entiteId) return <AucuneEntite />
  return (
    <div>
      <Titre action={<button className="btn" onClick={verifier}>Vérifier {periode}</button>}>Alertes <span className="text-slate-400">· {entite?.nom}</span></Titre>
      <Message type={msg.type}>{msg.texte}</Message>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          {ecriture && (
            <form onSubmit={creer} className="card grid grid-cols-2 gap-3">
              <div><label className="label">Indicateur</label><select className="input" value={form.kpi} onChange={(e) => setForm({ ...form, kpi: e.target.value })}>{Object.entries(KPI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="label">Condition</label><select className="input" value={form.operateur} onChange={(e) => setForm({ ...form, operateur: e.target.value })}><option value=">">supérieur à</option><option value="<">inférieur à</option></select></div>
                <div><label className="label">Seuil</label><input type="number" step="0.01" required className="input" value={form.seuil} onChange={(e) => setForm({ ...form, seuil: e.target.value })} /></div>
              </div>
              <div><label className="label">Notification</label><select className="input" value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value })}>{Object.entries(CANAL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
              <div><label className="label">Email du destinataire</label><input type="email" className="input" disabled={form.canal === 'app'} required={form.canal !== 'app'} value={form.destinataire} onChange={(e) => setForm({ ...form, destinataire: e.target.value })} /></div>
              <button className="btn col-span-2">Créer l’alerte</button>
            </form>
          )}
          <div className="card">
            <h2 className="mb-2 font-semibold">Règles d’alerte</h2>
            {alertes.length === 0 && <p className="text-sm text-slate-500">Aucune règle définie.</p>}
            {alertes.map((a) => (
              <div key={a.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm last:border-0">
                <span className={a.active ? '' : 'text-slate-400 line-through'}>{KPI[a.kpi]} {a.operateur} {argent(a.seuil, entite?.devise)} <span className="text-xs text-slate-400">({CANAL[a.canal]})</span></span>
                {ecriture && <span className="flex gap-2"><button className="btn-light" onClick={() => basculer(a)}>{a.active ? 'Désactiver' : 'Activer'}</button><button className="btn-danger" onClick={() => supprimer(a.id)}>Supprimer</button></span>}
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h2 className="mb-2 font-semibold">Notifications</h2>
          {notifs.length === 0 && <p className="text-sm text-slate-500">Aucune notification.</p>}
          {notifs.map((n) => (
            <div key={n.id} className={`flex items-start justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0 ${n.lu ? 'text-slate-400' : ''}`}>
              <span><span className={`mr-2 rounded px-1.5 text-xs ${n.kind === 'budget' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>{n.kind}</span>{n.message}</span>
              {!n.lu && <button className="btn-light shrink-0" onClick={() => lire(n.id)}>Marquer lu</button>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

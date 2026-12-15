import { useCallback, useEffect, useState } from 'react'
import api, { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { Message, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { argent, peut } from '../format'

export default function Consolidation() {
  const { user } = useAuth()
  const { entites, periode } = useEntite()
  const [devise, setDevise] = useState('MAD')
  const [resultat, setResultat] = useState(null)
  const [taux, setTaux] = useState([])
  const [formTaux, setFormTaux] = useState({ devise_source: 'EUR', devise_cible: 'MAD', taux: '' })
  const [msg, setMsg] = useState({ type: 'info', texte: '' })
  const ecriture = peut(user, 'dirigeant')

  const chargerTaux = useCallback(async () => { try { setTaux((await api.get('/taux')).data) } catch { /* ignoré */ } }, [])
  const consolider = useCallback(async () => {
    setMsg({ type: 'info', texte: '' })
    try { setResultat((await api.get('/consolidation', { params: { periode, devise } })).data) } catch (e) { setResultat(null); setMsg({ type: 'erreur', texte: messageErreur(e) }) }
  }, [periode, devise])

  useEffect(() => { chargerTaux() }, [chargerTaux])
  useEffect(() => { if (entites.length && devise.length === 3) consolider() }, [consolider, entites.length, taux.length])

  const definirTaux = async (e) => {
    e.preventDefault()
    try { await api.put('/taux', formTaux); setFormTaux({ ...formTaux, taux: '' }); await chargerTaux(); consolider() } catch (err) { setMsg({ type: 'erreur', texte: messageErreur(err) }) }
  }
  const supprimerTaux = async (id) => { await api.delete(`/taux/${id}`); chargerTaux() }

  const d = resultat?.devise_cible
  return (
    <div>
      <Titre>Consolidation multi-sociétés <span className="text-slate-400">· {periode}</span></Titre>
      <Message type={msg.type}>{msg.texte}</Message>
      <div className="mb-4 flex items-end gap-3">
        <div><label className="label">Devise de consolidation</label><input className="input w-32 uppercase" maxLength={3} value={devise} onChange={(e) => setDevise(e.target.value.toUpperCase())} /></div>
      </div>
      {resultat && (
        <div className="card mb-6 overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Société</th><th className="th">Devise</th><th className="th text-right">Taux</th><th className="th text-right">CA</th><th className="th text-right">Charges</th><th className="th text-right">Marge</th><th className="th text-right">Trésorerie</th></tr></thead>
            <tbody>
              {resultat.entites.map((l) => (
                <tr key={l.entite_id}><td className="td">{l.nom}</td><td className="td">{l.devise}</td><td className="td text-right">{l.taux}</td>
                  <td className="td text-right">{argent(l.ca, d)}</td><td className="td text-right">{argent(l.charges, d)}</td><td className="td text-right">{argent(l.marge, d)}</td><td className="td text-right">{argent(l.tresorerie, d)}</td></tr>
              ))}
            </tbody>
            <tfoot><tr className="font-semibold"><td className="td" colSpan={3}>Total consolidé ({d})</td><td className="td text-right">{argent(resultat.ca, d)}</td><td className="td text-right">{argent(resultat.charges, d)}</td><td className="td text-right">{argent(resultat.marge, d)}</td><td className="td text-right">{argent(resultat.tresorerie, d)}</td></tr></tfoot>
          </table>
        </div>
      )}
      <div className="card">
        <h2 className="mb-3 font-semibold">Taux de change</h2>
        {ecriture && (
          <form onSubmit={definirTaux} className="mb-4 flex flex-wrap items-end gap-3">
            <div><label className="label">De</label><input required maxLength={3} className="input w-24 uppercase" value={formTaux.devise_source} onChange={(e) => setFormTaux({ ...formTaux, devise_source: e.target.value.toUpperCase() })} /></div>
            <div><label className="label">Vers</label><input required maxLength={3} className="input w-24 uppercase" value={formTaux.devise_cible} onChange={(e) => setFormTaux({ ...formTaux, devise_cible: e.target.value.toUpperCase() })} /></div>
            <div><label className="label">1 unité vaut</label><input required type="number" step="0.000001" min="0.000001" className="input w-36" value={formTaux.taux} onChange={(e) => setFormTaux({ ...formTaux, taux: e.target.value })} /></div>
            <button className="btn">Enregistrer</button>
          </form>
        )}
        {taux.length === 0 && <p className="text-sm text-slate-500">Aucun taux défini. Le taux inverse est déduit automatiquement.</p>}
        {taux.map((t) => (
          <div key={t.id} className="flex items-center justify-between border-b border-slate-100 py-2 text-sm last:border-0">
            <span>1 {t.devise_source} = {t.taux} {t.devise_cible}</span>
            {ecriture && <button className="btn-danger" onClick={() => supprimerTaux(t.id)}>Supprimer</button>}
          </div>
        ))}
      </div>
    </div>
  )
}

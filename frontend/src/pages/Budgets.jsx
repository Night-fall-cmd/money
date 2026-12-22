import { useCallback, useEffect, useState } from 'react'
import api, { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { AucuneEntite, Message, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { argent, peut } from '../format'

export default function Budgets() {
  const { user } = useAuth()
  const { entite, entiteId, periode } = useEntite()
  const [comp, setComp] = useState(null)
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ categorie_id: '', montant_prevu: '' })
  const [msg, setMsg] = useState({ type: 'info', texte: '' })
  const ecriture = peut(user, 'dirigeant')

  const charger = useCallback(async () => {
    if (!entiteId) return
    try {
      const [c, cats] = await Promise.all([api.get(`/entites/${entiteId}/budgets/comparaison`, { params: { periode } }), api.get(`/entites/${entiteId}/categories`)])
      setComp(c.data); setCategories(cats.data)
    } catch (e) { setMsg({ type: 'erreur', texte: messageErreur(e) }) }
  }, [entiteId, periode])
  useEffect(() => { charger() }, [charger])

  const definir = async (e) => {
    e.preventDefault()
    try {
      await api.put(`/entites/${entiteId}/budgets`, { categorie_id: Number(form.categorie_id), periode, montant_prevu: form.montant_prevu })
      setForm({ categorie_id: '', montant_prevu: '' }); setMsg({ type: 'ok', texte: 'Budget enregistré.' }); charger()
    } catch (err) { setMsg({ type: 'erreur', texte: messageErreur(err) }) }
  }

  if (!entiteId) return <AucuneEntite />
  return (
    <div>
      <Titre>Budgets <span className="text-slate-400">· {entite?.nom} · {periode}</span></Titre>
      <Message type={msg.type}>{msg.texte}</Message>
      {ecriture && (
        <form onSubmit={definir} className="card mb-6 flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <label className="label">Catégorie</label>
            <select required className="input" value={form.categorie_id} onChange={(e) => setForm({ ...form, categorie_id: e.target.value })}>
              <option value="">Choisir…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.nom} ({c.type})</option>)}
            </select>
          </div>
          <div><label className="label">Montant prévu ({entite?.devise})</label><input type="number" step="0.01" min="0" required className="input" value={form.montant_prevu} onChange={(e) => setForm({ ...form, montant_prevu: e.target.value })} /></div>
          <button className="btn">Définir pour {periode}</button>
        </form>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead><tr><th className="th">Catégorie</th><th className="th text-right">Prévu</th><th className="th text-right">Réalisé</th><th className="th text-right">Écart</th><th className="th text-right">Écart %</th><th className="th" /></tr></thead>
          <tbody>
            {(comp?.lignes ?? []).map((l) => (
              <tr key={l.categorie_id} className={l.depasse ? 'bg-crimson-950/60' : ''}>
                <td className="td">{l.categorie} <span className="text-xs text-slate-400">{l.type}</span></td>
                <td className="td text-right">{argent(l.prevu, comp.devise)}</td>
                <td className="td text-right">{argent(l.realise, comp.devise)}</td>
                <td className="td text-right">{argent(l.ecart, comp.devise)}</td>
                <td className="td text-right">{l.ecart_pct != null ? `${l.ecart_pct} %` : '-'}</td>
                <td className="td">{l.depasse && <span className="rounded border border-crimson-500/30 bg-crimson-950 px-2 py-0.5 text-[11px] font-medium text-crimson-400">Dépassé</span>}</td>
              </tr>
            ))}
            {comp && comp.lignes.length === 0 && <tr><td className="td text-slate-500" colSpan={6}>Aucun budget ni transaction pour cette période.</td></tr>}
          </tbody>
          {comp && comp.lignes.length > 0 && (
            <tfoot><tr className="font-semibold"><td className="td">Total des charges</td><td className="td text-right">{argent(comp.total_prevu_depenses, comp.devise)}</td><td className="td text-right">{argent(comp.total_realise_depenses, comp.devise)}</td><td className="td" colSpan={3} /></tr></tfoot>
          )}
        </table>
      </div>
    </div>
  )
}

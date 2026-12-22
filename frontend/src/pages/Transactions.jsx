import { useCallback, useEffect, useState } from 'react'
import api, { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { AucuneEntite, Message, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { argent, peut } from '../format'

const VIDE = { date_operation: new Date().toISOString().slice(0, 10), montant: '', categorie_id: '', description: '' }

export default function Transactions() {
  const { user } = useAuth()
  const { entite, entiteId } = useEntite()
  const [page, setPage] = useState({ items: [], total: 0, page: 1, taille: 15 })
  const [categories, setCategories] = useState([])
  const [filtre, setFiltre] = useState({ debut: '', fin: '' })
  const [form, setForm] = useState(VIDE)
  const [nouvelleCat, setNouvelleCat] = useState({ nom: '', type: 'depense' })
  const [msg, setMsg] = useState({ type: 'info', texte: '' })
  const [erreursImport, setErreursImport] = useState([])
  const ecriture = peut(user, 'comptable')

  const charger = useCallback(async (p = 1) => {
    if (!entiteId) return
    try {
      const params = { page: p, taille: 15, ...(filtre.debut && { debut: filtre.debut }), ...(filtre.fin && { fin: filtre.fin }) }
      const [t, c] = await Promise.all([api.get(`/entites/${entiteId}/transactions`, { params }), api.get(`/entites/${entiteId}/categories`)])
      setPage(t.data); setCategories(c.data)
    } catch (e) { setMsg({ type: 'erreur', texte: messageErreur(e) }) }
  }, [entiteId, filtre])

  useEffect(() => { charger(1) }, [charger])

  const ajouter = async (e) => {
    e.preventDefault()
    try {
      await api.post(`/entites/${entiteId}/transactions`, { ...form, montant: form.montant, categorie_id: Number(form.categorie_id) })
      setForm({ ...VIDE, date_operation: form.date_operation }); setMsg({ type: 'ok', texte: 'Transaction enregistrée.' }); charger(1)
    } catch (err) { setMsg({ type: 'erreur', texte: messageErreur(err) }) }
  }

  const supprimer = async (id) => {
    if (!window.confirm('Supprimer cette transaction ?')) return
    try { await api.delete(`/entites/${entiteId}/transactions/${id}`); charger(page.page) } catch (err) { setMsg({ type: 'erreur', texte: messageErreur(err) }) }
  }

  const ajouterCategorie = async (e) => {
    e.preventDefault()
    try { await api.post(`/entites/${entiteId}/categories`, nouvelleCat); setNouvelleCat({ ...nouvelleCat, nom: '' }); charger(page.page) } catch (err) { setMsg({ type: 'erreur', texte: messageErreur(err) }) }
  }

  const importer = async (e) => {
    const fichier = e.target.files[0]
    e.target.value = ''
    if (!fichier) return
    setErreursImport([]); setMsg({ type: 'info', texte: 'Import en cours…' })
    const data = new FormData()
    data.append('fichier', fichier)
    try {
      const r = await api.post(`/entites/${entiteId}/imports`, data)
      setMsg({ type: 'ok', texte: `${r.data.importees} transactions importées (${r.data.categories_creees} catégories créées).` }); charger(1)
    } catch (err) {
      setMsg({ type: 'erreur', texte: messageErreur(err) })
      setErreursImport(err.response?.data?.detail?.erreurs ?? [])
    }
  }

  if (!entiteId) return <AucuneEntite />
  const pages = Math.max(1, Math.ceil(page.total / page.taille))

  return (
    <div>
      <Titre action={ecriture && (
        <label className="btn cursor-pointer">Importer CSV / Excel<input type="file" accept=".csv,.xlsx,.xlsm" className="hidden" onChange={importer} /></label>
      )}>Transactions <span className="text-slate-400">· {entite?.nom}</span></Titre>
      <Message type={msg.type}>{msg.texte}</Message>
      {erreursImport.length > 0 && (
        <div className="card mb-4 max-h-48 overflow-auto text-sm">
          <b>Lignes à corriger :</b>
          <ul className="mt-1 list-disc pl-5">{erreursImport.map((e, i) => <li key={i}>Ligne {e.ligne} : {e.message}</li>)}</ul>
        </div>
      )}
      <p className="mb-4 text-xs text-slate-500">Colonnes attendues : <code>date_operation, montant, categorie, type (revenu|depense)</code>, optionnelles : <code>description, devise</code>.</p>

      {ecriture && (
        <div className="mb-6 grid gap-4 lg:grid-cols-3">
          <form onSubmit={ajouter} className="card grid grid-cols-2 gap-3 lg:col-span-2">
            <div><label className="label">Date</label><input type="date" required className="input" value={form.date_operation} onChange={(e) => setForm({ ...form, date_operation: e.target.value })} /></div>
            <div><label className="label">Montant ({entite?.devise})</label><input type="number" step="0.01" min="0.01" required className="input" value={form.montant} onChange={(e) => setForm({ ...form, montant: e.target.value })} /></div>
            <div>
              <label className="label">Catégorie</label>
              <select required className="input" value={form.categorie_id} onChange={(e) => setForm({ ...form, categorie_id: e.target.value })}>
                <option value="">Choisir…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.nom} ({c.type})</option>)}
              </select>
            </div>
            <div><label className="label">Description</label><input className="input" maxLength={255} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <button className="btn col-span-2">Ajouter la transaction</button>
          </form>
          <form onSubmit={ajouterCategorie} className="card space-y-3">
            <div className="label">Nouvelle catégorie</div>
            <input required className="input" placeholder="Nom" value={nouvelleCat.nom} onChange={(e) => setNouvelleCat({ ...nouvelleCat, nom: e.target.value })} />
            <select className="input" value={nouvelleCat.type} onChange={(e) => setNouvelleCat({ ...nouvelleCat, type: e.target.value })}>
              <option value="depense">Dépense</option><option value="revenu">Revenu</option>
            </select>
            <button className="btn-light w-full">Créer</button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <div><label className="label">Du</label><input type="date" className="input" value={filtre.debut} onChange={(e) => setFiltre({ ...filtre, debut: e.target.value })} /></div>
          <div><label className="label">Au</label><input type="date" className="input" value={filtre.fin} onChange={(e) => setFiltre({ ...filtre, fin: e.target.value })} /></div>
          <span className="ml-auto text-sm text-slate-500">{page.total} transaction(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Date</th><th className="th">Catégorie</th><th className="th">Description</th><th className="th text-right">Montant</th>{ecriture && <th className="th" />}</tr></thead>
            <tbody>
              {page.items.map((t) => (
                <tr key={t.id}>
                  <td className="td">{t.date_operation}</td>
                  <td className="td">{t.categorie_nom} <span className={`ml-1 rounded px-1.5 text-xs ${t.type === 'revenu' ? 'border border-sage-500/30 bg-emerald-50 text-sage-400' : 'border border-crimson-500/30 bg-crimson-950 text-crimson-400'}`}>{t.type}</span></td>
                  <td className="td text-slate-500">{t.description}</td>
                  <td className={`td text-right font-medium ${t.type === 'revenu' ? 'font-mono text-sage-400' : 'font-mono text-crimson-400'}`}>{t.type === 'revenu' ? '+' : '-'}{argent(t.montant, entite?.devise)}</td>
                  {ecriture && <td className="td text-right"><button className="btn-danger" onClick={() => supprimer(t.id)}>Supprimer</button></td>}
                </tr>
              ))}
              {page.items.length === 0 && <tr><td className="td text-slate-500" colSpan={5}>Aucune transaction.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-end gap-3 text-sm">
          <button className="btn-light" disabled={page.page <= 1} onClick={() => charger(page.page - 1)}>Précédent</button>
          <span>Page {page.page} / {pages}</span>
          <button className="btn-light" disabled={page.page >= pages} onClick={() => charger(page.page + 1)}>Suivant</button>
        </div>
      </div>
    </div>
  )
}

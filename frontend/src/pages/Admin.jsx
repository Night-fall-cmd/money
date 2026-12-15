import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import api, { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { Message, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'

export default function Admin() {
  const { user } = useAuth()
  const { entites, recharger } = useEntite()
  const [users, setUsers] = useState([])
  const [form, setForm] = useState({ nom: '', devise: 'MAD' })
  const [msg, setMsg] = useState({ type: 'info', texte: '' })

  const charger = useCallback(async () => {
    try { setUsers((await api.get('/users')).data) } catch (e) { setMsg({ type: 'erreur', texte: messageErreur(e) }) }
  }, [])
  useEffect(() => { charger() }, [charger])
  if (user.role !== 'admin') return <Navigate to="/" replace />

  const action = async (fn) => {
    try { await fn(); await charger(); await recharger() } catch (e) { setMsg({ type: 'erreur', texte: messageErreur(e) }) }
  }
  const creer = (e) => { e.preventDefault(); action(async () => { await api.post('/entites', form); setForm({ nom: '', devise: form.devise }); setMsg({ type: 'ok', texte: 'Entité créée.' }) }) }
  const supprimer = (id) => window.confirm('Supprimer cette entité et toutes ses données ?') && action(() => api.delete(`/entites/${id}`))
  const changerRole = (u, role) => action(() => api.patch(`/users/${u.id}`, { role }))
  const basculer = (u) => action(() => api.patch(`/users/${u.id}`, { actif: !u.actif }))
  const basculerEntite = (u, id) => {
    const ids = u.entite_ids.includes(id) ? u.entite_ids.filter((x) => x !== id) : [...u.entite_ids, id]
    action(() => api.put(`/users/${u.id}/entites`, { entite_ids: ids }))
  }

  return (
    <div>
      <Titre>Administration</Titre>
      <Message type={msg.type}>{msg.texte}</Message>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="card space-y-4 xl:col-span-1">
          <h2 className="font-semibold">Entités (sociétés)</h2>
          <form onSubmit={creer} className="flex gap-2">
            <input required className="input" placeholder="Nom de la société" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} />
            <input required maxLength={3} className="input w-20 uppercase" value={form.devise} onChange={(e) => setForm({ ...form, devise: e.target.value.toUpperCase() })} />
            <button className="btn">Créer</button>
          </form>
          {entites.map((e) => (
            <div key={e.id} className="flex items-center justify-between border-b border-slate-100 py-1 text-sm last:border-0">
              <span>{e.nom} <span className="text-slate-400">({e.devise})</span></span>
              <button className="btn-danger" onClick={() => supprimer(e.id)}>Supprimer</button>
            </div>
          ))}
        </div>
        <div className="card overflow-x-auto xl:col-span-2">
          <h2 className="mb-2 font-semibold">Utilisateurs</h2>
          <table className="w-full">
            <thead><tr><th className="th">Utilisateur</th><th className="th">Rôle</th><th className="th">Entités accessibles</th><th className="th">Actif</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="td">{u.nom || '-'}<div className="text-xs text-slate-400">{u.email}</div></td>
                  <td className="td">
                    <select className="input" value={u.role} disabled={u.id === user.id} onChange={(e) => changerRole(u, e.target.value)}>
                      <option value="admin">Administrateur</option><option value="comptable">Comptable</option><option value="dirigeant">Dirigeant</option>
                    </select>
                  </td>
                  <td className="td">
                    {u.role === 'admin' ? <span className="text-xs text-slate-400">Toutes</span> : entites.map((e) => (
                      <label key={e.id} className="mr-3 inline-flex items-center gap-1 text-xs"><input type="checkbox" checked={u.entite_ids.includes(e.id)} onChange={() => basculerEntite(u, e.id)} />{e.nom}</label>
                    ))}
                  </td>
                  <td className="td"><input type="checkbox" checked={u.actif} disabled={u.id === user.id} onChange={() => basculer(u)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

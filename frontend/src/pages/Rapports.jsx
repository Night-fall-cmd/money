import { useCallback, useEffect, useState } from 'react'
import api, { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { AucuneEntite, Message, Titre } from '../components/ui'
import { useEntite } from '../EntiteContext'
import { peut } from '../format'

const TYPES = { pl: 'Compte de résultat (P&L)', tresorerie: 'Flux de trésorerie', bilan: 'Bilan simplifié' }

export default function Rapports() {
  const { user } = useAuth()
  const { entite, entiteId, periode } = useEntite()
  const [rapports, setRapports] = useState([])
  const [type, setType] = useState('pl')
  const [msg, setMsg] = useState({ type: 'info', texte: '' })
  const [encours, setEncours] = useState(false)
  const ecriture = peut(user, 'dirigeant')

  const charger = useCallback(async () => {
    if (!entiteId) return
    try { setRapports((await api.get(`/entites/${entiteId}/rapports`)).data) } catch (e) { setMsg({ type: 'erreur', texte: messageErreur(e) }) }
  }, [entiteId])
  useEffect(() => { charger() }, [charger])

  const generer = async () => {
    setEncours(true)
    try {
      await api.post(`/entites/${entiteId}/rapports`, { type, periode })
      setMsg({ type: 'ok', texte: `Rapport « ${TYPES[type]} » généré pour ${periode}.` }); charger()
    } catch (e) { setMsg({ type: 'erreur', texte: messageErreur(e) }) } finally { setEncours(false) }
  }

  const telecharger = async (r) => {
    try {
      const { data } = await api.get(`/rapports/${r.id}/telecharger`, { responseType: 'blob' })
      const url = URL.createObjectURL(data)
      const a = document.createElement('a')
      a.href = url; a.download = `${r.type}_${r.periode}.pdf`; a.click()
      URL.revokeObjectURL(url)
    } catch (e) { setMsg({ type: 'erreur', texte: 'Téléchargement impossible : le fichier est peut-être indisponible.' }) }
  }

  if (!entiteId) return <AucuneEntite />
  return (
    <div>
      <Titre>Rapports <span className="text-slate-400">· {entite?.nom}</span></Titre>
      <Message type={msg.type}>{msg.texte}</Message>
      {ecriture && (
        <div className="card mb-6 flex flex-wrap items-end gap-3">
          <div className="min-w-60"><label className="label">Type de rapport</label>
            <select className="input" value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </div>
          <button className="btn" disabled={encours} onClick={generer}>{encours ? 'Génération…' : `Générer pour ${periode}`}</button>
          <p className="basis-full text-xs text-slate-500">Un rapport P&L est aussi généré automatiquement chaque mois pour la période précédente.</p>
        </div>
      )}
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead><tr><th className="th">Rapport</th><th className="th">Période</th><th className="th">Généré le</th><th className="th">Origine</th><th className="th" /></tr></thead>
          <tbody>
            {rapports.map((r) => (
              <tr key={r.id}>
                <td className="td">{TYPES[r.type]}</td><td className="td">{r.periode}</td>
                <td className="td">{new Date(r.genere_le).toLocaleString('fr-FR')}</td>
                <td className="td">{r.auto ? 'Automatique' : 'Manuel'}</td>
                <td className="td text-right"><button className="btn-light" onClick={() => telecharger(r)}>Télécharger PDF</button></td>
              </tr>
            ))}
            {rapports.length === 0 && <tr><td className="td text-slate-500" colSpan={5}>Aucun rapport généré.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}

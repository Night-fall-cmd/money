import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { Marque, Message } from '../components/ui'

const ATOUTS = ['Import CSV et Excel, validé ligne par ligne', 'KPIs, budgets et alertes à seuils', 'Rapports PDF mensuels et automatiques', 'Consolidation multi-sociétés et multi-devises']
const LIGNES = 'repeating-linear-gradient(to bottom, transparent 0 39px, rgba(245,242,234,0.07) 39px 40px)'

export default function Login() {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ email: '', password: '', nom: '' })
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)

  if (user) return <Navigate to="/" replace />
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const soumettre = async (e) => {
    e.preventDefault()
    setErreur('')
    setEnvoi(true)
    try {
      if (mode === 'login') await login(f.email, f.password)
      else await register(f.email, f.password, f.nom)
      navigate('/')
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <aside className="hidden flex-col justify-between bg-brand-950 p-12 text-slate-50 lg:flex" style={{ backgroundImage: LIGNES }}>
        <Marque clair />
        <div>
          <p className="max-w-lg font-serif text-[3.25rem] font-medium leading-[1.04] tracking-tight">
            Tableau de bord financier <em className="font-normal italic text-brand-200">intelligent</em>
          </p>
          <ul className="mt-10 max-w-md divide-y divide-slate-50/15 border-y border-slate-50/15 text-sm text-slate-200">
            {ATOUTS.map((a) => <li key={a} className="py-3">{a}</li>)}
          </ul>
        </div>
      </aside>
      <main className="flex items-center justify-center px-6 py-12 sm:px-12">
        <form onSubmit={soumettre} className="w-full max-w-sm space-y-6">
          <div className="lg:hidden"><Marque /></div>
          <h1 className="font-serif text-4xl font-medium tracking-tight text-slate-900">{mode === 'login' ? 'Connexion' : 'Créer un compte'}</h1>
          <Message type="erreur">{erreur}</Message>
          {mode === 'register' && (
            <div><label htmlFor="nom" className="label">Nom</label><input id="nom" autoComplete="name" className="input" value={f.nom} onChange={maj('nom')} /></div>
          )}
          <div><label htmlFor="email" className="label">Email</label><input id="email" type="email" required autoComplete="email" className="input" value={f.email} onChange={maj('email')} /></div>
          <div><label htmlFor="password" className="label">Mot de passe</label><input id="password" type="password" required minLength={8} maxLength={64} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="input" value={f.password} onChange={maj('password')} /></div>
          <button className="btn w-full" disabled={envoi}>{mode === 'login' ? 'Se connecter' : 'Créer le compte'}</button>
          <button type="button" className="min-h-11 w-full text-center text-sm font-medium text-brand-700 underline underline-offset-4 hover:text-brand-900" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErreur('') }}>
            {mode === 'login' ? 'Pas encore de compte ? S’inscrire' : 'J’ai déjà un compte'}
          </button>
        </form>
      </main>
    </div>
  )
}

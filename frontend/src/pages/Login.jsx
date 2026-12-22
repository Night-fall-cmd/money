import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { Marque, Message } from '../components/ui'

export default function Login() {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ email: '', password: '', nom: '' })
  const [visible, setVisible] = useState(false)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)

  if (user) return <Navigate to="/" replace />
  const connexion = mode === 'login'
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const soumettre = async (e) => {
    e.preventDefault()
    setErreur('')
    setEnvoi(true)
    try {
      if (connexion) await login(f.email, f.password)
      else await register(f.email, f.password, f.nom)
      navigate('/')
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-canvas text-slate-100 lg:grid-cols-2">
      <main className="flex flex-col border-r border-stroke bg-sidebar px-6 py-8 sm:px-12">
        <Marque />
        <form onSubmit={soumettre} className="mx-auto my-auto w-full max-w-sm space-y-4 py-10">
          <div>
            <h1 className="font-sans text-xl font-semibold tracking-tight text-slate-50">
              {connexion ? 'Accès Trésorerie & Consolidation' : 'Créer un accès utilisateur'}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {connexion
                ? 'Authentifiez-vous avec vos identifiants institutionnels.'
                : 'Un administrateur rattachera votre profil aux entités du groupe.'}
            </p>
          </div>
          <Message type="erreur">{erreur}</Message>
          {!connexion && (
            <div>
              <label htmlFor="nom" className="label">Nom complet</label>
              <input id="nom" name="name" autoComplete="name" className="input" value={f.nom} onChange={maj('nom')} />
            </div>
          )}
          <div>
            <label htmlFor="email" className="label">Email professionnel</label>
            <input id="email" name="email" type="email" required autoComplete="email" spellCheck={false} className="input" value={f.email} onChange={maj('email')} />
          </div>
          <div>
            <label htmlFor="password" className="label">Mot de passe</label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={visible ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={64}
                autoComplete={connexion ? 'current-password' : 'new-password'}
                className="input pr-20"
                value={f.password}
                onChange={maj('password')}
              />
              <button
                type="button"
                onClick={() => setVisible(!visible)}
                className="absolute inset-y-0 right-0 px-3 text-xs font-medium text-steel-400 hover:text-slate-200"
              >
                {visible ? 'Masquer' : 'Afficher'}
              </button>
            </div>
            {!connexion && <p className="mt-1 text-[11px] text-slate-500">8 caractères minimum.</p>}
          </div>
          <button className="btn w-full" disabled={envoi}>
            {envoi ? 'Authentification…' : connexion ? 'Ouvrir la session' : 'Créer le compte'}
          </button>
          <p className="pt-2 text-center text-xs text-slate-400">
            {connexion ? 'Nouvel utilisateur ?' : 'Déjà enregistré ?'}
            <button
              type="button"
              className="ml-1.5 font-medium text-steel-400 hover:underline"
              onClick={() => {
                setMode(connexion ? 'register' : 'login')
                setErreur('')
              }}
            >
              {connexion ? 'Demander un compte' : 'Se connecter'}
            </button>
          </p>
        </form>
      </main>

      <aside className="hidden flex-col justify-between bg-canvas p-14 lg:flex">
        <div className="flex items-center justify-between border-b border-stroke pb-4 text-xs text-slate-400">
          <span className="font-mono">FIN-DASH // TREASURY OS</span>
          <span className="inline-flex items-center gap-1.5 text-sage-400">
            <span className="h-1.5 w-1.5 rounded-full bg-sage-400" />
            Environnement sécurisé
          </span>
        </div>

        <div className="my-auto max-w-md space-y-6">
          <p className="font-sans text-2xl font-semibold leading-snug tracking-tight text-slate-50">
            Pilotage financier multi-entités, suivi budgétaire et consolidation de trésorerie.
          </p>
          <div className="grid grid-cols-2 gap-3 border-t border-stroke pt-6">
            <div className="rounded-md border border-stroke bg-sheet p-3.5">
              <div className="text-[11px] text-slate-400">Consolidation</div>
              <div className="mt-1 font-mono text-sm font-semibold text-slate-100">Multi-devises</div>
            </div>
            <div className="rounded-md border border-stroke bg-sheet p-3.5">
              <div className="text-[11px] text-slate-400">Reporting</div>
              <div className="mt-1 font-mono text-sm font-semibold text-sage-400">P&L · Cash-Flow</div>
            </div>
          </div>
        </div>

        <div className="text-[11px] text-slate-500">
          FinDash Institutional · Architecture analytique et contrôle de gestion
        </div>
      </aside>
    </div>
  )
}

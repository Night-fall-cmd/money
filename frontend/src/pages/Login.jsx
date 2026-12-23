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
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.08fr_0.92fr]">
      {/* Colonne éditoriale : contexte produit & aperçu visuel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-slate-50 p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-25"
          style={{ background: 'radial-gradient(circle, #0F5C63 0%, transparent 70%)' }}
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-20 h-96 w-96 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #1B7350 0%, transparent 70%)' }}
        />

        <div className="relative z-10">
          <Marque taille="text-xl" sombre />
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/90">
            Consolidation &amp; pilotage multi-devises
          </span>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white">
            Vos budgets, flux et alertes réunis dans un seul poste de pilotage.
          </h1>
          <p className="text-sm leading-relaxed text-white/75">
            Suivez l’exécution budgétaire par société, consultez le grand livre et générez vos rapports consolidés en quelques clics.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Multi-entités</p>
              <p className="mt-1 text-lg font-semibold text-white">Consolidé</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Budgets</p>
              <p className="mt-1 text-lg font-semibold text-emerald-300">Suivi écarts</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
              <p className="text-[11px] uppercase tracking-wider text-white/60">Rapports</p>
              <p className="mt-1 text-lg font-semibold text-white">Export prêt</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-white/60">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3l7 4v5c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V7l7-4z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          <span>Accès sécurisé par rôle • Session protégée</span>
        </div>
      </aside>

      {/* Colonne formulaire */}
      <main className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Marque taille="text-lg" />
          </div>

          <div className="rounded-2xl border border-stroke bg-slate-950 p-7 shadow-card sm:p-8">
            <div className="mb-6 space-y-1.5">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
                {connexion ? 'Connexion' : 'Créer un compte'}
              </h2>
              <p className="text-sm text-slate-400">
                {connexion
                  ? 'Saisissez vos identifiants pour accéder à votre espace FinDash.'
                  : 'Un administrateur vous attribuera ensuite l’accès aux sociétés.'}
              </p>
            </div>

            <div className="mb-5 grid grid-cols-2 rounded-lg border border-stroke bg-sheet p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => { setMode('login'); setErreur('') }}
                className={`rounded-md py-2 transition-colors ${connexion ? 'bg-slate-950 text-slate-50 shadow-sm' : 'text-slate-400 hover:text-slate-100'}`}
              >
                Se connecter
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setErreur('') }}
                className={`rounded-md py-2 transition-colors ${!connexion ? 'bg-slate-950 text-slate-50 shadow-sm' : 'text-slate-400 hover:text-slate-100'}`}
              >
                Créer un compte
              </button>
            </div>

            <form onSubmit={soumettre} className="space-y-4">
              <Message type="erreur">{erreur}</Message>

              {!connexion && (
                <label className="block">
                  <span className="label">Nom complet</span>
                  <input
                    autoComplete="name"
                    placeholder="Prénom Nom"
                    className="input"
                    value={f.nom}
                    onChange={maj('nom')}
                  />
                </label>
              )}

              <label className="block">
                <span className="label">Adresse e-mail</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  spellCheck={false}
                  placeholder="nom@entreprise.com"
                  className="input"
                  value={f.email}
                  onChange={maj('email')}
                />
              </label>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="label">Mot de passe</label>
                  <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    className="mb-1.5 text-xs font-medium text-steel-500 hover:underline"
                  >
                    {visible ? 'Masquer' : 'Afficher'}
                  </button>
                </div>
                <input
                  id="password"
                  type={visible ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={64}
                  placeholder="••••••••"
                  autoComplete={connexion ? 'current-password' : 'new-password'}
                  className="input"
                  value={f.password}
                  onChange={maj('password')}
                />
                {!connexion && <p className="mt-1.5 text-xs text-slate-400">8 caractères minimum.</p>}
              </div>

              <button className="btn mt-2 w-full" disabled={envoi}>
                {envoi ? 'Patientez…' : connexion ? 'Accéder au tableau de bord' : 'Créer mon compte'}
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-xs text-slate-400">
            FinDash • Pilotage financier &amp; consolidation
          </p>
        </div>
      </main>
    </div>
  )
}

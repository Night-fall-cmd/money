import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { messageErreur } from '../api'
import { useAuth } from '../AuthContext'
import { Message } from '../components/ui'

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
    <div className="flex min-h-screen items-center justify-center bg-brand-900 p-4">
      <form onSubmit={soumettre} className="card w-full max-w-sm space-y-4">
        <div className="text-center text-3xl font-bold text-brand-900">Fin<span className="text-brand-600">Dash</span></div>
        <p className="text-center text-sm text-slate-500">Tableau de bord financier intelligent</p>
        <Message type="erreur">{erreur}</Message>
        {mode === 'register' && (
          <div><label className="label">Nom</label><input className="input" value={f.nom} onChange={maj('nom')} /></div>
        )}
        <div><label className="label">Email</label><input type="email" required className="input" value={f.email} onChange={maj('email')} /></div>
        <div><label className="label">Mot de passe</label><input type="password" required minLength={8} maxLength={64} className="input" value={f.password} onChange={maj('password')} /></div>
        <button className="btn w-full" disabled={envoi}>{mode === 'login' ? 'Se connecter' : 'Créer le compte'}</button>
        <button type="button" className="w-full text-center text-sm text-brand-600 underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErreur('') }}>
          {mode === 'login' ? 'Pas encore de compte ? S’inscrire' : 'J’ai déjà un compte'}
        </button>
      </form>
    </div>
  )
}

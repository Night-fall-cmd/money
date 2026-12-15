import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './AuthContext'
import Layout from './components/Layout'
import Admin from './pages/Admin'
import Alertes from './pages/Alertes'
import Budgets from './pages/Budgets'
import Consolidation from './pages/Consolidation'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Rapports from './pages/Rapports'
import Transactions from './pages/Transactions'

function Protege({ children }) {
  const { user, chargement } = useAuth()
  if (chargement) return <p className="p-8 text-slate-500">Chargement…</p>
  return user ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protege><Layout /></Protege>}>
        <Route index element={<Dashboard />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="budgets" element={<Budgets />} />
        <Route path="alertes" element={<Alertes />} />
        <Route path="rapports" element={<Rapports />} />
        <Route path="consolidation" element={<Consolidation />} />
        <Route path="admin" element={<Admin />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

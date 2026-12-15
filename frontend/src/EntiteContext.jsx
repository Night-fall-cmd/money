import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import api from './api'
import { useAuth } from './AuthContext'
import { moisPrecedent } from './format'

const Ctx = createContext(null)
export const useEntite = () => useContext(Ctx)

/** Entité et période sélectionnées, partagées par toutes les pages. */
export function EntiteProvider({ children }) {
  const { user } = useAuth()
  const [entites, setEntites] = useState([])
  const [entiteId, setEntiteId] = useState(Number(localStorage.getItem('entiteId')) || null)
  const [periode, setPeriode] = useState(moisPrecedent())

  const recharger = useCallback(async () => {
    if (!user) return
    const { data } = await api.get('/entites')
    setEntites(data)
    setEntiteId((id) => (data.some((e) => e.id === id) ? id : data[0]?.id ?? null))
  }, [user])

  useEffect(() => { recharger() }, [recharger])
  useEffect(() => { if (entiteId) localStorage.setItem('entiteId', entiteId) }, [entiteId])

  const entite = entites.find((e) => e.id === entiteId) || null
  return <Ctx.Provider value={{ entites, entite, entiteId, setEntiteId, periode, setPeriode, recharger }}>{children}</Ctx.Provider>
}

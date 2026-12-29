import { createContext, useContext, useState, useEffect } from 'react'
import { API_BASE } from '../utils'
import { apiFetch } from '../utils/auth'

const AppContext = createContext(null)
export const useApp = () => useContext(AppContext)

export function AppProvider({ authed, children }) {
  const [showNewBrandModal, setShowNewBrandModal] = useState(false)

  // Кто я и что мне показывать. Роль не угадывается по скоупам — её отдаёт
  // бэкенд: /auth/me единственный источник правды для меню и кнопок.
  const [me, setMe] = useState(null)

  // Только под авторизацией: на экране логина запрос ушёл бы в 401 и дёрнул
  // бы разлогин. И перезапрашиваем после входа — провайдер смонтирован ещё
  // до него, иначе роль осталась бы пустой до перезагрузки страницы.
  useEffect(() => {
    if (!authed) { setMe(null); return }
    let alive = true
    ;(async () => {
      try {
        const res = await apiFetch(`${API_BASE}/auth/me`)
        if (res.ok && alive) setMe(await res.json())
      } catch (e) { console.error(e) }
    })()
    return () => { alive = false }
  }, [authed])

  const openNewBrandModal    = () => setShowNewBrandModal(true)
  const closeNewBrandModal   = () => setShowNewBrandModal(false)

  return (
    <AppContext.Provider value={{
      showNewBrandModal, openNewBrandModal, closeNewBrandModal,
      me,
      isSuperadmin: !!me?.is_superadmin,
    }}>
      {children}
    </AppContext.Provider>
  )
}

// Профили Vision, уже привязанные к соседним ящикам того же бренда.
//
// Инстаграм и фейсбук одной персоны можно держать в одном браузерном профиле
// двумя вкладками. Ручка отдаёт, к кому можно подсадить ящик, и кто уже сидит
// на его собственном профиле — второе нужно, чтобы предупредить: «запустить»
// и «остановить» действуют на весь профиль, а не на один ящик.
import { useState, useEffect, useCallback } from 'react'
import { API_BASE } from './index'
import { apiFetch } from './auth'

export const BRAND_PROFILES_URL = `${API_BASE}/account/brand_profiles`

export function useBrandProfiles(accountId, enabled = true) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    if (!enabled || accountId == null || accountId === '') { setData(null); return }
    setLoading(true)
    try {
      const res = await apiFetch(`${BRAND_PROFILES_URL}?account_id=${parseInt(accountId)}`)
      // 403 — не суперадмин, 404 — ящика нет. В обоих случаях просто не
      // показываем секцию общих профилей, отдельная ошибка тут не нужна.
      setData(res.ok ? await res.json() : null)
    } catch (e) {
      console.error('[brand_profiles]', e)
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [accountId, enabled])

  useEffect(() => { load() }, [load])

  return { data, loading, reload: load }
}

// Соседи, сидящие на том же профиле, что и этот ящик. Ответ исключает сам
// ящик, поэтому непустой список = профиль делят.
export const sharedProfileAccounts = (data) => {
  const current = (data?.profiles ?? []).find(p => p.is_current)
  return current?.accounts ?? []
}

export const accountLabel = (acc) =>
  acc?.view_name || acc?.username || `#${acc?.id}`

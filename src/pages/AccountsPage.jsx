import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { usePagination } from '../hooks/usePagination'
import { SearchBox, Pagination, EmptyState, PlatformBadge } from '../components/ui'
import { IconUser, IconPlus, IconArrowRight, IconSpinner } from '../components/Icons'
import { fmt, API_BASE, apiErrorText } from '../utils'
import { apiFetch } from '../utils/auth'
import { accountState, ACCOUNT_STATE_LABELS } from '../utils/platform'

function StateBadge({ account, brandActive }) {
  const s = ACCOUNT_STATE_LABELS[accountState({ ...account, brand_is_active: brandActive })]
  return <span className={s.cls}>{s.label}</span>
}

function ErrorBadge({ hasError }) {
  return hasError
    ? <span className="badge badge-red">! error</span>
    : <span className="badge badge-green">✓ ok</span>
}

function BrandGroup({ brand, onOpenBrand, onOpenAccount, onToggle, toggling }) {
  const active = brand.is_active !== false
  return (
    <div style={{
      background: 'var(--surface)', border: '1px solid var(--border)',
      borderRadius: 10, overflow: 'hidden', marginBottom: 12,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '10px 16px', background: 'var(--surface2)',
        borderBottom: '1px solid var(--border)', flexWrap: 'wrap',
      }}>
        {/* Тумблер бренда: гасит все его ящики, не трогая их собственные флаги. */}
        <div
          onClick={(e) => { e.stopPropagation(); onToggle(brand) }}
          title={active ? 'Выключить бренд' : 'Включить бренд'}
          style={{
            width: 34, height: 19, borderRadius: 10, flexShrink: 0,
            cursor: toggling ? 'wait' : 'pointer',
            background: active ? 'rgba(106,255,212,0.25)' : 'var(--surface2)',
            border: `1px solid ${active ? 'rgba(106,255,212,0.4)' : 'var(--border)'}`,
            position: 'relative', transition: 'all 0.2s', opacity: toggling ? 0.6 : 1,
          }}
        >
          <div style={{
            width: 13, height: 13, borderRadius: '50%',
            background: active ? 'var(--accent3)' : 'var(--text-muted)',
            position: 'absolute', top: 2, left: active ? 18 : 2, transition: 'all 0.2s',
          }} />
        </div>

        <span
          onClick={() => onOpenBrand(brand.id)}
          style={{
            fontSize: 12, fontWeight: 700, color: 'var(--text)',
            fontFamily: "'Syne', sans-serif", cursor: 'pointer',
          }}
        >
          {fmt(brand.name)}
        </span>
        <span style={{ fontSize: 9, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace" }}>
          #{brand.id}
        </span>
        {!active && <span className="badge badge-red">бренд выключен</span>}

        <span style={{ flex: 1 }} />
        {brand.has_unread && <span className="badge badge-red">unread</span>}
        <span className="count-badge"><strong>{brand.account_count ?? brand.accounts?.length ?? 0}</strong> ящиков</span>
        <span className="count-badge"><strong>{brand.thread_count ?? 0}</strong> threads</span>
        <button className="btn btn-ghost" onClick={() => onOpenBrand(brand.id)}>
          Карточка <IconArrowRight />
        </button>
      </div>

      {(brand.accounts ?? []).length === 0 ? (
        <div style={{ padding: 16, textAlign: 'center', fontSize: 11, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace" }}>
          Ящиков пока нет
        </div>
      ) : (
        <table>
          <thead>
            <tr>
              <th style={{ width: 50 }}></th>
              <th>ID</th>
              <th>Username</th>
              <th>State</th>
              <th>Error</th>
              <th>Threads</th>
              <th>Unread</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {brand.accounts.map((acc) => (
              <tr key={acc.id} onClick={() => onOpenAccount(acc.id)}>
                <td><PlatformBadge platform={acc.platform} /></td>
                <td><span className="cell-id">#{fmt(acc.id)}</span></td>
                <td>
                  <span className="cell-text">{fmt(acc.username)}</span>
                  {acc.view_name && <span className="cell-sub" style={{ display: 'block' }}>{acc.view_name}</span>}
                </td>
                <td><StateBadge account={acc} brandActive={active} /></td>
                <td><ErrorBadge hasError={acc.has_error} /></td>
                <td>{acc.thread_count ?? 0}</td>
                <td>
                  {acc.has_unread
                    ? <span className="badge badge-red">unread</span>
                    : <span className="badge badge-green">✓ clear</span>}
                </td>
                <td className="arrow-cell"><IconArrowRight /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export function AccountsPage() {
  const { openNewBrandModal, isSuperadmin } = useApp()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [brands, setBrands] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [togglingId, setTogglingId] = useState(null)

  // silent — перечитать список, не гася экран: после тумблера на месте
  // страницы не должен появляться спиннер загрузки, иначе каждое нажатие
  // выглядит как перезагрузка всей страницы.
  const fetchBrands = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const res = await apiFetch(`${API_BASE}/brand/list`)
      if (res.ok) {
        const data = await res.json()
        setBrands(Array.isArray(data) ? data : [])
      } else {
        const err = await res.json().catch(() => ({}))
        setError(apiErrorText(err.detail, res.status))
      }
    } catch (e) { setError('Network error: ' + e.message) }
    finally { if (!silent) setLoading(false) }
  }, [])

  useEffect(() => { fetchBrands() }, [fetchBrands])

  useEffect(() => {
    const handler = () => fetchBrands()
    window.addEventListener('app:account-created', handler)
    window.addEventListener('app:brand-created', handler)
    return () => {
      window.removeEventListener('app:account-created', handler)
      window.removeEventListener('app:brand-created', handler)
    }
  }, [fetchBrands])

  const handleToggleBrand = async (brand) => {
    if (togglingId) return
    const next = brand.is_active === false
    setTogglingId(brand.id); setError('')
    // Рубильник бренда гасит и его ящики, а значок состояния рисуется по
    // effective_active. Формула та же, что на бэкенде (is_active ящика И
    // is_active бренда), и собственные флаги ящиков ручка намеренно не
    // трогает — значит пересчитать можно прямо здесь, без ожидания ответа.
    const applyLocal = (brandActive) => setBrands(prev => prev.map(b =>
      b.id !== brand.id ? b : {
        ...b,
        is_active: brandActive,
        accounts: (b.accounts ?? []).map(a => ({
          ...a, effective_active: Boolean(a.is_active && brandActive),
        })),
      }
    ))
    applyLocal(next)
    try {
      const res = await apiFetch(`${API_BASE}/brand/update_active_status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand_id: parseInt(brand.id), is_active: next }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setError(apiErrorText(err.detail, res.status))
        applyLocal(!next)
        return
      }
      // Сверяемся с сервером в фоне: экран уже показывает новое состояние,
      // так что ответ только подтверждает его — и заодно подтягивает то, что
      // могло измениться у брендов за это время.
      fetchBrands({ silent: true })
    } catch (e) {
      setError('Network error: ' + e.message)
      applyLocal(!next)
    } finally { setTogglingId(null) }
  }

  // Бренд остаётся в выдаче, если совпало его имя или ник любого его ящика.
  const filtered = brands.filter((b) => {
    if (!search) return true
    const q = search.toLowerCase()
    if (String(b.name ?? '').toLowerCase().includes(q)) return true
    return (b.accounts ?? []).some(a =>
      [a.username, a.view_name, a.platform, String(a.id)].some(v =>
        String(v ?? '').toLowerCase().includes(q)
      )
    )
  })

  const accountCount = filtered.reduce((n, b) => n + (b.accounts?.length ?? 0), 0)
  const { page, setPage, totalPages, slice, total } = usePagination(filtered, 10)

  if (loading) {
    return (
      <div className="page">
        <div style={{ display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',height:'100%',gap:16,color:'var(--text-muted)',fontSize:12 }}>
          <IconSpinner size={28} /> Loading brands…
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title-row">
          <div>
            <div className="page-title">Accounts <span className="entity-tag">brands</span></div>
            <div className="page-subtitle">Бренды и их ящики</div>
          </div>
          {/* Бренды заводит только суперадмин; ящик — с карточки бренда. */}
          {isSuperadmin && (
            <button className="btn btn-primary" onClick={openNewBrandModal}>
              <IconPlus /> Новый бренд
            </button>
          )}
        </div>
      </div>

      <div className="toolbar">
        <SearchBox placeholder="Search brands and accounts…" value={search} onChange={setSearch} />
        <div className="toolbar-spacer" />
        <div className="count-badge"><strong>{total}</strong> brands</div>
        <div className="count-badge"><strong>{accountCount}</strong> accounts</div>
      </div>

      {error && (
        <div className="form-error" style={{ padding: '0 16px 8px', fontSize: 12 }}>{error}</div>
      )}

      <div className="table-wrap">
        {slice.length === 0 ? (
          <EmptyState
            icon={<IconUser />}
            title={search ? 'Ничего не найдено' : 'Брендов не выдано'}
            desc={search ? 'Попробуйте другой запрос.' : 'Доступных брендов нет — это не ошибка.'}
          />
        ) : (
          slice.map((brand) => (
            <BrandGroup
              key={brand.id}
              brand={brand}
              toggling={togglingId === brand.id}
              onToggle={handleToggleBrand}
              onOpenBrand={(id) => navigate(`/brands/brand_${id}`)}
              onOpenAccount={(id) => navigate(`/accounts/account_${id}`)}
            />
          ))
        )}
      </div>
      <Pagination page={page} totalPages={totalPages} setPage={setPage} total={total} pageSize={10} />
    </div>
  )
}

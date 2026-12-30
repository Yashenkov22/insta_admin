import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { EmptyState, CoffeeBadge, LinkBadge, CoffeeFilter, PlatformFilter } from '../components/ui'
import { IconThread, IconArrowRight, IconSpinner } from '../components/Icons'
import { fmt, fmtDate, API_BASE, normalizeThread, apiErrorText } from '../utils'
import { apiFetch } from '../utils/auth'
import { useWsEvent } from '../hooks/useWebSocket'
import { matchesCoffeeFilter } from '../utils/coffee'
import { platformCardStyle, platformGradient, matchesPlatformFilter } from '../utils/platform'

const COLUMNS = [
  { key: 'green',  label: 'Green',  color: '#6affd4', bg: 'rgba(106,255,212,0.06)', border: 'rgba(106,255,212,0.2)', dot: 'var(--accent3)' },
  { key: 'yellow', label: 'Yellow', color: '#ffc445', bg: 'rgba(255,196,69,0.06)',   border: 'rgba(255,196,69,0.2)',   dot: '#ffc445' },
  { key: 'red',    label: 'Red',    color: '#ff6a8e', bg: 'rgba(255,106,142,0.06)',  border: 'rgba(255,106,142,0.2)',  dot: 'var(--accent2)' },
  { key: 'dark_red', label: 'Dark red', color: '#cc3366', bg: 'rgba(204,51,102,0.08)', border: 'rgba(204,51,102,0.28)', dot: '#cc3366' },
  { key: 'grey',   label: 'Grey',   color: '#6b6b88', bg: 'rgba(107,107,136,0.06)',  border: 'rgba(107,107,136,0.2)',  dot: 'var(--text-muted)' },
]

// Layout of the board: each group is a vertical stack of columns.
// dark_red sits right under red, as its continuation.
const COLUMN_GROUPS = [['green'], ['yellow'], ['red', 'dark_red'], ['grey']]
const COLUMN_BY_KEY = Object.fromEntries(COLUMNS.map(c => [c.key, c]))

function ThreadCard({ thread, onNavigate, onDragStart, onTogglePin, onBlock }) {
  const cardBg = thread.process_block ? 'rgba(91,154,255,0.08)' : 'var(--surface)'
  const cardBorder = thread.process_block ? 'rgba(91,154,255,0.25)' : 'var(--border)'
  // Площадка — рамка карточки, color_level — колонка доски: за рамку не спорят.
  const gradient = platformGradient(thread.platform_type)

  return (
    <div
      draggable
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(thread.id)); e.dataTransfer.effectAllowed = 'move'; onDragStart(thread.id) }}
      onClick={() => onNavigate(thread.id)}
      style={{
        ...platformCardStyle(thread.platform_type, cardBg, cardBorder),
        borderRadius: 8, padding: '10px 12px', cursor: 'grab',
        transition: 'border-color 0.15s, box-shadow 0.15s, background 0.3s', userSelect: 'none',
        minWidth: 0, overflow: 'hidden',
        // overflow:hidden makes the automatic min-height 0, so without this the
        // cards get squashed instead of the column scrolling.
        flexShrink: 0,
      }}
      onMouseEnter={(e) => {
        // У карточки с окантовкой рамка прозрачная: подсветив её, потеряли бы
        // градиент — для них hover только тенью.
        if (!gradient) e.currentTarget.style.borderColor = 'var(--accent)'
        e.currentTarget.style.boxShadow = '0 2px 12px rgba(124,106,255,0.15)'
        e.currentTarget.dataset.hover = '1'
      }}
      onMouseLeave={(e) => {
        if (!gradient) e.currentTarget.style.borderColor = cardBorder
        e.currentTarget.style.boxShadow = 'none'
        e.currentTarget.dataset.hover = ''
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6, marginBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
          <span
            onClick={(e) => { e.stopPropagation(); onTogglePin(thread.id) }}
            title={thread.is_pinned ? 'Открепить' : 'Закрепить'}
            className="pin-btn"
            style={{ fontSize: 15, lineHeight: 1, cursor: 'pointer', opacity: thread.is_pinned ? 1 : 0.3, transition: 'opacity 0.15s', padding: 2 }}
          >📌</span>
          <span style={{
            fontSize: 12, fontWeight: 600, color: 'var(--text)', fontFamily: "'Syne', sans-serif",
            minWidth: 0, overflowWrap: 'anywhere',
          }}>{thread.user_name}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <CoffeeBadge thread={thread} />
          <LinkBadge thread={thread} />
          <span style={{ fontSize: 9, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace" }}>#{thread.id}</span>
        </div>
      </div>
      <div style={{
        fontSize: 10, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace",
        marginBottom: 6, overflowWrap: 'anywhere',
      }}>{thread.account_name}</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace", whiteSpace: 'nowrap' }}>{fmtDate(thread.last_activity)}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {thread.is_blocked && (
            <span style={{ fontSize: 8, padding: '1px 6px', borderRadius: 4, background: 'rgba(255,106,142,0.12)', border: '1px solid rgba(255,106,142,0.3)', color: 'var(--accent2)', fontWeight: 700, fontFamily: "'Syne', sans-serif", letterSpacing: '0.5px', textTransform: 'uppercase' }}>blocked</span>
          )}
          {!thread.is_blocked && thread.process_block && (
            <span style={{ fontSize: 8, padding: '1px 6px', borderRadius: 4, background: 'rgba(91,154,255,0.12)', border: '1px solid rgba(91,154,255,0.3)', color: '#5b9aff', fontWeight: 700, fontFamily: "'Syne', sans-serif", letterSpacing: '0.5px', textTransform: 'uppercase', animation: 'pulse 1.5s infinite' }}>blocking…</span>
          )}
          {!thread.is_blocked && !thread.process_block && thread.is_approved === false && (
            <span
              onClick={(e) => { e.stopPropagation(); onBlock(thread) }}
              title="Block"
              style={{ fontSize: 8, padding: '1px 6px', borderRadius: 4, background: 'rgba(255,196,69,0.12)', border: '1px solid rgba(255,196,69,0.3)', color: '#ffc445', fontWeight: 700, fontFamily: "'Syne', sans-serif", letterSpacing: '0.5px', textTransform: 'uppercase', cursor: 'pointer', transition: 'background 0.15s, border-color 0.15s, color 0.15s', display: 'inline-block', minWidth: 32, textAlign: 'center' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,106,142,0.15)'; e.currentTarget.style.borderColor = 'rgba(255,106,142,0.4)'; e.currentTarget.style.color = 'var(--accent2)'; e.currentTarget.textContent = 'block' }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,196,69,0.12)'; e.currentTarget.style.borderColor = 'rgba(255,196,69,0.3)'; e.currentTarget.style.color = '#ffc445'; e.currentTarget.textContent = 'new' }}
            >new</span>
          )}
          {thread.has_unread && (
            <span style={{ fontSize: 8, padding: '1px 6px', borderRadius: 4, background: 'rgba(255,106,142,0.12)', border: '1px solid rgba(255,106,142,0.3)', color: 'var(--accent2)', fontWeight: 700, fontFamily: "'Syne', sans-serif", letterSpacing: '0.5px', textTransform: 'uppercase' }}>unread</span>
          )}
          <div style={{ width: 14, height: 14, color: 'var(--text-dim)', flexShrink: 0 }}><IconArrowRight /></div>
        </div>
      </div>
    </div>
  )
}

function KanbanColumn({ col, threads, onNavigate, onDragStart, onDrop, isDragOver, onDragOver, onDragLeave, onTogglePin, onBlock }) {
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; onDragOver() }}
      onDragLeave={onDragLeave}
      onDrop={(e) => { e.preventDefault(); onDrop(e.dataTransfer.getData('text/plain')) }}
      style={{
        flex: 1, minWidth: 200, minHeight: 0, display: 'flex', flexDirection: 'column',
        background: isDragOver ? col.bg : 'transparent', borderRadius: 10,
        border: `1px solid ${isDragOver ? col.border : 'var(--border)'}`,
        transition: 'background 0.2s, border-color 0.2s', overflow: 'hidden',
      }}
    >
      <div style={{ padding: '10px 14px', background: col.bg, borderBottom: `1px solid ${col.border}`, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: col.dot, flexShrink: 0 }} />
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', color: col.color, fontFamily: "'Syne', sans-serif", flex: 1 }}>{col.label}</span>
        <span style={{ fontSize: 9, padding: '1px 7px', borderRadius: 8, background: col.bg, border: `1px solid ${col.border}`, color: col.color, fontFamily: "'IBM Plex Mono', monospace", fontWeight: 700 }}>{threads.length}</span>
      </div>
      <div style={{ flex: 1, padding: 8, display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', overflowX: 'hidden', minHeight: 80 }}>
        {threads.map((t) => <ThreadCard key={t.id} thread={t} onNavigate={onNavigate} onDragStart={onDragStart} onTogglePin={onTogglePin} onBlock={onBlock} />)}
      </div>
    </div>
  )
}

export function AllThreadsPage() {
  const navigate = useNavigate()
  // ?brand_id=N — чаты всех ящиков бренда, инстаграм и фейсбук в одной выдаче.
  // Без параметра ручка отдаёт всё доступное, как и раньше.
  const [searchParams] = useSearchParams()
  const brandId = searchParams.get('brand_id')

  const [threads, setThreads] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [dragOverCol, setDragOverCol] = useState(null)

  const [filterCoffee, setFilterCoffee] = useState(() => sessionStorage.getItem('threads_filterCoffee') || 'all')
  const [filterPlatform, setFilterPlatform] = useState(() => sessionStorage.getItem('threads_filterPlatform') || 'all')
  const [filterAccount, setFilterAccount] = useState(() => sessionStorage.getItem('threads_filterAccount') || '')
  const [filterGuest, setFilterGuest] = useState(() => sessionStorage.getItem('threads_filterGuest') || '')

  const fetchThreads = useCallback(async () => {
    setLoading(true); setLoadError('')
    try {
      const url = brandId
        ? `${API_BASE}/threads/list?brand_id=${parseInt(brandId)}`
        : `${API_BASE}/threads/list`
      const res = await apiFetch(url)
      if (res.ok) {
        const data = await res.json()
        setThreads(Array.isArray(data) ? data.map(normalizeThread) : [])
      } else {
        // 403 — бренд не выдан этому админу.
        const err = await res.json().catch(() => ({}))
        setThreads([])
        setLoadError(apiErrorText(err.detail, res.status))
      }
    } catch (e) {
      console.error(e)
      setLoadError('Network error: ' + e.message)
    }
    finally { setLoading(false) }
  }, [brandId])

  useEffect(() => { fetchThreads() }, [fetchThreads])

  useEffect(() => { sessionStorage.setItem('threads_filterCoffee', filterCoffee) }, [filterCoffee])
  useEffect(() => { sessionStorage.setItem('threads_filterPlatform', filterPlatform) }, [filterPlatform])
  useEffect(() => { sessionStorage.setItem('threads_filterAccount', filterAccount) }, [filterAccount])
  useEffect(() => { sessionStorage.setItem('threads_filterGuest', filterGuest) }, [filterGuest])

  // Listen for new threads via WebSocket
  useWsEvent('Thread for list updated', (data) => {
    if (!data.payload || !data.payload.id) return
    // Ящик события лежит в конверте, а не в payload'е; без него у карточки
    // не будет account_id, по которому строится запрос «block».
    const t = normalizeThread({
      ...data.payload,
      account_id: data.payload.account_id ?? data.account_id,
    })
    setThreads(prev => {
      const existing = prev.find(th => th.id === t.id)
      if (existing) return prev.map(th => th.id === t.id ? { ...th, ...t } : th)
      // В событии нет бренда, поэтому в выдаче, отфильтрованной по бренду,
      // новый чат не добавляем: иначе в список бренда попали бы чужие.
      if (brandId) return prev
      return [...prev, t]
    })
  })

  // Listen for thread detail updates via WebSocket
  useWsEvent('Thread detail updated', (data) => {
    const thread = data.payload?.thread
    if (!thread || !thread.id) return
    const accountId = data.payload?.account_id
    setThreads(prev => prev.map(t =>
      t.id === thread.id
        ? { ...t, has_unread: thread.has_unread, last_activity: thread.last_activity, is_approved: thread.is_approved, is_pinned: thread.is_pinned, ...(accountId != null && { account_id: accountId }) }
        : t
    ))
  })

  // Listen for thread process block via WebSocket
  useWsEvent('Thread process block', (data) => {
    const thread = data.payload?.thread
    if (!thread || !thread.id) return
    setThreads(prev => prev.map(t =>
      t.id === thread.id
        ? { ...t, process_block: thread.proccess_block ?? thread.process_block }
        : t
    ))
  })

  // Listen for thread blocked via WebSocket
  // One event for every scenario kind; `kind` in the payload says which
  // `<kind>_state` to write.
  useWsEvent('thread scenario state changed', (data) => {
    const payload = data.payload
    if (!payload || payload.thread_id == null || !payload.kind) return
    setThreads(prev => prev.map(t =>
      String(t.id) === String(payload.thread_id)
        ? { ...t, [`${payload.kind}_state`]: payload.state ?? null }
        : t
    ))
  })

  useWsEvent('Thread has blocked', (data) => {
    const thread = data.payload?.thread
    if (!thread || !thread.id) return
    setThreads(prev => prev.map(t =>
      t.id === thread.id
        ? { ...t, is_blocked: thread.is_blocked, is_approved: thread.is_approved, is_pinned: thread.is_pinned, process_block: thread.proccess_block ?? thread.process_block ?? false }
        : t
    ))
  })

  const accounts = [...new Set(threads.map(t => t.account_name))].sort()
  const guests = [...new Set(threads.map(t => t.user_name))].sort()

  const filtered = threads.filter((t) => {
    if (!matchesCoffeeFilter(t, filterCoffee)) return false
    if (!matchesPlatformFilter(t, filterPlatform)) return false
    if (filterAccount && t.account_name !== filterAccount) return false
    if (filterGuest && t.user_name !== filterGuest) return false
    return true
  })

  const handleBlock = async (thread) => {
    try {
      await apiFetch(`${API_BASE}/utils/block_thread_by_account_id?account_id=${thread.account_id}&thread_id=${thread.id}`)
    } catch {}
  }

  const handleTogglePin = async (threadId) => {
    const thread = threads.find(t => t.id === threadId)
    if (!thread) return
    const oldValue = thread.is_pinned
    setThreads(prev => prev.map(t => t.id === threadId ? { ...t, is_pinned: !oldValue } : t))
    try {
      const res = await apiFetch(`${API_BASE}/threads/edit_pin_mark`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thread_id: threadId }),
      })
      if (!res.ok) setThreads(prev => prev.map(t => t.id === threadId ? { ...t, is_pinned: oldValue } : t))
    } catch { setThreads(prev => prev.map(t => t.id === threadId ? { ...t, is_pinned: oldValue } : t)) }
  }

  const handleDrop = async (threadIdStr, newColor) => {
    const threadId = parseInt(threadIdStr)
    setDragOverCol(null)
    const thread = threads.find(t => t.id === threadId)
    if (!thread || thread.color_level === newColor) return
    const oldColor = thread.color_level
    setThreads(prev => prev.map(t => t.id === threadId ? { ...t, color_level: newColor } : t))
    try {
      const res = await apiFetch(`${API_BASE}/threads/edit_color_level`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thread_id: threadId, color_level: newColor }),
      })
      if (!res.ok) setThreads(prev => prev.map(t => t.id === threadId ? { ...t, color_level: oldColor } : t))
    } catch { setThreads(prev => prev.map(t => t.id === threadId ? { ...t, color_level: oldColor } : t)) }
  }

  if (loading) {
    return (<div className="page"><div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16, color: 'var(--text-muted)', fontSize: 12 }}><IconSpinner size={28} />Loading threads…</div></div>)
  }

  const hasFilters = filterCoffee !== 'all' || filterPlatform !== 'all' || filterAccount || filterGuest

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title-row">
          <div>
            <div className="page-title">Threads <span className="entity-tag">table</span></div>
            <div className="page-subtitle">
              {brandId ? `Бренд #${brandId}` : 'All threads'} · {filtered.length} of {threads.length}
            </div>
            {/* С brand_id бэкенд намеренно не отсекает скрытые ящики: иначе у
                бренда с несколькими скрытыми ящиками выдача была бы пустой.
                В общем списке этих чатов нет — об этом и предупреждаем. */}
            {brandId && (
              <div style={{
                fontSize: 10, color: 'var(--text-muted)',
                fontFamily: "'IBM Plex Mono', monospace", marginTop: 2,
              }}>
                включая чаты скрытых ящиков — в общем списке их нет
              </div>
            )}
          </div>
        </div>
      </div>

      {loadError && (
        <div style={{
          margin: '10px 16px 0', padding: '10px 14px', borderRadius: 6,
          background: 'rgba(255,106,142,0.08)', border: '1px solid rgba(255,106,142,0.25)',
          color: 'var(--accent2)', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace",
        }}>
          ✕ {loadError}
        </div>
      )}

      {/* Filters */}
      <div style={{
        padding: '10px 16px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', flexShrink: 0,
      }}>
        {/* Coffee status filter */}
        <CoffeeFilter value={filterCoffee} onChange={setFilterCoffee} />

        <div style={{ width: 1, height: 20, background: 'var(--border)' }} />

        {/* Площадка чата: то же, что цвет окантовки карточки, только выбором */}
        <PlatformFilter value={filterPlatform} onChange={setFilterPlatform} />

        <div style={{ width: 1, height: 20, background: 'var(--border)' }} />

        {/* Account filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 9, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif", fontWeight: 700 }}>Account:</span>
          <select
            value={filterAccount}
            onChange={(e) => setFilterAccount(e.target.value)}
            style={{
              padding: '3px 8px', background: 'var(--surface2)', border: '1px solid var(--border)',
              borderRadius: 5, color: 'var(--text)', fontSize: 11,
              fontFamily: "'IBM Plex Mono', monospace", outline: 'none', cursor: 'pointer',
            }}
          >
            <option value="">All</option>
            {accounts.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        {/* User filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 9, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif", fontWeight: 700 }}>User:</span>
          <select
            value={filterGuest}
            onChange={(e) => setFilterGuest(e.target.value)}
            style={{
              padding: '3px 8px', background: 'var(--surface2)', border: '1px solid var(--border)',
              borderRadius: 5, color: 'var(--text)', fontSize: 11,
              fontFamily: "'IBM Plex Mono', monospace", outline: 'none', cursor: 'pointer',
            }}
          >
            <option value="">All</option>
            {guests.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        {hasFilters && (
          <button onClick={() => { setFilterCoffee('all'); setFilterPlatform('all'); setFilterAccount(''); setFilterGuest('') }}
            style={{ padding: '3px 10px', background: 'rgba(255,106,142,0.08)', border: '1px solid rgba(255,106,142,0.25)', borderRadius: 5, color: 'var(--accent2)', fontSize: 10, fontWeight: 600, fontFamily: "'IBM Plex Mono', monospace", cursor: 'pointer' }}>
            Сбросить
          </button>
        )}
      </div>

      {/* Kanban */}
      {filtered.length === 0 ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <EmptyState icon={<IconThread />} title="No threads found" />
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', gap: 10, padding: '12px 16px', overflowX: 'auto', overflowY: 'hidden', minHeight: 0 }}>
          {COLUMN_GROUPS.map((group) => (
            <div key={group.join('-')} style={{
              flex: 1, minWidth: 200, minHeight: 0,
              display: 'flex', flexDirection: 'column', gap: 10,
            }}>
              {group.map((key) => {
                const col = COLUMN_BY_KEY[key]
                return (
                  <KanbanColumn
                    key={key}
                    col={col}
                    threads={filtered.filter(t => t.color_level === key)}
                    onNavigate={(id) => navigate(`/threads/thread_${id}`)}
                    onDragStart={() => {}}
                    onDrop={(id) => handleDrop(id, key)}
                    isDragOver={dragOverCol === key}
                    onDragOver={() => setDragOverCol(key)}
                    onDragLeave={() => setDragOverCol(null)}
                    onTogglePin={handleTogglePin}
                    onBlock={handleBlock}
                  />
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

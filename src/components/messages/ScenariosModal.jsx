import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE, apiErrorText } from '../../utils'
import { apiFetch } from '../../utils/auth'
import { isTerminalStatus, scenarioStatusStyle, stateOf } from '../../utils/scenarios'
import { IconSpinner } from '../Icons'
import {
  labelStyle, ActionButton, StatusPill, SocialLinks,
  CoffeePanel, LinkPanel,
} from './ScenarioPanels'

// A kind the frontend has no dedicated panel for yet: the registry comes from
// the backend, so a new scenario must still render something.
function GenericPanel({ state }) {
  const rows = Object.entries(state ?? {}).filter(([k, v]) =>
    k !== 'status' && (v === null || ['string', 'number', 'boolean'].includes(typeof v))
  )
  if (rows.length === 0) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {rows.map(([k, v]) => (
        <div key={k}>
          <div style={labelStyle}>{k}</div>
          <div style={{ fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace", overflowWrap: 'anywhere' }}>
            {v === null ? '—' : String(v)}
          </div>
        </div>
      ))}
    </div>
  )
}

function Tab({ info, state, active, onClick }) {
  const style = state?.status ? scenarioStatusStyle(state.status) : null
  return (
    <button
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        padding: '8px 14px', borderRadius: 8, whiteSpace: 'nowrap',
        background: active ? 'rgba(124,106,255,0.12)' : 'var(--surface2)',
        border: `1px solid ${active ? 'rgba(124,106,255,0.4)' : 'var(--border)'}`,
        color: active ? 'var(--accent)' : 'var(--text-muted)',
        fontSize: 11, fontWeight: 700,
        fontFamily: "'IBM Plex Mono', monospace",
        cursor: 'pointer', transition: 'all 0.15s',
      }}
    >
      {info.title ?? info.kind}
      {state?.status && (
        <span style={{
          fontSize: 8, fontWeight: 700, letterSpacing: '0.5px',
          textTransform: 'uppercase', fontFamily: "'Syne', sans-serif",
          padding: '1px 6px', borderRadius: 4,
          background: style?.bg ?? 'var(--bg)',
          border: `1px solid ${style?.border ?? 'var(--border)'}`,
          color: style?.color ?? 'var(--text-muted)',
        }}>
          {state.status}
        </span>
      )}
    </button>
  )
}

export function ScenariosModal({ threadInfo, threadId, onClose, onChanged }) {
  const navigate = useNavigate()

  const [kinds, setKinds] = useState([])
  const [kindsLoading, setKindsLoading] = useState(true)
  const [kindsError, setKindsError] = useState('')
  const [activeKind, setActiveKind] = useState(null)

  // defaults are per kind and cached. The link threshold is a constant now, so
  // the cache no longer guards against a re-rolled suggestion — it just keeps
  // tab switching from refetching.
  const [defaultsByKind, setDefaultsByKind] = useState({})
  const [defaultsLoading, setDefaultsLoading] = useState(false)
  const [untilAction, setUntilAction] = useState({})

  const [pending, setPending] = useState(null)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmComplete, setConfirmComplete] = useState(false)

  const state = activeKind ? stateOf(threadInfo, activeKind) : null
  const info = kinds.find(k => k.kind === activeKind) ?? null
  const terminal = !!state?.status && isTerminalStatus(state.status)
  const needsActivation = !state || terminal
  const defaults = activeKind ? defaultsByKind[activeKind] : null

  // can_activate of one kind depends on the status of every other kind, so a cached
  // answer goes stale the moment any scenario changes — including changes made
  // on another tab of this modal, or arriving over the websocket. This string
  // changes exactly then.
  const occupancy = kinds
    .map(k => `${k.kind}:${stateOf(threadInfo, k.kind)?.status ?? '-'}`)
    .join('|')

  // ── registry ──
  useEffect(() => {
    let alive = true
    ;(async () => {
      setKindsLoading(true); setKindsError('')
      try {
        const res = await apiFetch(`${API_BASE}/threads/scenario/kinds`)
        if (!alive) return
        if (res.ok) {
          const data = await res.json()
          const list = Array.isArray(data) ? data : []
          setKinds(list)
          // Open on the scenario that actually occupies the chat.
          const busy = list.find(k => {
            const s = stateOf(threadInfo, k.kind)
            return s?.status && !isTerminalStatus(s.status)
          })
          const withState = list.find(k => stateOf(threadInfo, k.kind))
          setActiveKind((busy ?? withState ?? list[0])?.kind ?? null)
        } else {
          const err = await res.json().catch(() => ({}))
          setKindsError(apiErrorText(err.detail, res.status))
        }
      } catch (e) {
        if (alive) setKindsError('Network error: ' + e.message)
      } finally {
        if (alive) setKindsLoading(false)
      }
    })()
    return () => { alive = false }
    // threadInfo is only read to pick the initial tab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── defaults for the tab that can be activated ──
  const fetchDefaults = useCallback(async (kind) => {
    setDefaultsLoading(true)
    try {
      const res = await apiFetch(`${API_BASE}/threads/scenario/defaults?thread_id=${parseInt(threadId)}&kind=${kind}`)
      if (res.ok) {
        const data = await res.json()
        setDefaultsByKind(prev => ({ ...prev, [kind]: data }))
        if (data.messages_until_action != null) {
          setUntilAction(prev => ({ ...prev, [kind]: String(data.messages_until_action) }))
        }
      } else {
        const err = await res.json().catch(() => ({}))
        setError(apiErrorText(err.detail, res.status))
      }
    } catch (e) { setError('Network error: ' + e.message) }
    finally { setDefaultsLoading(false) }
  }, [threadId])

  // Every cached answer, not just the active tab's: activating coffee must
  // flip the link tab to "занято", and deleting it must free the tab back.
  useEffect(() => {
    setDefaultsByKind({})
    setUntilAction({})
  }, [occupancy])

  useEffect(() => {
    if (!activeKind || !needsActivation) return
    if (defaultsByKind[activeKind]) return
    fetchDefaults(activeKind)
  }, [activeKind, needsActivation, defaultsByKind, fetchDefaults])

  const switchTab = (kind) => {
    setActiveKind(kind)
    setError('')
    setConfirmDelete(false)
    setConfirmComplete(false)
  }

  // ── requests ──
  const handleActivate = async () => {
    const body = { thread_id: parseInt(threadId), kind: activeKind }
    if (info?.has_threshold) {
      const value = parseInt(untilAction[activeKind])
      if (!Number.isInteger(value) || value < 1 || value > 1000) {
        setError('Укажите целое число от 1 до 1000')
        return
      }
      body.messages_until_action = value
    }
    setPending('activate'); setError('')
    try {
      const res = await apiFetch(`${API_BASE}/threads/scenario/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setError(apiErrorText(err.detail, res.status))
        return
      }
      await onChanged()
    } catch (e) { setError('Network error: ' + e.message) }
    finally { setPending(null) }
  }

  const runAction = async (action, marker, extra, after) => {
    setPending(action); setError('')
    try {
      const res = await apiFetch(`${API_BASE}/threads/scenario/edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thread_id: parseInt(threadId), kind: activeKind, marker, ...extra }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setError(apiErrorText(err.detail, res.status))
        return
      }
      setConfirmDelete(false); setConfirmComplete(false)
      if (after) after()
      await onChanged()
    } catch (e) { setError('Network error: ' + e.message) }
    finally { setPending(null) }
  }

  const handleSaveThreshold = (value, close) => {
    if (!Number.isInteger(value) || value < 1 || value > 1000) {
      setError('Укажите целое число от 1 до 1000')
      return
    }
    runAction('edit', 'edit', { messages_until_action: value }, close)
  }

  const renderPanel = () => {
    if (!state) return null
    if (activeKind === 'coffee') return <CoffeePanel state={state} />
    if (activeKind === 'link') {
      return (
        <LinkPanel
          state={state}
          editable={!terminal && !!info?.has_threshold}
          savingThreshold={pending === 'edit'}
          onSaveThreshold={handleSaveThreshold}
          onOpenMessage={(id) => { onClose(); navigate(`/messages/message_${id}`) }}
        />
      )
    }
    return <GenericPanel state={state} />
  }

  const renderActivation = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {terminal && (
        <div style={{ ...labelStyle, marginBottom: 0 }}>Запустить заново</div>
      )}

      {defaultsLoading && !defaults ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, color: 'var(--text-muted)', fontSize: 12, fontFamily: "'IBM Plex Mono', monospace" }}>
          <IconSpinner size={20} /> Загрузка…
        </div>
      ) : (
        <>
          {defaults && !defaults.can_activate && (
            <div style={{
              padding: '12px 14px', borderRadius: 8,
              background: 'rgba(255,106,142,0.07)', border: '1px solid rgba(255,106,142,0.3)',
              display: 'flex', flexDirection: 'column', gap: 6,
            }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', color: 'var(--accent2)', fontFamily: "'Syne', sans-serif" }}>
                Включить нельзя{defaults.blocked_by ? ` · занято: ${defaults.blocked_by}` : ''}
              </div>
              {(defaults.reasons ?? []).map((r, i) => (
                <div key={i} style={{ fontSize: 11, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace", overflowWrap: 'anywhere' }}>· {r}</div>
              ))}
            </div>
          )}

          {info?.has_threshold && (
            <div>
              <div style={labelStyle}>Сработать через, сообщений *</div>
              <input
                type="number"
                min="1" max="1000" step="1"
                className="form-input"
                value={untilAction[activeKind] ?? ''}
                onChange={(e) => { setUntilAction(prev => ({ ...prev, [activeKind]: e.target.value })); setError('') }}
                disabled={!defaults?.can_activate}
              />
              <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace" }}>
                Сейчас в чате: <strong style={{ color: 'var(--text)' }}>{defaults?.current_message_count ?? '—'}</strong>
                {' · '}Сработает примерно на:{' '}
                <strong style={{ color: 'var(--text)' }}>
                  {Number.isInteger(parseInt(untilAction[activeKind])) && defaults?.current_message_count != null
                    ? defaults.current_message_count + parseInt(untilAction[activeKind])
                    : '—'}
                </strong>
              </div>
              <div style={{ marginTop: 4, fontSize: 10, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace" }}>
                Предложение бэкенда — не потолок: можно поставить своё, от 1 до 1000.
              </div>
            </div>
          )}

          <div>
            <div style={labelStyle}>Что уйдёт собеседнику</div>
            <div style={{
              padding: '12px 14px', borderRadius: 8,
              background: 'var(--bg)', border: '1px solid var(--border)',
              display: 'flex', flexDirection: 'column', gap: 10,
            }}>
              {(() => {
                // photo_purposes блокируют активацию, optional_photo_purposes —
                // нет: сценарий использует такое фото при наличии. Ноль фото у
                // необязательного вида — штатное состояние, не ошибка.
                const required = info?.photo_purposes ?? []
                const optional = info?.optional_photo_purposes ?? []
                const purposes = required.length > 0 ? required : optional
                const count = defaults?.photos_available ?? 0
                const missingRequired = required.length > 0 && count === 0
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{
                      fontSize: 11, fontFamily: "'IBM Plex Mono', monospace",
                      color: missingRequired ? 'var(--accent2)' : 'var(--text)',
                    }}>
                      Фото{purposes.length > 0 ? ` (purpose=${purposes.join(', ')})` : ''}:{' '}
                      <strong>{count}</strong>
                    </div>
                    {optional.length > 0 && required.length === 0 && (
                      <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.5 }}>
                        Фото необязательно: без него уйдёт текст со ссылками.
                      </div>
                    )}
                  </div>
                )
              })()}
              {info?.uses_social_links && <SocialLinks links={defaults?.social_media_links} />}
            </div>
          </div>
        </>
      )}
    </div>
  )

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 600, maxHeight: '85vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Сценарии</div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
          {kindsLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28, color: 'var(--text-muted)', fontSize: 12, fontFamily: "'IBM Plex Mono', monospace" }}>
              <IconSpinner size={20} /> Загрузка…
            </div>
          ) : kindsError ? (
            <div className="form-error" style={{ fontSize: 12, textAlign: 'center', padding: 16 }}>✕ {kindsError}</div>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {kinds.map(k => (
                  <Tab
                    key={k.kind}
                    info={k}
                    state={stateOf(threadInfo, k.kind)}
                    active={k.kind === activeKind}
                    onClick={() => switchTab(k.kind)}
                  />
                ))}
              </div>

              {state ? (
                <>
                  <div>
                    <div style={labelStyle}>Status</div>
                    <StatusPill status={state.status} />
                  </div>
                  {renderPanel()}
                  {terminal && (
                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 20 }}>
                      {renderActivation()}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div style={{
                    fontSize: 12, color: 'var(--text-muted)',
                    fontFamily: "'IBM Plex Mono', monospace",
                  }}>
                    Сценарий для этого чата не запущен
                  </div>
                  {renderActivation()}
                </>
              )}
            </>
          )}
        </div>

        <div className="modal-footer" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {error ? (
            <span className="form-error" style={{ flex: 1, minWidth: 140 }}>{error}</span>
          ) : (
            <span style={{ flex: 1 }} />
          )}

          {!kindsLoading && !kindsError && activeKind && (
            <>
              {needsActivation && (
                <ActionButton
                  label={terminal ? 'Запустить заново' : 'Активировать'}
                  loadingLabel="Активация…"
                  loading={pending === 'activate'}
                  disabled={!!pending || defaultsLoading || !defaults?.can_activate}
                  onClick={handleActivate}
                  color="var(--accent3)"
                  bg="rgba(106,255,212,0.1)"
                  border="rgba(106,255,212,0.3)"
                />
              )}

              {/* Паузу в фазе выдержки прячем: на бэкенде она затирает фазу —
                  статус станет 'in pause', а снятие вернёт 'active', и порог
                  начнёт копиться заново. Кнопки, которая ломает состояние,
                  оператору лучше не видеть. */}
              {state && !terminal && state.status !== 'waiting' && (
                state.status === 'in pause' ? (
                  <ActionButton
                    label="Возобновить"
                    loadingLabel="Возобновление…"
                    loading={pending === 'resume'}
                    disabled={!!pending}
                    onClick={() => runAction('resume', 'activate')}
                    color="var(--accent3)"
                    bg="rgba(106,255,212,0.1)"
                    border="rgba(106,255,212,0.3)"
                  />
                ) : (
                  <ActionButton
                    label="Пауза"
                    loading={pending === 'pause'}
                    disabled={!!pending}
                    onClick={() => runAction('pause', 'pause')}
                    color="#ffc445"
                    bg="rgba(255,196,69,0.1)"
                    border="rgba(255,196,69,0.3)"
                  />
                )
              )}

              {state && !terminal && (confirmComplete ? (
                <>
                  <ActionButton
                    label="Точно завершить"
                    loadingLabel="Завершение…"
                    loading={pending === 'complete'}
                    disabled={!!pending}
                    onClick={() => runAction('complete', 'complete')}
                    color="var(--accent)"
                    bg="rgba(124,106,255,0.18)"
                    border="rgba(124,106,255,0.45)"
                  />
                  <button className="btn btn-ghost" onClick={() => setConfirmComplete(false)}>Отмена</button>
                </>
              ) : (
                <ActionButton
                  label="Завершить"
                  loading={false}
                  disabled={!!pending}
                  onClick={() => { setConfirmComplete(true); setError('') }}
                  color="var(--accent)"
                  bg="rgba(124,106,255,0.1)"
                  border="rgba(124,106,255,0.3)"
                />
              ))}

              {state && (confirmDelete ? (
                <>
                  <ActionButton
                    label="Точно удалить"
                    loadingLabel="Удаление…"
                    loading={pending === 'delete'}
                    disabled={!!pending}
                    onClick={() => runAction('delete', 'delete')}
                    color="var(--accent2)"
                    bg="rgba(255,106,142,0.18)"
                    border="rgba(255,106,142,0.45)"
                  />
                  <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>Отмена</button>
                </>
              ) : (
                <ActionButton
                  label="Удалить"
                  loading={false}
                  disabled={!!pending}
                  onClick={() => { setConfirmDelete(true); setError('') }}
                  color="var(--accent2)"
                  bg="rgba(255,106,142,0.1)"
                  border="rgba(255,106,142,0.3)"
                />
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

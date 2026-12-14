import { useState, useEffect, useCallback } from 'react'
import { API_BASE } from '../../utils'
import { apiFetch } from '../../utils/auth'
import { MAX_SOCIAL_LINKS, isHttpUrl } from '../../utils/link'
import { IconCheck, IconPlus, IconSpinner } from '../Icons'

const labelStyle = {
  fontSize: 9, letterSpacing: '1.2px', textTransform: 'uppercase',
  color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif",
  fontWeight: 700, marginBottom: 6,
}

const iconBtn = {
  width: 26, height: 26, borderRadius: 6, flexShrink: 0,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'var(--surface2)', border: '1px solid var(--border)',
  color: 'var(--text-muted)', fontSize: 11, cursor: 'pointer',
  fontFamily: "'IBM Plex Mono', monospace",
}

export function SocialLinksModal({ accountId, onClose, onSaved }) {
  const [links, setLinks] = useState([''])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [invalid, setInvalid] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [savedOk, setSavedOk] = useState(false)

  // Both endpoints answer with the same shape, so one parser does.
  const applyList = (data) => {
    const list = Array.isArray(data?.social_media_links) ? data.social_media_links : []
    setLinks(list.length > 0 ? list : [''])
  }

  const fetchLinks = useCallback(async () => {
    setLoading(true); setLoadError('')
    try {
      const res = await apiFetch(`${API_BASE}/account/get_social_media_links?account_id=${parseInt(accountId)}`)
      if (res.ok) applyList(await res.json())
      else {
        const err = await res.json().catch(() => ({}))
        setLoadError(typeof err.detail === 'string' ? err.detail : `Error ${res.status}`)
      }
    } catch (e) { setLoadError('Network error: ' + e.message) }
    finally { setLoading(false) }
  }, [accountId])

  useEffect(() => { fetchLinks() }, [fetchLinks])

  const touch = () => { setSaveError(''); setSavedOk(false) }

  const setAt = (i, value) => {
    setLinks(prev => prev.map((v, idx) => idx === i ? value : v))
    setInvalid(prev => ({ ...prev, [i]: false }))
    touch()
  }
  const addRow = () => { setLinks(prev => [...prev, '']); touch() }
  const removeAt = (i) => {
    setLinks(prev => {
      const next = prev.filter((_, idx) => idx !== i)
      return next.length > 0 ? next : ['']
    })
    setInvalid({})
    touch()
  }
  // Order is what decides the order of lines in the message, so moving matters.
  const move = (i, delta) => {
    const j = i + delta
    setLinks(prev => {
      if (j < 0 || j >= prev.length) return prev
      const next = [...prev]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
    setInvalid({})
    touch()
  }

  const handleSave = async () => {
    const payload = links.map(v => v.trim()).filter(v => v !== '')

    const bad = {}
    links.forEach((v, i) => { if (v.trim() !== '' && !isHttpUrl(v)) bad[i] = true })
    setInvalid(bad)
    if (Object.keys(bad).length > 0) return

    if (payload.length > MAX_SOCIAL_LINKS) {
      setSaveError(`Не больше ${MAX_SOCIAL_LINKS} ссылок`)
      return
    }

    setSaving(true); setSaveError(''); setSavedOk(false)
    try {
      const res = await apiFetch(`${API_BASE}/account/set_social_media_links`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: parseInt(accountId), social_media_links: payload }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setSaveError(typeof err.detail === 'string' ? err.detail : `Error ${res.status}`)
        return
      }
      // The backend trims, drops empties and de-duplicates — show what it kept.
      applyList(await res.json().catch(() => null))
      setSavedOk(true)
      onSaved()
    } catch (e) {
      setSaveError('Network error: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  const filledCount = links.filter(v => v.trim() !== '').length

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 600, maxHeight: '85vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            Ссылки соцсетей{' '}
            {!loading && !loadError && <span className="entity-tag">{filledCount} / {MAX_SOCIAL_LINKS}</span>}
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28, color: 'var(--text-muted)', fontSize: 12, fontFamily: "'IBM Plex Mono', monospace" }}>
              <IconSpinner size={20} /> Загрузка…
            </div>
          ) : loadError ? (
            <div className="form-error" style={{ fontSize: 12, textAlign: 'center', padding: 16 }}>✕ {loadError}</div>
          ) : (
            <>
              <div style={{
                padding: '10px 12px', borderRadius: 8,
                background: 'rgba(255,196,69,0.06)', border: '1px solid rgba(255,196,69,0.25)',
                fontSize: 10, color: '#ffc445', fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.6,
              }}>
                Собеседник получает только сами ссылки, по одной в строке — названия соцсетей нигде
                не хранятся. Порядок в списке задаёт порядок строк в сообщении.
                Сохранение заменяет список целиком: пустой список стирает ссылки.
              </div>

              <div>
                <div style={labelStyle}>Ссылки</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {links.map((url, i) => (
                    <div key={i}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{
                          width: 20, flexShrink: 0, textAlign: 'right',
                          fontSize: 10, color: 'var(--text-dim)',
                          fontFamily: "'IBM Plex Mono', monospace",
                        }}>{i + 1}.</span>
                        <input
                          className={`form-input${invalid[i] ? ' error' : ''}`}
                          placeholder="https://…"
                          value={url}
                          onChange={(e) => setAt(i, e.target.value)}
                        />
                        <button type="button" style={iconBtn} title="Выше"
                          disabled={i === 0}
                          onClick={() => move(i, -1)}
                        >↑</button>
                        <button type="button" style={iconBtn} title="Ниже"
                          disabled={i === links.length - 1}
                          onClick={() => move(i, 1)}
                        >↓</button>
                        <button
                          type="button"
                          title="Удалить"
                          style={{
                            ...iconBtn,
                            background: 'rgba(255,106,142,0.1)',
                            border: '1px solid rgba(255,106,142,0.3)',
                            color: 'var(--accent2)',
                          }}
                          onClick={() => removeAt(i)}
                        >✕</button>
                      </div>
                      {invalid[i] && <div className="form-error" style={{ marginLeft: 26 }}>Ссылка должна начинаться с http:// или https://</div>}
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={addRow}
                    disabled={links.length >= MAX_SOCIAL_LINKS}
                  >
                    <IconPlus /> Ссылка
                  </button>
                </div>
              </div>

              {savedOk && (
                <div style={{ fontSize: 11, color: 'var(--accent3)', fontFamily: "'IBM Plex Mono', monospace" }}>
                  ✓ Сохранено. Показан список, который принял бэкенд — он мог убрать пробелы, пустые строки и повторы.
                </div>
              )}
              {saveError && <div className="form-error" style={{ fontSize: 12 }}>{saveError}</div>}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Закрыть</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || loading || !!loadError}>
            {saving ? <span className="modal-spinner" /> : <IconCheck />}
            {saving ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  )
}

import { useState, useEffect } from 'react'
import { API_BASE } from '../../utils'
import { apiFetch } from '../../utils/auth'
import { IconCheck, IconSpinner } from '../Icons'

const labelStyle = {
  fontSize: 9, letterSpacing: '1.2px', textTransform: 'uppercase',
  color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif",
  fontWeight: 700, marginBottom: 8,
}

// A zone arrives as [key, "key - label"]; a bare string is tolerated too.
const toZone = (item) => Array.isArray(item)
  ? { key: String(item[0]), label: String(item[1] ?? item[0]) }
  : { key: String(item), label: String(item) }

// `utc` comes back as a dict (or a plain string) — render whatever is there.
export function utcLabel(utc) {
  if (!utc) return '—'
  if (typeof utc === 'string') return utc
  if (typeof utc === 'object') {
    return utc.name ?? utc.zone ?? utc.timezone ?? utc.key ?? JSON.stringify(utc)
  }
  return String(utc)
}

export function UtcTimezoneModal({ account, accountId, onClose, onSaved }) {
  const [list, setList] = useState([])
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState(false)
  const [value, setValue] = useState(typeof account?.utc === 'string' ? account.utc : '')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    (async () => {
      setListLoading(true); setListError(false)
      try {
        const res = await apiFetch(`${API_BASE}/utils/get_utc_list`)
        if (res.ok) {
          const data = await res.json()
          // the endpoint answers with [key, "key - label"] pairs
          setList(Array.isArray(data) ? data.map(toZone) : [])
        } else setListError(true)
      } catch { setListError(true) }
      finally { setListLoading(false) }
    })()
  }, [])

  const handleSave = async () => {
    if (!value) return
    setSaving(true); setSaveError('')
    try {
      const res = await apiFetch(`${API_BASE}/account/set_utc_timezone`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: parseInt(accountId), utc: value }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setSaveError(typeof err.detail === 'string' ? err.detail : `Error ${res.status}`)
        return
      }
      onClose()
      onSaved()
    } catch (e) {
      setSaveError('Network error: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  const storedKey = typeof account?.utc === 'string' ? account.utc : null
  const current = list.find(z => z.key === storedKey)?.label ?? utcLabel(account?.utc)

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 480, maxHeight: '80vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Часовой пояс</div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <div style={labelStyle}>Текущий</div>
            <div style={{
              background: 'var(--bg)', border: '1px solid var(--border)',
              borderRadius: 6, padding: '9px 12px',
              fontFamily: "'IBM Plex Mono', monospace", fontSize: 13,
              color: account?.utc ? 'var(--text)' : 'var(--text-muted)',
              overflowWrap: 'anywhere',
            }}>
              {current}
            </div>
          </div>

          <div>
            <div style={labelStyle}>Новый *</div>
            {listError ? (
              <div className="form-error" style={{ fontSize: 12 }}>✕ Не удалось загрузить список зон</div>
            ) : (
              <select
                className="form-input"
                style={{ cursor: listLoading ? 'wait' : 'pointer', opacity: listLoading ? 0.6 : 1 }}
                value={value}
                onChange={(e) => { setValue(e.target.value); setSaveError('') }}
                disabled={listLoading}
              >
                <option value="">{listLoading ? 'Загрузка…' : '— выберите зону —'}</option>
                {list.map(z => <option key={z.key} value={z.key}>{z.label}</option>)}
              </select>
            )}
          </div>

          {saveError && <div className="form-error" style={{ fontSize: 12 }}>{saveError}</div>}
        </div>

        <div className="modal-footer">
          {listLoading && (
            <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>
              <IconSpinner size={14} /> Загрузка зон…
            </span>
          )}
          <button className="btn btn-ghost" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || !value}>
            {saving ? <span className="modal-spinner" /> : <IconCheck />}
            {saving ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  )
}

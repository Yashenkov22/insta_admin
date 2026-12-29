import { useState, useEffect } from 'react'
import { API_BASE, apiErrorText } from '../../utils'
import { apiFetch } from '../../utils/auth'
import { IconPlus, IconX } from '../Icons'

export function ModalNewBrand({ onClose, onCreated }) {
  const [name, setName] = useState('')
  const [errName, setErrName] = useState(false)
  const [errGlobal, setErrGlobal] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const submit = async () => {
    if (!name.trim()) { setErrName(true); return }
    setLoading(true); setErrGlobal('')
    try {
      const res = await apiFetch(`${API_BASE}/brand/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setErrGlobal(apiErrorText(err.detail, res.status))
        return
      }
      const created = await res.json().catch(() => null)
      onCreated(created)
      onClose()
    } catch (e) {
      setErrGlobal('Network error: ' + e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">
            <IconPlus /> Новый бренд <span className="entity-tag">brands</span>
          </div>
          <button className="modal-close" onClick={onClose}><IconX /></button>
        </div>
        <div className="modal-body">
          <div className="form-field">
            <label className="form-label">Название <span>*</span></label>
            <input
              className={`form-input${errName ? ' error' : ''}`}
              placeholder="например, Милана"
              value={name}
              onChange={(e) => { setName(e.target.value); setErrName(false); setErrGlobal('') }}
              onKeyDown={(e) => { if (e.key === 'Enter') submit() }}
              autoFocus
            />
            {errName && <div className="form-error">Укажите название</div>}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.5 }}>
            Персона, таймзона, ссылки и фотобиблиотека задаются на карточке
            бренда после создания. Ящики заводятся отдельно.
          </div>
          {errGlobal && <div className="form-error" style={{ fontSize: 12 }}>{errGlobal}</div>}
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" onClick={submit} disabled={loading}>
            {loading && <span className="modal-spinner" />}
            Создать бренд
          </button>
        </div>
      </div>
    </div>
  )
}

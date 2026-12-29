import { useState, useEffect } from 'react'
import { API_BASE, apiErrorText } from '../../utils'
import { apiFetch } from '../../utils/auth'
import { PLATFORMS } from '../../utils/platform'
import { IconPlus, IconX } from '../Icons'

export function ModalNewAccount({ onClose, onCreated, brandId: fixedBrandId, brandName }) {
  const [username, setUsername] = useState('')
  const [brandId, setBrandId] = useState(fixedBrandId != null ? String(fixedBrandId) : '')
  const [platform, setPlatform] = useState(PLATFORMS[0].value)
  const [brands, setBrands] = useState([])
  const [brandsLoading, setBrandsLoading] = useState(fixedBrandId == null)
  const [errU, setErrU] = useState(false)
  const [errB, setErrB] = useState(false)
  const [errGlobal, setErrGlobal] = useState('')
  const [loading, setLoading] = useState(false)

  // Со страницы бренда он задан и не выбирается — список тогда не нужен.
  useEffect(() => {
    if (fixedBrandId != null) return
    ;(async () => {
      setBrandsLoading(true)
      try {
        const res = await apiFetch(`${API_BASE}/brand/list`)
        if (res.ok) {
          const data = await res.json()
          const list = (Array.isArray(data) ? data : [])
            .map(b => ({ id: b.id, name: b.name ?? `Бренд #${b.id}` }))
            .sort((x, y) => String(x.name).localeCompare(String(y.name), 'ru'))
          setBrands(list)
          if (list.length === 1) setBrandId(String(list[0].id))
        }
      } catch (e) { console.error(e) }
      finally { setBrandsLoading(false) }
    })()
  }, [fixedBrandId])

  const submit = async () => {
    const uErr = !username.trim()
    const bErr = !brandId
    setErrU(uErr); setErrB(bErr); setErrGlobal('')
    if (uErr || bErr) return

    setLoading(true)
    try {
      const res = await apiFetch(`${API_BASE}/account/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          // Бэкенд всё ещё требует поле в теле запроса (CreateAccountSchema.password: str),
          // хотя пароль больше нигде не используется. Шлём пустую строку.
          password: '',
          brand_id: parseInt(brandId),
          platform,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setErrGlobal(apiErrorText(err.detail, res.status))
        return
      }
      const created = await res.json()
      onCreated({ ...created, id: String(created.id) })
      onClose()
    } catch (e) {
      setErrGlobal('Network error: ' + e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="modal-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">
            <IconPlus /> New Account{' '}
            <span className="entity-tag">accounts</span>
          </div>
          <button className="modal-close" onClick={onClose}>
            <IconX />
          </button>
        </div>
        <div className="modal-body">
          <div className="form-field">
            <label className="form-label">
              Username <span>*</span>
            </label>
            <input
              className={`form-input${errU ? ' error' : ''}`}
              placeholder="e.g. john.doe"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setErrU(false); setErrGlobal('') }}
              autoFocus
            />
            {errU && <div className="form-error">Username is required</div>}
          </div>
          <div className="form-field">
            <label className="form-label">
              Бренд <span>*</span>
            </label>
            {fixedBrandId != null ? (
              <div style={{
                background: 'var(--bg)', border: '1px solid var(--border)',
                borderRadius: 6, padding: '9px 12px',
                fontFamily: "'IBM Plex Mono', monospace", fontSize: 13, color: 'var(--text)',
              }}>
                {brandName || `Бренд #${fixedBrandId}`}{' '}
                <span style={{ color: 'var(--text-dim)' }}>#{fixedBrandId}</span>
              </div>
            ) : (
            <select
              className={`form-input${errB ? ' error' : ''}`}
              style={{ cursor: brandsLoading ? 'wait' : 'pointer' }}
              value={brandId}
              onChange={(e) => { setBrandId(e.target.value); setErrB(false); setErrGlobal('') }}
              disabled={brandsLoading}
            >
              <option value="">
                {brandsLoading ? 'Загрузка…' : brands.length === 0 ? 'Брендов нет' : '— выберите бренд —'}
              </option>
              {brands.map(b => (
                <option key={b.id} value={String(b.id)}>{b.name} (#{b.id})</option>
              ))}
            </select>
            )}
            {errB && <div className="form-error">Выберите бренд</div>}
          </div>

          <div className="form-field">
            <label className="form-label">
              Площадка <span>*</span>
            </label>
            <select
              className="form-input"
              style={{ cursor: 'pointer' }}
              value={platform}
              onChange={(e) => { setPlatform(e.target.value); setErrGlobal('') }}
            >
              {PLATFORMS.map(p => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
            <div style={{ marginTop: 6, fontSize: 10, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.5 }}>
              Один и тот же ник в инстаграме и фейсбуке разрешён — уникальность
              теперь по паре площадка + ник.
            </div>
          </div>

          {errGlobal && (
            <div className="form-error" style={{ fontSize: 12 }}>{errGlobal}</div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={loading}>
            {loading && <span className="modal-spinner" />}
            Create Account
          </button>
        </div>
      </div>
    </div>
  )
}

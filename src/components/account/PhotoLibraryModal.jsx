import { useState, useEffect, useCallback } from 'react'
import { API_BASE } from '../../utils'
import { apiFetch } from '../../utils/auth'
import { IconSpinner, IconPlus, IconCheck } from '../Icons'

// Generic photo library for one `purpose` of CoffeeScenarioPhoto.
// `marker` is the query parameter of the list endpoint, `purpose` the field
// the create endpoint stores.

const labelStyle = {
  fontSize: 9, letterSpacing: '1.2px', textTransform: 'uppercase',
  color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif",
  fontWeight: 700, marginBottom: 8,
}

function CreateModal({ brandId, purpose, onClose, onCreated }) {
  const [uploaded, setUploaded] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const handleUpload = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setUploading(true); setUploadError(false); setUploaded(null); setSaveError('')
    try {
      const formData = new FormData(); formData.append('file', file)
      const res = await apiFetch(`${API_BASE}/utils/upload_file`, { method: 'POST', body: formData })
      if (res.ok) setUploaded(await res.json()); else setUploadError(true)
    } catch { setUploadError(true) }
    finally { setUploading(false) }
  }

  const handleSave = async () => {
    if (!uploaded?.media_url) return
    setSaving(true); setSaveError('')
    try {
      // home_photo живёт в своей ручке, остальные purpose — в общей
      const path = purpose === 'home_photo'
        ? 'create_coffee_home_photo'
        : 'create_coffee_scenario_photo'
      const res = await apiFetch(`${API_BASE}/brand/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand_id: parseInt(brandId),
          media_url: uploaded.media_url,
          purpose,
          name: name.trim() || null,
          description: description.trim() || null,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setSaveError(typeof err.detail === 'string' ? err.detail : `Error ${res.status}`)
        return
      }
      const created = await res.json().catch(() => null)
      onCreated(created)
      onClose()
    } catch (e) {
      setSaveError('Network error: ' + e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    // stopPropagation: this overlay sits inside the list modal's overlay,
    // whose own click handler would otherwise close both at once.
    <div
      className="modal-overlay"
      style={{ zIndex: 1100 }}
      onClick={(e) => { e.stopPropagation(); onClose() }}
    >
      <div className="modal" style={{ width: 480, maxHeight: '80vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Новое фото</div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <div style={labelStyle}>Фото *</div>
            {uploaded && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <img src={uploaded.media_preview} alt="preview" style={{
                  maxWidth: '100%', maxHeight: 260, borderRadius: 10,
                  border: '2px solid var(--accent)', objectFit: 'cover',
                }} />
                <span style={{ fontSize: 11, color: 'var(--accent3)', fontFamily: "'IBM Plex Mono', monospace" }}>
                  ✓ Фото загружено
                </span>
              </div>
            )}
            {uploading && (
              <div style={{ padding: '10px 0', fontSize: 11, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace" }}>
                Загрузка файла…
              </div>
            )}
            {uploadError && <div className="form-error" style={{ marginBottom: 8 }}>✕ Ошибка загрузки</div>}
            {!uploading && (
              <label style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 16px',
                background: 'rgba(124,106,255,0.1)', border: '1px solid rgba(124,106,255,0.3)',
                borderRadius: 6, color: 'var(--accent)', fontSize: 11, fontWeight: 600,
                fontFamily: "'IBM Plex Mono', monospace", cursor: 'pointer',
              }}>
                {uploaded ? 'Выбрать другое фото' : 'Выбрать фото'}
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleUpload} />
              </label>
            )}
          </div>

          <div>
            <div style={labelStyle}>Название</div>
            <input
              className="form-input"
              placeholder="Необязательно"
              value={name}
              onChange={(e) => { setName(e.target.value); setSaveError('') }}
            />
          </div>

          <div>
            <div style={labelStyle}>Описание</div>
            <textarea
              value={description}
              onChange={(e) => { setDescription(e.target.value); setSaveError('') }}
              placeholder="Попадает в промпт генерации подписи — для link-сценария стоит заполнить"
              style={{
                width: '100%', minHeight: 120, padding: '10px 12px',
                background: 'var(--bg)', border: '1px solid var(--border)',
                borderRadius: 8, color: 'var(--text)',
                fontFamily: "'IBM Plex Mono', monospace", fontSize: 12,
                lineHeight: 1.65, resize: 'vertical', outline: 'none',
              }}
              onFocus={(e) => e.target.style.borderColor = 'var(--accent)'}
              onBlur={(e) => e.target.style.borderColor = 'var(--border)'}
            />
          </div>

          {saveError && <div className="form-error" style={{ fontSize: 12 }}>{saveError}</div>}
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || !uploaded?.media_url}>
            {saving ? <span className="modal-spinner" /> : <IconCheck />}
            {saving ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function PhotoLibraryModal({ title, brandId, marker, purpose, onClose }) {
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [confirmId, setConfirmId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [deleteError, setDeleteError] = useState(false)
  const [showCreate, setShowCreate] = useState(false)

  const fetchPhotos = useCallback(async () => {
    setLoading(true); setLoadError('')
    try {
      const res = await apiFetch(`${API_BASE}/brand/get_coffee_scenario_photo_list?brand_id=${parseInt(brandId)}&marker=${marker}`)
      if (res.ok) {
        const data = await res.json()
        setPhotos(Array.isArray(data) ? data : [])
      } else {
        const err = await res.json().catch(() => ({}))
        setLoadError(typeof err.detail === 'string' ? err.detail : `Error ${res.status}`)
      }
    } catch (e) { setLoadError('Network error: ' + e.message) }
    finally { setLoading(false) }
  }, [brandId, marker])

  useEffect(() => { fetchPhotos() }, [fetchPhotos])

  const handleDelete = async (photoId) => {
    setDeletingId(photoId); setDeleteError(false)
    try {
      const res = await apiFetch(`${API_BASE}/brand/delete_coffee_scenario_photo?photo_id=${parseInt(photoId)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setPhotos(prev => prev.filter(p => String(p.id) !== String(photoId)))
        setConfirmId(null)
      } else setDeleteError(true)
    } catch { setDeleteError(true) }
    finally { setDeletingId(null) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 640, maxHeight: '80vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            {title}{' '}
            {!loading && !loadError && <span className="entity-tag">{photos.length}</span>}
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body" style={{ flex: 1, overflowY: 'auto' }}>
          {loading && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32, color: 'var(--text-muted)', fontSize: 12, fontFamily: "'IBM Plex Mono', monospace" }}>
              <IconSpinner size={20} /> Загрузка…
            </div>
          )}

          {!loading && loadError && (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--accent2)', fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.6 }}>
              ✕ {loadError}
            </div>
          )}

          {!loading && !loadError && photos.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace" }}>
              Фото пока нет
            </div>
          )}

          {!loading && photos.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
              {photos.map((photo) => (
                <div key={photo.id} style={{
                  background: 'var(--bg)', border: '1px solid var(--border)',
                  borderRadius: 10, overflow: 'hidden',
                  display: 'flex', flexDirection: 'column',
                }}>
                  <a href={photo.media_url} target="_blank" rel="noopener noreferrer">
                    <img src={photo.media_url} alt={photo.name || purpose} style={{
                      width: '100%', height: 180, objectFit: 'cover', display: 'block',
                      borderBottom: '1px solid var(--border)',
                    }} />
                  </a>
                  <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 9, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace", flexShrink: 0 }}>
                        #{photo.id}
                      </span>
                      <span style={{
                        fontSize: 11, fontWeight: 600, color: 'var(--text)',
                        fontFamily: "'Syne', sans-serif", flex: 1, overflowWrap: 'anywhere',
                      }}>
                        {photo.name || '—'}
                      </span>
                      {confirmId === photo.id ? (
                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                          <button
                            onClick={() => handleDelete(photo.id)}
                            disabled={deletingId === photo.id}
                            style={{
                              padding: '3px 9px', fontSize: 9, fontWeight: 700,
                              background: 'rgba(255,106,142,0.15)', border: '1px solid rgba(255,106,142,0.4)',
                              borderRadius: 5, color: 'var(--accent2)',
                              fontFamily: "'IBM Plex Mono', monospace", cursor: 'pointer',
                              opacity: deletingId === photo.id ? 0.6 : 1,
                            }}
                          >
                            {deletingId === photo.id ? '…' : 'Удалить'}
                          </button>
                          <button
                            onClick={() => setConfirmId(null)}
                            style={{
                              padding: '3px 9px', fontSize: 9, fontWeight: 700,
                              background: 'transparent', border: '1px solid var(--border)',
                              borderRadius: 5, color: 'var(--text-muted)',
                              fontFamily: "'IBM Plex Mono', monospace", cursor: 'pointer',
                            }}
                          >Отмена</button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setConfirmId(photo.id); setDeleteError(false) }}
                          title="Удалить фото"
                          style={{
                            width: 24, height: 24, borderRadius: 6,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: 'rgba(255,106,142,0.1)', border: '1px solid rgba(255,106,142,0.3)',
                            color: 'var(--accent2)', fontSize: 11, cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >✕</button>
                      )}
                    </div>
                    {photo.description && (
                      <div style={{
                        fontSize: 10, color: 'var(--text-muted)',
                        fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.6,
                        whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
                      }}>
                        {photo.description}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {deleteError && (
            <div style={{ marginTop: 12, fontSize: 11, color: 'var(--accent2)', fontFamily: "'IBM Plex Mono', monospace", textAlign: 'center' }}>
              ✕ Не удалось удалить
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Закрыть</button>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <IconPlus /> Добавить
          </button>
        </div>
      </div>

      {showCreate && (
        <CreateModal
          brandId={brandId}
          purpose={purpose}
          onClose={() => setShowCreate(false)}
          onCreated={(created) => {
            if (created) setPhotos(prev => [...prev, created])
            else fetchPhotos()
          }}
        />
      )}
    </div>
  )
}

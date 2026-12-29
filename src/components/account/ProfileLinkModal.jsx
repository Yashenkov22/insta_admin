import { useState, useEffect } from 'react'
import { API_BASE, apiErrorText } from '../../utils'
import { apiFetch } from '../../utils/auth'
import { useBrandProfiles, accountLabel } from '../../utils/brandProfiles'
import { useApp } from '../../context/AppContext'
import { PlatformBadge } from '../ui'

const sectionLabel = {
  fontSize: 10, letterSpacing: '1px', textTransform: 'uppercase',
  color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif", fontWeight: 700,
  marginBottom: 10,
}

const tabStyle = (active) => ({
  flex: 1, padding: '8px 12px', borderRadius: 8, cursor: 'pointer',
  background: active ? 'rgba(124,106,255,0.12)' : 'var(--surface)',
  border: `1px solid ${active ? 'rgba(124,106,255,0.3)' : 'var(--border)'}`,
  color: active ? 'var(--accent)' : 'var(--text-muted)',
  fontSize: 10, fontWeight: 600, fontFamily: "'IBM Plex Mono', monospace",
  textAlign: 'center', transition: 'all 0.15s',
})

export function ProfileLinkModal({ account, accountId, onClose, onSaved }) {
  const { isSuperadmin } = useApp()
  const hasProfile = account?.folder_id && account?.profile_id

  const [folders, setFolders] = useState([])
  const [foldersLoading, setFoldersLoading] = useState(false)
  const [selectedFolder, setSelectedFolder] = useState(null)
  const [profiles, setProfiles] = useState([])
  const [profilesLoading, setProfilesLoading] = useState(false)
  const [selectedProfile, setSelectedProfile] = useState(null)
  const [linking, setLinking] = useState(false)
  const [linkError, setLinkError] = useState('')
  const [editingProfile, setEditingProfile] = useState(false)
  // 'new' — папка + профиль из Vision, 'shared' — профиль соседнего ящика.
  const [source, setSource] = useState('new')
  const [selectedShared, setSelectedShared] = useState(null)

  const { data: brandProfiles, loading: brandProfilesLoading } =
    useBrandProfiles(accountId, isSuperadmin)
  const sharedList = brandProfiles?.profiles ?? []

  useEffect(() => {
    (async () => {
      setFoldersLoading(true)
      try {
        const res = await apiFetch(`${API_BASE}/utils/folders`)
        if (res.ok) setFolders(await res.json())
      } catch { setFolders([]) }
      finally { setFoldersLoading(false) }
    })()
  }, [])

  const handleSelectFolder = async (folder) => {
    setSelectedFolder(folder)
    setSelectedProfile(null)
    setProfiles([])
    setProfilesLoading(true)
    try {
      const res = await apiFetch(`${API_BASE}/utils/folder_profiles?folder_id=${folder.folder_id}`)
      if (res.ok) setProfiles(await res.json())
    } catch { setProfiles([]) }
    finally { setProfilesLoading(false) }
  }

  // Обе кнопки бьют в одну ручку, отличается только источник пары id.
  const linkTo = async (folderId, profileId) => {
    setLinking(true); setLinkError('')
    try {
      const res = await apiFetch(`${API_BASE}/account/update_profile_data`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account_id: parseInt(accountId), folder_id: folderId, profile_id: profileId }),
      })
      if (res.ok) { onClose(); onSaved(); return }
      // 409 — профиль занят чужим брендом или ящиком той же площадки.
      // Показываем detail как есть и не закрываем: пусть выберут другой.
      const err = await res.json().catch(() => ({}))
      setLinkError(apiErrorText(err.detail, res.status))
    } catch (e) {
      setLinkError('Network error: ' + e.message)
    } finally {
      setLinking(false)
    }
  }

  const handleLinkProfile = () => {
    if (!selectedFolder || !selectedProfile) return
    linkTo(selectedFolder.folder_id, selectedProfile.profile_id)
  }

  const handleShareProfile = () => {
    if (!selectedShared) return
    linkTo(selectedShared.folder_id, selectedShared.profile_id)
  }

  const showSelector = !hasProfile || editingProfile

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ width: 560, maxHeight: '80vh', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{hasProfile ? 'Информация профиля' : 'Привязать профиль'}</div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body" style={{ flex: 1, overflowY: 'auto' }}>
          {hasProfile && !editingProfile && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ width: 120, fontSize: 10, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif", fontWeight: 700 }}>Folder ID</div>
                <div style={{ fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace", wordBreak: 'break-all' }}>{account.folder_id}</div>
              </div>
              <div style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ width: 120, fontSize: 10, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif", fontWeight: 700 }}>Profile ID</div>
                <div style={{ fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace", wordBreak: 'break-all' }}>{account.profile_id}</div>
              </div>

              <SharedWith profiles={sharedList} />

              <button
                onClick={() => { setEditingProfile(true); setSelectedFolder(null); setSelectedProfile(null); setSelectedShared(null); setLinkError('') }}
                style={{
                  alignSelf: 'flex-start', padding: '7px 16px', marginTop: 4,
                  background: 'rgba(124,106,255,0.1)', border: '1px solid rgba(124,106,255,0.3)',
                  borderRadius: 6, color: 'var(--accent)', fontSize: 10, fontWeight: 600,
                  fontFamily: "'IBM Plex Mono', monospace", cursor: 'pointer',
                }}
              >Изменить</button>
            </div>
          )}

          {showSelector && (
            <div>
              {hasProfile && (
                <div style={{
                  marginBottom: 14, padding: '9px 13px', borderRadius: 6,
                  background: 'rgba(255,196,69,0.08)', border: '1px solid rgba(255,196,69,0.25)',
                  color: '#ffc445', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.5,
                }}>
                  У ящика уже привязан профиль — выбор нового перезапишет его.
                </div>
              )}

              {/* Секция общих профилей — только если у бренда есть соседи с профилем */}
              {sharedList.length > 0 && (
                <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
                  <div style={tabStyle(source === 'new')} onClick={() => { setSource('new'); setLinkError('') }}>
                    Профиль из Vision
                  </div>
                  <div style={tabStyle(source === 'shared')} onClick={() => { setSource('shared'); setLinkError('') }}>
                    Профиль другого ящика бренда
                  </div>
                </div>
              )}

              {source === 'shared' && sharedList.length > 0 ? (
                <>
                  <div style={sectionLabel}>Выберите профиль соседнего ящика</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {sharedList.map((p) => {
                      const selected = selectedShared?.profile_id === p.profile_id
                        && selectedShared?.folder_id === p.folder_id
                      return (
                        <div
                          key={`${p.folder_id}:${p.profile_id}`}
                          onClick={() => { if (p.can_share) { setSelectedShared(p); setLinkError('') } }}
                          style={{
                            padding: '10px 14px', borderRadius: 8,
                            cursor: p.can_share ? 'pointer' : 'not-allowed',
                            opacity: p.can_share ? 1 : 0.55,
                            background: selected ? 'rgba(124,106,255,0.12)' : 'var(--surface)',
                            border: `1px solid ${selected ? 'rgba(124,106,255,0.3)' : 'var(--border)'}`,
                            transition: 'all 0.15s',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            {(p.accounts ?? []).map((a) => (
                              <span key={a.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                <PlatformBadge platform={a.platform} />
                                <span style={{ fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace", fontWeight: 500 }}>
                                  {accountLabel(a)}
                                </span>
                              </span>
                            ))}
                            {p.is_current && (
                              <span className="badge badge-green" style={{ marginLeft: 'auto' }}>текущий</span>
                            )}
                            {selected && (
                              <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--accent)' }}>✓</span>
                            )}
                          </div>
                          <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace", marginTop: 4, wordBreak: 'break-all' }}>
                            {p.profile_id}
                          </div>
                          {!p.can_share && p.reason && (
                            <div style={{ fontSize: 10, color: 'var(--accent2)', fontFamily: "'IBM Plex Mono', monospace", marginTop: 4 }}>
                              {p.reason}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div style={sectionLabel}>1. Выберите папку</div>
                  {foldersLoading ? (
                    <div style={{ padding: 16, color: 'var(--text-muted)', fontSize: 12, fontFamily: "'IBM Plex Mono', monospace" }}>Загрузка папок…</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 20 }}>
                      {folders.map((f) => (
                        <div
                          key={f.folder_id}
                          onClick={() => handleSelectFolder(f)}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 8, cursor: 'pointer',
                            background: selectedFolder?.folder_id === f.folder_id ? 'rgba(124,106,255,0.12)' : 'var(--surface)',
                            border: `1px solid ${selectedFolder?.folder_id === f.folder_id ? 'rgba(124,106,255,0.3)' : 'var(--border)'}`,
                            transition: 'all 0.15s',
                          }}
                        >
                          <div style={{ width: 24, height: 24, borderRadius: 6, background: f.folder_color || 'var(--surface2)', flexShrink: 0 }} />
                          <span style={{ fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace", fontWeight: 500 }}>{f.folder_name}</span>
                          {selectedFolder?.folder_id === f.folder_id && (
                            <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--accent)' }}>✓</span>
                          )}
                        </div>
                      ))}
                      {folders.length === 0 && !foldersLoading && (
                        <div style={{ padding: 12, color: 'var(--text-muted)', fontSize: 11 }}>Нет доступных папок</div>
                      )}
                    </div>
                  )}

                  {selectedFolder && (
                    <>
                      <div style={sectionLabel}>2. Выберите профиль</div>
                      {profilesLoading ? (
                        <div style={{ padding: 16, color: 'var(--text-muted)', fontSize: 12, fontFamily: "'IBM Plex Mono', monospace" }}>Загрузка профилей…</div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {profiles.map((p) => (
                            <div
                              key={p.profile_id}
                              onClick={() => { setSelectedProfile(p); setLinkError('') }}
                              style={{
                                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 8, cursor: 'pointer',
                                background: selectedProfile?.profile_id === p.profile_id ? 'rgba(124,106,255,0.12)' : 'var(--surface)',
                                border: `1px solid ${selectedProfile?.profile_id === p.profile_id ? 'rgba(124,106,255,0.3)' : 'var(--border)'}`,
                                transition: 'all 0.15s',
                              }}
                            >
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace", fontWeight: 500 }}>{p.profile_name}</div>
                                <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace", marginTop: 2 }}>{p.profile_status}</div>
                              </div>
                              {selectedProfile?.profile_id === p.profile_id && (
                                <span style={{ fontSize: 11, color: 'var(--accent)', flexShrink: 0 }}>✓</span>
                              )}
                            </div>
                          ))}
                          {profiles.length === 0 && !profilesLoading && (
                            <div style={{ padding: 12, color: 'var(--text-muted)', fontSize: 11 }}>Нет профилей в этой папке</div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {brandProfilesLoading && sharedList.length === 0 && (
                <div style={{ marginTop: 12, fontSize: 10, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace" }}>
                  Проверяем профили соседних ящиков…
                </div>
              )}

              {linkError && (
                <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 6, background: 'rgba(255,106,142,0.08)', border: '1px solid rgba(255,106,142,0.25)', color: 'var(--accent2)', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.5 }}>
                  ✕ {linkError}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Закрыть</button>
          {showSelector && source === 'shared' && selectedShared && (
            <button
              onClick={handleShareProfile}
              disabled={linking}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 16px',
                background: 'rgba(124,106,255,0.1)', border: '1px solid rgba(124,106,255,0.3)',
                borderRadius: 6, color: 'var(--accent)', fontSize: 11, fontWeight: 600,
                fontFamily: "'IBM Plex Mono', monospace", cursor: linking ? 'not-allowed' : 'pointer',
              }}
            >
              {linking ? 'Привязка…' : 'Подсадить на этот профиль'}
            </button>
          )}
          {showSelector && source === 'new' && selectedFolder && selectedProfile && (
            <button
              onClick={handleLinkProfile}
              disabled={linking}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 16px',
                background: 'rgba(124,106,255,0.1)', border: '1px solid rgba(124,106,255,0.3)',
                borderRadius: 6, color: 'var(--accent)', fontSize: 11, fontWeight: 600,
                fontFamily: "'IBM Plex Mono', monospace", cursor: linking ? 'not-allowed' : 'pointer',
              }}
            >
              {linking ? 'Привязка…' : 'Привязать профиль к аккаунту'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// Кто ещё сидит на профиле этого ящика. Пустой список — профиль только его.
function SharedWith({ profiles }) {
  const current = (profiles ?? []).find(p => p.is_current)
  const neighbours = current?.accounts ?? []
  if (neighbours.length === 0) return null

  return (
    <div style={{
      padding: '10px 13px', borderRadius: 6,
      background: 'rgba(255,196,69,0.08)', border: '1px solid rgba(255,196,69,0.25)',
      fontSize: 11, fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.6,
    }}>
      <div style={{ color: '#ffc445', marginBottom: 6 }}>
        Профиль общий — запуск и закрытие браузера затронут и эти ящики:
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {neighbours.map((a) => (
          <span key={a.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <PlatformBadge platform={a.platform} />
            <span style={{ color: 'var(--text)' }}>{accountLabel(a)}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

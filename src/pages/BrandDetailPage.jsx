import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { EmptyState, PlatformBadge } from '../components/ui'
import { IconUser, IconBack, IconPlus, IconArrowRight, IconSpinner } from '../components/Icons'
import { fmt, fmtDate, API_BASE, apiErrorText } from '../utils'
import { apiFetch } from '../utils/auth'
import { accountState, ACCOUNT_STATE_LABELS } from '../utils/platform'
import { ModelInfoModal } from '../components/account/ModelInfoModal'
import { UtcTimezoneModal } from '../components/account/UtcTimezoneModal'
import { SocialLinksModal } from '../components/account/SocialLinksModal'
import { PhotoLibraryModal } from '../components/account/PhotoLibraryModal'
import { ModalNewAccount } from '../components/modals/ModalNewAccount'
import { useApp } from '../context/AppContext'

const labelStyle = {
  fontSize: 9, letterSpacing: '1.2px', textTransform: 'uppercase',
  color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif",
  fontWeight: 700, marginBottom: 6,
}

const actionBtn = {
  padding: '7px 12px', fontSize: 10, fontWeight: 600,
  background: 'rgba(124,106,255,0.08)', border: '1px solid rgba(124,106,255,0.25)',
  borderRadius: 8, color: 'var(--accent)',
  fontFamily: "'IBM Plex Mono', monospace", cursor: 'pointer',
  transition: 'background 0.15s', textAlign: 'center',
}

function Cell({ label, children, full }) {
  return (
    <div style={{
      padding: '14px 20px', borderBottom: '1px solid var(--border)',
      gridColumn: full ? '1 / -1' : undefined,
    }}>
      <div style={labelStyle}>{label}</div>
      <div style={{
        fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace",
        lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
      }}>
        {children}
      </div>
    </div>
  )
}

export function BrandDetailPage() {
  const { brandSeg } = useParams()
  const navigate = useNavigate()
  const { isSuperadmin } = useApp()
  const brandId = String(brandSeg ?? '').replace(/^brand_/, '')

  const [brand, setBrand] = useState(null)
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)
  const [error, setError] = useState('')
  const [activeModal, setActiveModal] = useState(null)

  const fetchBrand = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await apiFetch(`${API_BASE}/brand/${parseInt(brandId)}`)
      if (res.ok) setBrand(await res.json())
      else {
        const err = await res.json().catch(() => ({}))
        setError(apiErrorText(err.detail, res.status))
      }
    } catch (e) { setError('Network error: ' + e.message) }
    finally { setLoading(false) }
  }, [brandId])

  // Ящики бренда — из списка брендов: отдельной ручки на один бренд с
  // вложенными ящиками нет, а GET /brand/{id} их не отдаёт.
  const fetchAccounts = useCallback(async () => {
    try {
      const res = await apiFetch(`${API_BASE}/brand/list`)
      if (res.ok) {
        const data = await res.json()
        const found = (Array.isArray(data) ? data : []).find(b => String(b.id) === String(brandId))
        setAccounts(found?.accounts ?? [])
      }
    } catch (e) { console.error(e) }
  }, [brandId])

  useEffect(() => { fetchBrand(); fetchAccounts() }, [fetchBrand, fetchAccounts])

  const handleToggleActive = async () => {
    if (toggling || !brand) return
    const next = !brand.is_active
    setToggling(true); setError('')
    setBrand(prev => ({ ...prev, is_active: next }))
    try {
      const res = await apiFetch(`${API_BASE}/brand/update_active_status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand_id: parseInt(brandId), is_active: next }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        setError(apiErrorText(err.detail, res.status))
        setBrand(prev => ({ ...prev, is_active: !next }))
        return
      }
      // Рубильник бренда меняет effective_active у всех его ящиков.
      fetchAccounts()
    } catch (e) {
      setError('Network error: ' + e.message)
      setBrand(prev => ({ ...prev, is_active: !next }))
    } finally { setToggling(false) }
  }

  if (loading) {
    return (
      <div className="page">
        <div style={{ display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',height:'100%',gap:16,color:'var(--text-muted)',fontSize:12 }}>
          <IconSpinner size={28} /> Loading…
        </div>
      </div>
    )
  }
  if (!brand) {
    return (
      <div className="page">
        <EmptyState icon={<IconUser />} title="Бренд не найден" desc={error || undefined} />
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <div className="page-title-row">
          <div>
            <div className="page-title">{fmt(brand.name)} <span className="entity-tag">brand</span></div>
            <div className="page-subtitle">ID #{fmt(brand.id ?? brandId)} · {brand.account_count ?? accounts.length} ящиков</div>
          </div>
          <button className="btn btn-back" onClick={() => navigate('/accounts')}><IconBack /> Back</button>
        </div>
      </div>

      <div style={{ padding:'32px 40px', flex:1, overflowY:'auto', minHeight:0 }}>
        <div style={{ maxWidth: 860, display:'flex', flexDirection:'column', gap:20 }}>

          {error && <div className="form-error" style={{ fontSize: 12 }}>{error}</div>}

          {/* ── рубильник бренда ── */}
          <div style={{
            background:'var(--surface)', border:'1px solid var(--border)',
            borderRadius:10, padding:'14px 20px',
            display:'flex', alignItems:'center', gap:14, flexWrap:'wrap',
          }}>
            <div>
              <div style={labelStyle}>Бренд</div>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div onClick={handleToggleActive} style={{
                  width:40,height:22,borderRadius:11,cursor: toggling ? 'wait' : 'pointer',
                  background: brand.is_active ? 'rgba(106,255,212,0.25)' : 'var(--surface2)',
                  border: brand.is_active ? '1px solid rgba(106,255,212,0.4)' : '1px solid var(--border)',
                  position:'relative',transition:'all 0.2s',flexShrink:0,opacity: toggling ? 0.6 : 1,
                }}>
                  <div style={{ width:16,height:16,borderRadius:'50%',background: brand.is_active ? 'var(--accent3)' : 'var(--text-muted)',position:'absolute',top:2,left: brand.is_active ? 21 : 2,transition:'all 0.2s' }} />
                </div>
                <span style={{ fontSize:12,color: brand.is_active ? 'var(--accent3)' : 'var(--text-muted)',fontFamily:"'IBM Plex Mono', monospace",fontWeight:600 }}>
                  {brand.is_active ? 'active' : 'inactive'}
                </span>
              </div>
            </div>
            <div style={{ flex:1, minWidth:240, fontSize:10, color:'var(--text-dim)', fontFamily:"'IBM Plex Mono', monospace", lineHeight:1.5 }}>
              Выключённый бренд гасит все свои ящики. Их собственные тумблеры
              при этом не меняются: включив бренд обратно, выключенные точечно
              останутся выключенными.
            </div>
          </div>

          {/* ── редакторы персоны ── */}
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <button style={actionBtn} onClick={() => setActiveModal('modelInfo')}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.15)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.08)'}
            >Информация о модели</button>
            <button style={actionBtn} onClick={() => setActiveModal('utc')}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.15)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.08)'}
            >Часовой пояс</button>
            <button style={actionBtn} onClick={() => setActiveModal('socialLinks')}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.15)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.08)'}
            >Ссылки соцсетей</button>
            <button style={actionBtn} onClick={() => setActiveModal('coffeePhotos')}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.15)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.08)'}
            >Фото для кофе</button>
            <button style={actionBtn} onClick={() => setActiveModal('homePhotos')}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.15)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.08)'}
            >Домашние фото</button>
            <button style={actionBtn} onClick={() => setActiveModal('linkPhotos')}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.15)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.08)'}
            >Фото для ссылок</button>
            {/* Чаты всех ящиков бренда разом — смешанный по площадкам список */}
            <button style={actionBtn} onClick={() => navigate(`/threads?brand_id=${brandId}`)}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.15)'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(124,106,255,0.08)'}
            >Чаты бренда →</button>
          </div>

          {/* ── поля бренда ── */}
          <div style={{
            display:'grid', gridTemplateColumns:'1fr 1fr',
            background:'var(--surface)', border:'1px solid var(--border)',
            borderRadius:10, overflow:'hidden',
          }}>
            <Cell label="Создан" full>{fmtDate(brand.created_at)}</Cell>
          </div>

          {/* ── ящики бренда ── */}
          <div style={{
            background:'var(--surface)', border:'1px solid var(--border)',
            borderRadius:10, overflow:'hidden',
          }}>
            <div style={{
              display:'flex', alignItems:'center', gap:10,
              padding:'10px 20px', background:'var(--surface2)',
              borderBottom:'1px solid var(--border)',
            }}>
              <span style={{
                fontSize:10, fontWeight:700, letterSpacing:'1.2px',
                textTransform:'uppercase', color:'var(--text)', fontFamily:"'Syne', sans-serif",
                flex:1,
              }}>
                Ящики
              </span>
              {/* Заводить ящики может только суперадмин; бренд берётся отсюда. */}
              {isSuperadmin && (
                <button className="btn btn-primary" onClick={() => setActiveModal('newAccount')}>
                  <IconPlus /> New Account
                </button>
              )}
            </div>
            {accounts.length === 0 ? (
              <div style={{ padding:20, textAlign:'center', fontSize:12, color:'var(--text-muted)', fontFamily:"'IBM Plex Mono', monospace" }}>
                Ящиков пока нет
              </div>
            ) : (
              <table>
                <tbody>
                  {accounts.map((acc) => (
                    <tr key={acc.id} onClick={() => navigate(`/accounts/account_${acc.id}`)}>
                      <td style={{ width:50 }}><PlatformBadge platform={acc.platform} /></td>
                      <td><span className="cell-id">#{fmt(acc.id)}</span></td>
                      <td>
                        <span className="cell-text">{fmt(acc.username)}</span>
                        {acc.view_name && <span className="cell-sub" style={{ display:'block' }}>{acc.view_name}</span>}
                      </td>
                      <td>
                        {(() => {
                          const st = ACCOUNT_STATE_LABELS[accountState({ ...acc, brand_is_active: brand.is_active })]
                          return <span className={st.cls}>{st.label}</span>
                        })()}
                      </td>
                      <td>{acc.thread_count ?? 0}</td>
                      <td>{acc.has_unread ? <span className="badge badge-red">unread</span> : <span className="badge badge-green">✓ clear</span>}</td>
                      <td className="arrow-cell"><IconArrowRight /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {activeModal === 'modelInfo' && (
        <ModelInfoModal brand={brand} brandId={brandId} onClose={() => setActiveModal(null)} onSaved={fetchBrand} />
      )}
      {activeModal === 'utc' && (
        <UtcTimezoneModal brand={brand} brandId={brandId} onClose={() => setActiveModal(null)} onSaved={fetchBrand} />
      )}
      {activeModal === 'socialLinks' && (
        <SocialLinksModal brandId={brandId} onClose={() => setActiveModal(null)} onSaved={fetchBrand} />
      )}
      {activeModal === 'coffeePhotos' && (
        <PhotoLibraryModal title="Фото для кофе" brandId={brandId} marker="before" purpose="before" onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'homePhotos' && (
        <PhotoLibraryModal title="Домашние фото" brandId={brandId} marker="home_photo" purpose="home_photo" onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'newAccount' && (
        <ModalNewAccount
          brandId={brandId}
          brandName={brand.name}
          onClose={() => setActiveModal(null)}
          onCreated={() => {
            setActiveModal(null)
            fetchBrand()
            fetchAccounts()
            window.dispatchEvent(new CustomEvent('app:account-created'))
          }}
        />
      )}
      {activeModal === 'linkPhotos' && (
        <PhotoLibraryModal title="Фото для ссылок" brandId={brandId} marker="links" purpose="links" onClose={() => setActiveModal(null)} />
      )}
    </div>
  )
}

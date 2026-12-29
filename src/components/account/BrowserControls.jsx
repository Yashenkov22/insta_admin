import { useState } from 'react'
import { API_BASE } from '../../utils'
import { apiFetch } from '../../utils/auth'
import { accountLabel } from '../../utils/brandProfiles'
import { PlatformBadge } from '../ui'

// sharedWith — соседние ящики на том же профиле Vision. Ручки запуска и
// остановки принимают account_id, но действуют на весь профиль: «закрыть»
// гасит браузер и соседу, «запустить» закрывает все вкладки, кроме первой.
export function BrowserControls({ accountId, hasProfile, sharedWith = [] }) {
  const [browserStarting, setBrowserStarting] = useState(false)
  const [browserStopping, setBrowserStopping] = useState(false)
  const [browserStatus, setBrowserStatus] = useState(null)

  const handleStart = async () => {
    setBrowserStarting(true); setBrowserStatus(null)
    try {
      const res = await apiFetch(`${API_BASE}/utils/try_start_vision_profile?account_id=${parseInt(accountId)}`)
      if (res.ok) setBrowserStatus('started')
      else { setBrowserStatus('error'); console.warn('[browser] start error') }
    } catch { setBrowserStatus('error') }
    finally { setBrowserStarting(false) }
  }

  const handleStop = async () => {
    setBrowserStopping(true); setBrowserStatus(null)
    try {
      const res = await apiFetch(`${API_BASE}/utils/try_stop_vision_profile?account_id=${parseInt(accountId)}`)
      if (res.ok) setBrowserStatus('stopped')
      else setBrowserStatus('error_stop')
    } catch { setBrowserStatus('error_stop') }
    finally { setBrowserStopping(false) }
  }

  const btnBase = {
    width: '100%', padding: '7px 12px', borderRadius: 8,
    fontSize: 10, fontWeight: 600, fontFamily: "'IBM Plex Mono', monospace",
    transition: 'background 0.15s', textAlign: 'center',
    opacity: !hasProfile ? 0.4 : 1,
  }

  return (
    <>
      {hasProfile && sharedWith.length > 0 && (
        <div style={{
          padding: '8px 11px', borderRadius: 8,
          background: 'rgba(255,196,69,0.08)', border: '1px solid rgba(255,196,69,0.25)',
          fontSize: 10, fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.5,
        }}>
          <div style={{ color: '#ffc445', marginBottom: 5 }}>
            Профиль общий: запуск и закрытие затронут и эти ящики
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {sharedWith.map((a) => (
              <span key={a.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <PlatformBadge platform={a.platform} />
                <span style={{ color: 'var(--text)' }}>{accountLabel(a)}</span>
              </span>
            ))}
          </div>
        </div>
      )}
      <button
        onClick={handleStart}
        disabled={browserStarting || !hasProfile}
        style={{
          ...btnBase,
          background: 'rgba(106,255,212,0.08)', border: '1px solid rgba(106,255,212,0.25)',
          color: 'var(--accent3)',
          cursor: browserStarting || !hasProfile ? 'not-allowed' : 'pointer',
        }}
      >
        {browserStarting ? 'Запуск…' : 'Запустить браузер'}
      </button>
      <button
        onClick={handleStop}
        disabled={browserStopping || !hasProfile}
        style={{
          ...btnBase,
          background: 'rgba(255,106,142,0.08)', border: '1px solid rgba(255,106,142,0.25)',
          color: 'var(--accent2)',
          cursor: browserStopping || !hasProfile ? 'not-allowed' : 'pointer',
        }}
      >
        {browserStopping ? 'Закрытие…' : 'Закрыть браузер'}
      </button>
      {browserStatus === 'started' && <span style={{ fontSize: 10, color: 'var(--accent3)', fontFamily: "'IBM Plex Mono', monospace", textAlign: 'center' }}>✓ Браузер запущен</span>}
      {browserStatus === 'stopped' && <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace", textAlign: 'center' }}>✓ Браузер закрыт</span>}
      {browserStatus === 'error' && <span style={{ fontSize: 10, color: 'var(--accent2)', fontFamily: "'IBM Plex Mono', monospace", textAlign: 'center' }}>✕ Ошибка запуска</span>}
      {browserStatus === 'error_stop' && <span style={{ fontSize: 10, color: 'var(--accent2)', fontFamily: "'IBM Plex Mono', monospace", textAlign: 'center' }}>✕ Ошибка закрытия</span>}
    </>
  )
}

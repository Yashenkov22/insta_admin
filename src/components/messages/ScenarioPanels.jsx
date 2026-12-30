// Bodies of the scenario tabs plus the small pieces the shell shares with them.
import { useState, useEffect } from 'react'
import { fmt, fmtDate } from '../../utils'
import { scenarioStatusStyle } from '../../utils/scenarios'
import { COFFEE_STEP_LOG_STYLES, stepNumber } from '../../utils/coffee'
import { fmtTimeShort, isSilenceOver } from '../../utils/link'
import { IconCheck } from '../Icons'

export const labelStyle = {
  fontSize: 9, letterSpacing: '1.2px', textTransform: 'uppercase',
  color: 'var(--text-dim)', fontFamily: "'Syne', sans-serif",
  fontWeight: 700, marginBottom: 8,
}

export function ActionButton({ label, loadingLabel, loading, disabled, onClick, color, bg, border }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 16px',
        background: bg, border: `1px solid ${border}`,
        borderRadius: 6, color, fontSize: 11, fontWeight: 600,
        fontFamily: "'IBM Plex Mono', monospace",
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {loading && <span className="modal-spinner" />}
      {loading ? (loadingLabel ?? '…') : label}
    </button>
  )
}

export function StatusPill({ status, icon }) {
  const s = scenarioStatusStyle(status)
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '3px 10px', borderRadius: 100,
      background: s?.bg ?? 'var(--surface2)',
      border: `1px solid ${s?.border ?? 'var(--border)'}`,
      color: s?.color ?? 'var(--text-muted)',
    }}>
      {icon && <span style={{ width: 12, height: 12 }}>{icon}</span>}
      <span style={{
        fontSize: 10, fontWeight: 700, letterSpacing: '0.6px',
        textTransform: 'uppercase', fontFamily: "'Syne', sans-serif",
      }}>{status}</span>
    </span>
  )
}

export function Metric({ label, value, color }) {
  return (
    <div>
      <div style={labelStyle}>{label}</div>
      <div style={{
        fontSize: 15, fontWeight: 700, fontFamily: "'IBM Plex Mono', monospace",
        color: color ?? 'var(--text)',
      }}>{value}</div>
    </div>
  )
}

// An ordered list of urls — the order is the order of lines in the message.
export function SocialLinks({ links }) {
  const list = Array.isArray(links) ? links : []
  if (list.length === 0) {
    return <div style={{ fontSize: 11, color: 'var(--accent2)', fontFamily: "'IBM Plex Mono', monospace" }}>ссылки не заполнены</div>
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {list.map((url, i) => (
        <div key={`${i}-${url}`} style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 11, fontFamily: "'IBM Plex Mono', monospace" }}>
          <span style={{ color: 'var(--text-dim)', flexShrink: 0, fontSize: 9, fontWeight: 700 }}>{i + 1}.</span>
          <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', overflowWrap: 'anywhere' }}>{url}</a>
        </div>
      ))}
    </div>
  )
}

// ─── COFFEE ─────────────────────────────────────────────────────────────────
function StepLogRow({ stepKey, log, isCurrent }) {
  const s = COFFEE_STEP_LOG_STYLES[log?.status]
  return (
    <div style={{
      padding: '10px 12px', borderRadius: 8,
      background: isCurrent ? 'rgba(124,106,255,0.07)' : 'var(--bg)',
      border: `1px solid ${isCurrent ? 'rgba(124,106,255,0.35)' : 'var(--border)'}`,
      display: 'flex', flexDirection: 'column', gap: 6,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace" }}>
          {stepKey}
        </span>
        {isCurrent && (
          <span style={{
            fontSize: 8, padding: '1px 6px', borderRadius: 4,
            background: 'rgba(124,106,255,0.12)', border: '1px solid rgba(124,106,255,0.3)',
            color: 'var(--accent)', fontWeight: 700, fontFamily: "'Syne', sans-serif",
            letterSpacing: '0.5px', textTransform: 'uppercase',
          }}>current</span>
        )}
        <span style={{ flex: 1 }} />
        <span style={{
          fontSize: 9, padding: '1px 8px', borderRadius: 4,
          background: s?.bg ?? 'var(--surface2)',
          border: `1px solid ${s?.border ?? 'var(--border)'}`,
          color: s?.color ?? 'var(--text-muted)',
          fontWeight: 700, fontFamily: "'Syne', sans-serif",
          letterSpacing: '0.5px', textTransform: 'uppercase',
        }}>
          {log?.status ?? '—'}
        </span>
      </div>
      <div style={{
        fontSize: 11, color: log?.result ? 'var(--text-muted)' : 'var(--text-dim)',
        fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.65,
        whiteSpace: 'pre-wrap', wordBreak: 'break-word',
      }}>
        {log?.result || '—'}
      </div>
    </div>
  )
}

export function CoffeePanel({ state }) {
  const logEntries = Object.entries(state?.logs ?? {})
    .sort(([a], [b]) => stepNumber(a) - stepNumber(b))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16 }}>
        <Metric label="Current step" value={state.current_step ?? '—'} />
        <Metric
          label="Scenario step"
          value={state.is_scenario_step ? 'да' : 'нет'}
          color={state.is_scenario_step ? 'var(--accent3)' : 'var(--text-muted)'}
        />
      </div>

      <div>
        <div style={labelStyle}>Logs</div>
        {logEntries.length === 0 ? (
          <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: "'IBM Plex Mono', monospace" }}>
            Логов нет
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {logEntries.map(([stepKey, log]) => (
              <StepLogRow
                key={stepKey}
                stepKey={stepKey}
                log={log}
                isCurrent={stepNumber(stepKey) === Number(state.current_step)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── LINK ───────────────────────────────────────────────────────────────────
export function LinkPanel({ state, editable, onOpenMessage, onSaveThreshold, savingThreshold }) {
  const [showEdit, setShowEdit] = useState(false)
  const [value, setValue] = useState(String(state?.messages_until_action ?? ''))

  // Фаза выдержки: порог взят, сценарий ждёт не сообщений, а времени.
  const waiting = state?.status === 'waiting'

  // Пересчёт раз в минуту — только чтобы «уйдёт около 15:48» сменилось на
  // «вот-вот отправится». Посекундный отсчёт рисовать нельзя: у будильника
  // допуск в 10 минут.
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!waiting) return
    const id = setInterval(() => setTick(t => t + 1), 60000)
    return () => clearInterval(id)
  }, [waiting])

  const silenceOver = waiting && isSilenceOver(state?.silence_until)
  const overshoot = waiting
    && state?.current_message_count != null
    && state?.target_message_count != null
    && state.current_message_count > state.target_message_count

  useEffect(() => {
    setValue(String(state?.messages_until_action ?? ''))
  }, [state?.messages_until_action])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 16,
        padding: '14px 16px', borderRadius: 8,
        background: 'var(--bg)', border: '1px solid var(--border)',
      }}>
        <Metric label="Сейчас в чате" value={state.current_message_count ?? '—'} />
        <Metric label="Сработает на" value={state.target_message_count ?? '—'} color="var(--accent)" />
        {waiting ? (
          <Metric
            label="Отправка"
            value={silenceOver ? 'вот-вот' : `~${fmtTimeShort(state.silence_until)}`}
            color="#ff9f45"
          />
        ) : (
          // messages_left у waiting, completed и cancelled приходит null —
          // «осталось 0» там рисовать нельзя, сценарий уже не считает сообщения.
          <Metric
            label="Осталось"
            value={state.messages_left ?? '—'}
            color={state.messages_left === 0 ? 'var(--accent3)' : undefined}
          />
        )}
      </div>

      {waiting && (
        <div style={{
          padding: '10px 12px', borderRadius: 8,
          background: 'rgba(255,159,69,0.07)', border: '1px solid rgba(255,159,69,0.3)',
          fontSize: 11, color: '#ff9f45',
          fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.6,
        }}>
          {silenceOver ? (
            <>Выдержка кончилась — сообщение со ссылками уйдёт в ближайшие минуты.</>
          ) : (
            <>
              Порог взят, сценарий выдерживает паузу: сообщение уйдёт около{' '}
              <strong>{fmtTimeShort(state.silence_until)}</strong> (допуск до 10 минут).
            </>
          )}
          <div style={{ color: 'var(--text-muted)', marginTop: 6 }}>
            До этого момента бот в чате не отвечает вообще — ни на текст, ни на фото.
            Это смысл фазы, а не сбой. Снять выдержку из интерфейса нельзя.
          </div>
          {overshoot && (
            <div style={{ color: 'var(--text-muted)', marginTop: 6 }}>
              Собеседник продолжает писать, поэтому счётчик сообщений обогнал цель —
              так и должно быть.
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16 }}>
        <Metric label="Старт на сообщении" value={state.start_message_count ?? '—'} />
        <Metric label="Через сообщений" value={state.messages_until_action ?? '—'} />
      </div>

      {/* Остаётся и после отправки: видно, сколько сценарий выдерживал. */}
      {state.silence_started_at && (
        <div>
          <div style={labelStyle}>Выдержка</div>
          <div style={{ fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.6 }}>
            с {fmtDate(state.silence_started_at)}
            {state.silence_until ? ` до ${fmtDate(state.silence_until)}` : ''}
          </div>
        </div>
      )}

      {state.completed_at && (
        <div>
          <div style={labelStyle}>Завершён</div>
          <div style={{ fontSize: 12, color: 'var(--text)', fontFamily: "'IBM Plex Mono', monospace" }}>
            {fmtDate(state.completed_at)}
          </div>
        </div>
      )}

      {Array.isArray(state.sent_links) && state.sent_links.length > 0 && (
        <div>
          <div style={labelStyle}>Отправленные ссылки</div>
          <SocialLinks links={state.sent_links} />
        </div>
      )}

      {state.sent_message_id != null && (
        <div>
          <button className="btn btn-ghost" onClick={() => onOpenMessage(state.sent_message_id)}>
            Открыть отправленное сообщение #{fmt(state.sent_message_id)}
          </button>
        </div>
      )}

      {/* Правка порога идёт через /scenario/edit и не трогает
          /scenario/defaults: там теперь константа, но и дёргать её незачем. */}
      {editable && (
        showEdit ? (
          <div style={{
            padding: '14px 16px', borderRadius: 8,
            background: 'var(--bg)', border: '1px solid var(--border)',
            display: 'flex', flexDirection: 'column', gap: 12,
            animation: 'fadeIn 0.2s ease',
          }}>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <div style={{ ...labelStyle, marginBottom: 0, flex: 1 }}>Изменить порог</div>
              <button className="modal-close" onClick={() => setShowEdit(false)}>✕</button>
            </div>
            <input
              type="number"
              min="1" max="1000" step="1"
              className="form-input"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoFocus
            />
            <div style={{ fontSize: 10, color: 'var(--text-dim)', fontFamily: "'IBM Plex Mono', monospace", lineHeight: 1.6 }}>
              Отсчёт идёт от старта сценария (сообщение {state.start_message_count}), а не от
              текущего момента: новая цель будет{' '}
              {state.start_message_count != null && Number.isInteger(parseInt(value))
                ? state.start_message_count + parseInt(value)
                : '—'}.
            </div>
            <div>
              <ActionButton
                label="Сохранить"
                loadingLabel="Сохранение…"
                loading={savingThreshold}
                disabled={savingThreshold}
                onClick={() => onSaveThreshold(parseInt(value), () => setShowEdit(false))}
                color="var(--accent)"
                bg="rgba(124,106,255,0.1)"
                border="rgba(124,106,255,0.3)"
              />
            </div>
          </div>
        ) : (
          <div>
            <button className="btn btn-ghost" onClick={() => setShowEdit(true)}>
              <IconCheck /> Изменить порог
            </button>
          </div>
        )
      )}
    </div>
  )
}

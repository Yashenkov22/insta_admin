import { fmtDate, getAttachments, isStuckModerated } from '../../utils'
import { ModBadge } from '../ui'
import { IconArrowRight } from '../Icons'

function AttachmentBlock({ att }) {
  if (!att?.media_url) return null
  if (att.media_type === 'photo') {
    return (
      <div style={{ marginTop: 6 }}>
        <img src={att.media_url} alt="photo" style={{
          maxWidth: 260, maxHeight: 260, borderRadius: 10, display: 'block',
        }} />
      </div>
    )
  }
  return (
    <div style={{ marginTop: 6 }}>
      <span style={{
        display: 'inline-flex', alignItems: 'center',
        padding: '3px 10px', borderRadius: 6,
        background: 'rgba(255,255,255,0.15)',
        border: '1px solid rgba(255,255,255,0.2)',
        color: '#fff', fontSize: 9, fontWeight: 700,
        fontFamily: "'Syne', sans-serif", letterSpacing: '0.5px', textTransform: 'uppercase',
      }}>
        {['text','photo','video','audio'].includes(att.media_type) ? att.media_type : 'undefined type'}
      </span>
    </div>
  )
}

export function MessageBubble({ msg, index, onDetail, onDelete, onTranslate, onMoveToInput }) {
  const isBot = msg.role === 'assistant'
  const canDelete = isBot && (msg.modStatus === 'pending' || msg.modStatus == null || msg.modStatus === 'rejected' || msg.retry_send_count >= 3)
  const isPending = isBot && (msg.modStatus === 'pending' || msg.modStatus == null)
  // Stuck in moderated: nothing will move it without the operator.
  const stuck = isStuckModerated(msg)
  const attachments = getAttachments(msg)
  const canTranslate = !!msg.content && msg.role !== 'system'
  const showRetry = isBot && msg.modStatus === 'moderated' && msg.retry_send_count != null

  return (
    <div className={`msg-bubble role-${msg.role}`} data-msg-id={msg.id}>
      {/* Meta line */}
      <div className="msg-meta">
        <span className="msg-role-label">{msg.role}</span>
        <span className="msg-id-small">#{msg.id}</span>
        {isBot && <ModBadge status={msg.modStatus ?? 'pending'} />}
        {stuck && (
          <span
            title="Отправка началась, но сообщение так и не ушло — вероятно, Instagram отклонил загрузку вложения. Повторите вручную."
            style={{
              fontSize: 8, padding: '1px 6px', borderRadius: 4,
              background: 'rgba(255,196,69,0.12)', border: '1px solid rgba(255,196,69,0.35)',
              color: '#ffc445', fontWeight: 700, fontFamily: "'Syne', sans-serif",
              letterSpacing: '0.5px', textTransform: 'uppercase',
            }}
          >не ушло</span>
        )}
      </div>

      {/* Bubble */}
      <div className="msg-bubble-inner">
        <div className="msg-content">
          <div className="msg-text" dangerouslySetInnerHTML={{
            __html: (msg.content || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>'),
          }} />
          {attachments.map((att, i) => (
            <AttachmentBlock key={i} att={att} />
          ))}
          <div className="msg-timestamp">
            {fmtDate(msg.ts)}
            {msg.edited && <span className="msg-edited-badge">edited</span>}
          </div>
          {showRetry && (
            <div style={{
              fontSize: 9, marginTop: 4,
              color: msg.retry_send_count >= 3 ? 'var(--accent2)' : 'rgba(255,255,255,0.5)',
              fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600,
            }}>
              {msg.retry_send_count} попыток из 3
            </div>
          )}
        </div>
      </div>

      {/* Actions — outside bubble, appear on hover */}
      <div className="msg-actions">
        <button className="mod-action-btn btn-confirm" onClick={() => onDetail(msg.id)}>
          <IconArrowRight /> Detail
        </button>
        {(isPending || stuck) && onMoveToInput && msg.content && (
          <button className="mod-action-btn" onClick={() => onMoveToInput(msg)}
            style={{ color: '#ffc445', border: '1px solid rgba(255,196,69,0.3)', background: 'rgba(255,196,69,0.06)' }}>
            {stuck ? 'Отправить ещё раз' : 'Move to input'}
          </button>
        )}
        {canTranslate && onTranslate && (
          <button className="mod-action-btn" onClick={() => onTranslate(msg.id)}
            style={{ color: '#5b9aff', border: '1px solid rgba(91,154,255,0.3)', background: 'rgba(91,154,255,0.06)' }}>
            Перевод
          </button>
        )}
        {canDelete && onDelete && (
          <button className="mod-action-btn" onClick={() => onDelete(msg.id)}
            style={{ color: 'var(--accent2)', border: '1px solid rgba(255,106,142,0.3)', background: 'rgba(255,106,142,0.06)' }}>
            Удалить
          </button>
        )}
      </div>
    </div>
  )
}

export { getAttachments, AttachmentBlock }

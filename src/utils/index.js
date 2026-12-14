export const API_BASE  = '/api'
export const PAGE_SIZE = 20

export const fmt = (s) => String(s ?? '—')

export const parseTs = (ts) => {
  if (!ts) return 0
  const m = String(ts).match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  if (m) return new Date(`${m[1]}-${m[3]}-${m[2]}T${m[4]}:${m[5]}:00Z`).getTime() || 0
  const d = new Date(ts)
  return isNaN(d.getTime()) ? 0 : d.getTime()
}

export const nowTs = () => {
  const d = new Date()
  return (
    `${d.getFullYear()}-` +
    `${String(d.getMonth() + 1).padStart(2, '0')}-` +
    `${String(d.getDate()).padStart(2, '0')} ` +
    `${String(d.getHours()).padStart(2, '0')}:` +
    `${String(d.getMinutes()).padStart(2, '0')}`
  )
}

// Format any datetime string/object to user's local timezone
// ALL backend times are UTC — this converts to browser's local timezone
export const fmtDate = (value) => {
  if (!value) return '—'
  try {
    const str = String(value).trim()
    if (!str) return '—'

    // Backend always returns "YYYY-DD-MM HH:MM" — day before month
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
    if (match) {
      const [, year, day, month, hours, minutes] = match
      const iso = `${year}-${month}-${day}T${hours}:${minutes}:00Z`
      const d = new Date(iso)
      if (!isNaN(d.getTime())) {
        const dd = String(d.getDate()).padStart(2, '0')
        const months = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря']
        const mon = months[d.getMonth()]
        const yyyy = d.getFullYear()
        const hh = String(d.getHours()).padStart(2, '0')
        const mm = String(d.getMinutes()).padStart(2, '0')
        return `${dd} ${mon} ${yyyy}, ${hh}:${mm}`
      }
    }

    // ISO format (created_at, updated_at with T and Z)
    const d = new Date(str)
    if (!isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0')
      const months = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря']
      const mon = months[d.getMonth()]
      const yyyy = d.getFullYear()
      const hh = String(d.getHours()).padStart(2, '0')
      const mm = String(d.getMinutes()).padStart(2, '0')
      return `${dd} ${mon} ${yyyy}, ${hh}:${mm}`
    }

    return str
  } catch {
    return String(value)
  }
}

// Backend's ThreadSchema spells it `proccess_block`; the UI uses `process_block`.
export const normalizeThread = (t) => ({
  ...t,
  process_block: t?.proccess_block ?? t?.process_block ?? false,
})

// `detail` of a 4xx is a ready-to-show string for business errors, but an
// array of pydantic objects when the body failed schema validation (the
// backend's global handler turns 422 into 400). Never print it blindly.
export const apiErrorText = (detail, status) => {
  if (typeof detail === 'string' && detail) return detail
  if (Array.isArray(detail)) {
    const msgs = detail
      .map(d => d?.msg)
      .filter(Boolean)
      .join('; ')
    return msgs || `Запрос не прошёл проверку (${status ?? 400})`
  }
  return `Error ${status ?? ''}`.trim()
}

// Media paths: scenario-sent messages carry a relative path ("media/x.JPG"),
// admin-sent ones a full URL. A relative src would resolve against the current
// route (/accounts/account_7/threads/media/…), so anchor it at the root —
// nginx serves /media/.
export const mediaUrl = (url) => {
  if (!url) return url
  const s = String(url)
  if (/^(https?:)?\/\//i.test(s) || s.startsWith('/')) return s
  return `/${s.replace(/^\.?\//, '')}`
}

// `attachment` reaches the client in four shapes: null, a bare object (coffee
// and link scenario events), an array of one (the create endpoint), and under
// `attachments` in thread detail. Callers map over the result, so an object
// would throw and take the whole page down.
export const getAttachments = (msg) => {
  const raw = msg?.attachments ?? msg?.attachment
  if (!raw) return []
  const list = Array.isArray(raw) ? raw : [raw]
  return list
    .filter(Boolean)
    .map(att => ({ ...att, media_url: mediaUrl(att.media_url) }))
}

// A bot message that started sending sits in `moderated` until it goes out.
// When Instagram rejects the attachment upload the send is cancelled and no
// further event ever arrives — the message just stays there, and
// `retry_send_count` does not grow, because the task is not repeated.
// There is no flag for it, so treat a long-moderated message as stuck: a real
// send resolves in seconds.
export const STUCK_MODERATED_AFTER_MS = 10 * 60 * 1000

export const isStuckModerated = (msg) => {
  if (msg?.role !== 'assistant' || msg?.modStatus !== 'moderated') return false
  const ts = parseTs(msg.ts)
  return ts > 0 && Date.now() - ts > STUCK_MODERATED_AFTER_MS
}

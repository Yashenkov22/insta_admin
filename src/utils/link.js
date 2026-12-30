import { COFFEE_STATUS_STYLES } from './coffee'

// Link scenario statuses. 'waiting' is the silence phase: the threshold is
// taken, nothing is sent yet, and the bot stays quiet in the chat for 4–8
// hours. Keep it in the list — a status missing here gets no style, and the
// badge would silently disappear from the thread cards.
export const LINK_STATUS_LIST = ['active', 'waiting', 'in pause', 'completed', 'cancelled']

export const LINK_STATUS_STYLES = Object.fromEntries(
  LINK_STATUS_LIST.map(s => [s, COFFEE_STATUS_STYLES[s]])
)

export const linkStyle = (thread) =>
  LINK_STATUS_STYLES[thread?.link_state?.status] ?? null

// A terminal scenario frees the chat for the other kind.
export const isTerminalStatus = (status) =>
  status === 'completed' || status === 'cancelled'

// social_media_links is a plain ordered list of urls — no network names are
// stored or sent anywhere. The backend rejects more than this many.
export const MAX_SOCIAL_LINKS = 20

export const isHttpUrl = (v) => /^https?:\/\//i.test(String(v).trim())

// ─── фаза выдержки ──────────────────────────────────────────────────────────
// silence_until — ориентир, а не дедлайн: будильник на бэкенде ходит раз в 10
// минут, поэтому отправка случится в промежутке [silence_until, +10 минут].
// Посекундный отсчёт здесь врал бы, а «просрочено» пугало бы зря.
export const SILENCE_TOLERANCE_MS = 10 * 60 * 1000

// Короткое местное время, 'HH:MM'. Бэкенд отдаёт UTC с таймзоной.
export const fmtTimeShort = (value) => {
  if (!value) return '—'
  const d = new Date(String(value))
  if (isNaN(d.getTime())) return '—'
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// Срок вышел — сообщение уйдёт в ближайшие минуты. Пустая дата считается
// истекшей: так же её трактует и бэкенд (LinkStateSchema.silence_is_over).
export const isSilenceOver = (silenceUntil) => {
  if (!silenceUntil) return true
  const t = new Date(String(silenceUntil)).getTime()
  return isNaN(t) ? true : Date.now() >= t
}

// Подпись для карточки чата и списка: «выдержка · 15:48».
export const silenceLabel = (linkState) => {
  if (linkState?.status !== 'waiting') return null
  return isSilenceOver(linkState.silence_until)
    ? 'выдержка · вот-вот'
    : `выдержка · ${fmtTimeShort(linkState.silence_until)}`
}

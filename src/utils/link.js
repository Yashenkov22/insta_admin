import { COFFEE_STATUS_STYLES } from './coffee'

// Link scenario statuses (same four as coffee, minus 'preparing'), so the
// colors stay identical to the coffee label.
export const LINK_STATUS_LIST = ['active', 'in pause', 'completed', 'cancelled']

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

export const TRIGGER_LABELS = {
  message_count: 'накопился порог сообщений',
  user_request: 'собеседник попросил сам',
}

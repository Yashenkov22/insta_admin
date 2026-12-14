import { COFFEE_STATUS_STYLES } from './coffee'

// One scenario per chat. Everything but the two terminal statuses occupies it.
export const isTerminalStatus = (status) =>
  status === 'completed' || status === 'cancelled'

// The palette covers every status of every kind (coffee adds 'preparing'
// and 'moderating'), so one lookup serves all tabs.
export const scenarioStatusStyle = (status) => COFFEE_STATUS_STYLES[status] ?? null

// Thread objects carry one field per kind: coffee_state, link_state, …
export const stateKey = (kind) => `${kind}_state`

export const stateOf = (thread, kind) => thread?.[stateKey(kind)] ?? null

// Registry-free scan over the thread's `<kind>_state` fields: finds the
// scenario that currently occupies the chat, so the info bar needs no
// knowledge of which kinds exist.
export const activeScenario = (thread) => {
  for (const [key, value] of Object.entries(thread ?? {})) {
    if (!key.endsWith('_state') || !value?.status) continue
    if (!isTerminalStatus(value.status)) return { kind: key.slice(0, -'_state'.length), state: value }
  }
  return null
}

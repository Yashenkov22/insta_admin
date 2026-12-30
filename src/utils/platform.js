// Платформа ящика: accounts.platform (PlatformEnum на бэкенде).
export const PLATFORMS = [
  { value: 'instagram', label: 'Instagram', short: 'IG',
    color: '#e1489b', bg: 'rgba(225,72,155,0.12)', border: 'rgba(225,72,155,0.35)' },
  { value: 'facebook',  label: 'Facebook',  short: 'FB',
    color: '#5b9aff', bg: 'rgba(91,154,255,0.12)', border: 'rgba(91,154,255,0.35)' },
]

export const platformStyle = (platform) =>
  PLATFORMS.find(p => p.value === platform) ?? null

// Ящик работает, только когда включены и он сам, и его бренд. Бэкенд отдаёт
// готовый effective_active именно чтобы это «и» не считали на клиенте; здесь
// лишь запасной вариант для ответов без поля.
export const isEffectiveActive = (account) =>
  account?.effective_active ?? (!!account?.is_active && (account?.brand_is_active ?? true))

// Три разных состояния, а не два: погашенный брендом ящик чинится другим
// тумблером, чем выключенный точечно.
export const accountState = (account) => {
  if (isEffectiveActive(account)) return 'active'
  if (account?.is_active && account?.brand_is_active === false) return 'brand-off'
  return 'inactive'
}

export const ACCOUNT_STATE_LABELS = {
  'active':    { label: '● active',        cls: 'badge badge-green' },
  'brand-off': { label: '◐ бренд выключен', cls: 'badge badge-yellow' },
  'inactive':  { label: '● inactive',      cls: 'badge badge-red' },
}

// ─── Окантовка карточки чата ────────────────────────────────────────────────
// Площадка чата приходит в списках как thread.platform_type (с самого треда:
// он переживает удаление ящика, поэтому выводить её из account_id нельзя).
//
// Градиент не ложится в border-color, поэтому рисуем его фоном под прозрачной
// рамкой: нижний слой — сам градиент по border-box, верхние — фон карточки по
// padding-box.
export const PLATFORM_GRADIENTS = {
  instagram: 'linear-gradient(135deg, #F58529, #DD2A7B, #8134AF)',
  // Чистый белый из фирменного градиента пропадает на светлой теме, где
  // --surface тоже белый: светлый край взят на тон глубже.
  facebook: 'linear-gradient(135deg, #1877F2, #A8CCFF)',
}

export const platformGradient = (platform) => PLATFORM_GRADIENTS[platform] ?? null

// bg может быть полупрозрачным (карточка в process_block), поэтому под него
// подкладывается непрозрачный --surface — иначе градиент просвечивал бы
// внутрь карточки, а не только по рамке.
//
// Неизвестная площадка — обычная рамка, а не ошибка: третья площадка не
// должна требовать синхронного релиза фронта и бэкенда.
export const platformCardStyle = (platform, bg, fallbackBorder) => {
  const gradient = platformGradient(platform)
  if (!gradient) return { background: bg, border: `1px solid ${fallbackBorder}` }
  return {
    border: '2px solid transparent',
    backgroundImage:
      `linear-gradient(${bg}, ${bg}),` +
      ' linear-gradient(var(--surface), var(--surface)),' +
      ` ${gradient}`,
    backgroundOrigin: 'border-box',
    backgroundClip: 'padding-box, padding-box, border-box',
  }
}

// ─── Фильтр списков чатов по площадке ───────────────────────────────────────
// Фильтруем на клиенте, как и остальные фильтры досок (coffee, аккаунт,
// гость): обе ручки списков уже отдают platform_type в каждой строке, так что
// отдельного запроса на сервер не нужно.
export const PLATFORM_FILTER_OPTIONS = [
  { value: 'all', label: 'Все' },
  ...PLATFORMS.map(p => ({ value: p.value, label: p.short, title: p.label,
                           color: p.color, bg: p.bg, border: p.border })),
]

// platform_type на бэкенде NOT NULL с дефолтом instagram, но чат из старой
// выгрузки или новая площадка могут прийти с чем угодно: такой чат виден
// только в режиме «Все», а не подшивается молча к инстаграму.
export const matchesPlatformFilter = (thread, filter) =>
  !filter || filter === 'all' || thread?.platform_type === filter

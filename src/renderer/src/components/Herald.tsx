import type { ReactNode } from 'react'
import { glyphPath } from './Glyph'

// Сетка 24×24. Широкие силуэты для малого кегля, вторая часть пути — тёмная насечка.
const cuts: Record<string, string> = {
  crown: 'M2 5l6 5 4-8 4 8 6-5-3 15H5Z|M5 15h14M12 9l2 3-2 2-2-2Z',
  swords: 'M2 2l5 1 11 12 2-2 2 2-3 3 3 3-2 1-3-3-2 2-2-2 2-2L3 7ZM22 2l-5 1-5 6 3 3 6-5ZM9 12l3 3-3 2 2 2-2 2-2-2-3 3-2-1 3-3-3-3 2-2 2 2Z',
  alliance: 'M1 7l5-3 4 3 5-2 8 3-3 9-3 1-3 3-5-1-6-5Z|M2 15l4-9M22 16l-4-9M10 7l-4 5q2 3 6-1l6 6M13 16l3 3M9 17l3 3',
  balance: 'M10 4l2-3 2 3h7v3h-7v11l5 1v2H5v-2l5-1V7H3V4ZM1 13h8q-4 8-8 0ZM15 13h8q-4 8-8 0Z|M2 13l3-7 3 7M16 13l3-7 3 7',
  warning: 'M12 2L23 21H1Z|M11 9h2l-1 5ZM11.5 17h1v1h-1Z',
  hostile: 'M3 6l3-3 6 6 6-6 3 3-6 6 6 6-3 3-6-6-6 6-3-3 6-6Z',
  neutral: 'M12 6a6 6 0 1 0 .1 0Z',
  lock: 'M6 10V8a6 6 0 0 1 12 0v2h2v11H4V10ZM9 10h6V8a3 3 0 0 0-6 0Z|M4 10h16M12 14a1 1 0 1 0 .1 0Zm0 1v3',
  scroll: 'M6 2h13q4 0 3 5h-4v12q0 3-4 3H5q-4 0-3-6h3V5Z|M5 16h9q-1 4 2 5M18 7V4M8 7h6M8 11h5',
  fire: 'M11 1Q22 9 20 16a8 7 0 0 1-16-2l3-7 2 5q4-5 2-11Z|M12 13q-6 8 1 7 4-2-1-7Z',
  bell: 'M3 18q3-4 3-9a6 6 0 0 1 12 0q0 5 3 9ZM9 19h6q-3 7-6 0Z|M6 15h12',
  key: 'M11 15a6 6 0 1 1-3-3L18 2l4 4-3 3-2-2-2 2 2 2-3 3-2-2Z|M7 15a2 2 0 1 0 .1 0Z',
  temple: 'M1 8l11-6 11 6v2H1ZM4 10h3v8H4ZM11 10h2v8h-2ZM17 10h3v8h-3ZM2 18h20v3H2Z',
  book: 'M2 4q6-2 10 2 4-4 10-2v15q-6-2-10 2-4-4-10-2Z|M12 6v15',
  candle: 'M8 10h8v10h4v2H4v-2h4ZM12 1q-7 8 0 8 6-1 0-8Z',
  door: 'M4 22V10a8 8 0 0 1 16 0v12h-4V10a4 4 0 0 0-8 0v12Z',
  hand: 'M8 13V4a2 2 0 0 1 4 0v6l8 2v5l-3 5H8L2 12l3-1Z',
  sign: 'M10 2h4v5h6v4h-6v11h-4V11H4V7h6Z',
  rings: 'M9 6a7 7 0 1 0 .1 0ZM15 3a7 7 0 1 0 .1 0Z|M9 10a3 3 0 1 0 .1 0ZM15 7a3 3 0 1 0 .1 0Z',
  diamond: 'M12 1L21 12 12 23 3 12Z',
  pause: 'M5 3h5v18H5ZM14 3h5v18h-5Z',
  hammer: 'M3 20L13 9 9 5l4-3 9 9-4 4-3-3L6 22Z',
  lily: 'M12 1q6 7 0 14-6-7 0-14ZM9 15Q-2 10 6 19-4 14 4 8q5-1 5 7ZM15 15q11-5 3 4 10-5 2-11-5-1-5 7ZM8 15h8v3h-3l1 4h-4l1-4H8Z',
  stop: 'M8 2h8l6 6v8l-6 6H8l-6-6V8Z|M6 11h12v2H6Z',
  anchor: 'M10 7a3 3 0 1 1 4 0v2h5v3h-5v6l4-2-1-2 6-1q-2 8-11 10-9-2-11-10l6 1-1 2 4 2v-6H5V9h5Z',
  chains: 'M9 8l5-5a5 5 0 0 1 7 7l-5 5-2-2 5-5q1-4-3-3l-5 5ZM15 16l-5 5a5 5 0 0 1-7-7l5-5 2 2-5 5q-1 4 3 3l5-5ZM7 15l8-8 2 2-8 8Z'
}

// Старые обозначения остаются в данных и текстах. Заменяем только при выводе.
const names: Record<string, string> = {
  '⚔': 'swords', '🤝': 'alliance', '👑': 'crown', '♛': 'crown', '⚖': 'balance', '⚠': 'warning',
  '✖': 'hostile', '🏳': 'banner', '·': 'neutral', '🔒': 'lock', '🗝': 'key', '📜': 'scroll',
  '🌾': 'grain', '🐟': 'fish', '🐄': 'cattle', '🪵': 'wood', '🪨': 'stone', '⛓': 'chains', '🟠': 'copper',
  '🪙': 'silver', '🧂': 'salt', '⬛': 'coal', '⚗': 'saltpetre', '🦊': 'furs', '🐎': 'horses', '🧵': 'cloth',
  '⚙': 'tools', '💥': 'powder', '🍷': 'wine', '💎': 'luxury', '✦': 'reagents', '⚡': 'battlemage',
  '🗺': 'maps', '🏛': 'temple', '📯': 'horns', '📖': 'book', '⚓': 'anchor', '🔨': 'hammer', '🔥': 'fire',
  '⛔': 'stop', '🛞': 'circle', '⚭': 'rings', '🌩': 'battlemage', '✂': 'staffcut', '🔔': 'bell',
  '🕯': 'candle', '💰': 'money', '❗': 'warning', '⚑': 'banner', '✝': 'sign', '⚒': 'rearm', '☝': 'hand',
  '★': 'star', '♦': 'diamond', '🚪': 'door', '☀': 'holy', '☬': 'trophies', '❦': 'bud', '❧': 'ambush',
  '✠': 'medic', '☩': 'sign', '☾': 'darkward', '⛧': 'star', '✺': 'holy', '⚜': 'lily', '❚': 'pause',
  '🏠': 'billet', '🛡': 'shield', '🔍': 'audit', '🏰': 'castle', '🌿': 'ambush', '🌊': 'crossing',
  '🛶': 'boats', '⛵': 'river', '🚣': 'boats', '🚢': 'river', '🛳': 'river', '🦢': 'river', '🗡': 'light',
  '🏹': 'archers', '🎯': 'xbow', '🏇': 'heavycav', '🐴': 'lightcav', '🧨': 'cannon', '✨': 'mages',
  '🐺': 'beasts', '👁': 'scouts', '⛏': 'sappers'
}
const cache = new Map<string, string>()
export function emblemUrl(mark: string): string {
  if (mark === '§') return emblemUrl('balance')
  const name = mark === 'arms' ? 'swords' : names[mark] ?? mark
  const cached = cache.get(name)
  if (cached) return cached
  const [body, detail] = (cuts[name] ?? glyphPath(name)).split('|')
  const silver = ['swords', 'banner', 'chains', 'fish', 'silver', 'iron', 'stone', 'salt', 'anchor'].includes(name)
  const tones = silver ? ['#fffefa', '#b6cadd', '#66798e'] : ['#fff1bd', '#e3b15b', '#945320']
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
    <linearGradient id="m" x2=".28" y2="1"><stop stop-color="${tones[1]}"/><stop offset=".34" stop-color="${tones[0]}"/><stop offset=".55" stop-color="${tones[1]}"/><stop offset="1" stop-color="${tones[2]}"/></linearGradient>
    <g stroke-linecap="round" stroke-linejoin="round">
      <path d="${body}" stroke="#281e19" stroke-width="${cuts[name] ? 1.65 : 4}" fill="url(#m)" fill-rule="evenodd"/>
      ${cuts[name] ? '' : `<path d="${body}" stroke="url(#m)" stroke-width="2" fill="none"/>`}
      ${detail ? `<path d="${detail}" stroke="#35261d" stroke-width="1.6" fill="#35261d"/>` : ''}
    </g></svg>`
  const url = 'data:image/svg+xml,' + encodeURIComponent(svg)
  cache.set(name, url)
  return url
}

export function Emblem({ name, size = 16, title }: { name: string; size?: number; title?: string }) {
  return <span role={title ? 'img' : undefined} aria-label={title} aria-hidden={!title} style={{ display: 'inline-block', flex: 'none', width: size, height: size, verticalAlign: '-.2em', background: `center / contain no-repeat url("${emblemUrl(name)}")` }} />
}

/** Положение в схеме задаётся центром, а не базовой линией шрифта. */
export function Seal({ name, x, y, size = 15 }: { name: string; x: number; y: number; size?: number }) {
  return <image href={emblemUrl(name)} x={x - size / 2} y={y - size / 2} width={size} height={size} pointerEvents="none" />
}

export const emblemHtml = (mark: string): string => mark === '§' ? mark :
  `<img alt="" style="height:1.12em;width:1.12em;vertical-align:-.2em" src="${emblemUrl(mark)}">`

const marks = /((?![✓✕])[\u{1F300}-\u{1FAFF}\u2600-\u27BF⬛]\uFE0F?)/gu
export function markedText(text: string): ReactNode {
  const parts = text.split(marks)
  return parts.length === 1 ? text : parts.map((part, i) => {
    const key = part.replace('\uFE0F', '')
    return i % 2 && names[key] ? <Emblem key={i} name={key} /> : part
  })
}

/** Обрабатываем только текст между HTML-тегами, сохраняя адреса и имена ссылок. */
export function markedHtml(html: string): string {
  if (!html.match(marks)) return html
  return html.replace(/<[^>]*>|[^<]+/g, (s) => s.startsWith('<') ? s :
    s.replace(marks, (m) => names[m.replace('\uFE0F', '')] ? emblemHtml(m.replace('\uFE0F', '')) : m))
}

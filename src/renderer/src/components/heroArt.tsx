// Рисунки и живой фон карточек: десять ролей, у каждой свой знак, цвет и движение
import type { ReactElement } from 'react'

export interface HeroTheme { key: string; name: string; color: string; deep: string; mote: 'spark' | 'coin' | 'leaf' | 'wave' | 'dust' | 'glint' | 'star' }
const T = (key: string, name: string, color: string, deep: string, mote: HeroTheme['mote']): [string, HeroTheme] => [key, { key, name, color, deep, mote }]
export const HERO_THEMES: Record<string, HeroTheme> = Object.fromEntries([
  T('корона', 'Государи', '#e3bd6a', '#3a2b12', 'glint'),
  T('монета', 'Люди денег', '#d9a441', '#33280f', 'coin'),
  T('меч', 'Полководцы', '#c96a52', '#38160f', 'spark'),
  T('лист', 'Хранители людей', '#8fb36a', '#1b2b16', 'leaf'),
  T('маска', 'Интриганы', '#a98bc4', '#251a33', 'dust'),
  T('волна', 'Люди воды', '#6fb0c4', '#0f2a36', 'wave'),
  T('молот', 'Мастера', '#d08a4e', '#33200f', 'spark'),
  T('пламя', 'Люди веры и огня', '#ee8a4a', '#3b1a0c', 'spark'),
  T('книга', 'Люди закона и науки', '#b9c3a6', '#22281c', 'dust'),
  T('ночь', 'Люди тьмы', '#8b97d6', '#12142c', 'star')
])

const E: Record<string, ReactElement> = {
  корона: <><path d="M14 72 8 30l22 18L50 18l20 30 22-18-6 42z" /><path d="M14 80h72" /><circle cx="50" cy="58" r="5" /></>,
  монета: <><circle cx="50" cy="50" r="38" /><circle cx="50" cy="50" r="30" /><path d="M50 30v40M38 38h18a8 8 0 0 1 0 16H38m0 8h16" /></>,
  меч: <><path d="m50 6 7 14v46H43V20z" /><path d="M26 66h48M50 66v22M44 90h12M50 20v40" /></>,
  лист: <><path d="M50 92V40M50 8c26 14 32 42 0 68C18 50 24 22 50 8z" /><path d="m50 40 14-12M50 54l18-14M50 40 36 28M50 54 32 40" /></>,
  маска: <><path d="M14 26c24 8 48 8 72 0 2 34-12 58-36 66C26 84 12 60 14 26z" /><path d="M26 44c6-6 14-6 18 2-6 4-13 3-18-2zM74 44c-6-6-14-6-18 2 6 4 13 3 18-2zM38 70c8 5 16 5 24 0" /></>,
  волна: <><path d="M6 62c14 0 14-12 26-12s12 12 24 12 12-12 24-12 14 6 14 6M6 78c14 0 14-12 26-12s12 12 24 12 12-12 24-12 14 6 14 6" /><path d="M50 10v32M50 14l20 24H50zM50 20 34 38h16z" /></>,
  молот: <><path d="M22 20h48l10 14-10 10H22z" /><path d="M44 44h12v46H44zM30 20v24" /></>,
  пламя: <><path d="M50 6c4 20 28 30 28 56a28 28 0 0 1-56 0c0-14 8-20 12-32 6 6 8 10 8 16 8-10 10-24 8-40z" /><path d="M50 88c-10-4-14-18 0-32 14 14 10 28 0 32z" /></>,
  книга: <><path d="M50 24C38 14 22 14 8 18v58c14-4 30-4 42 6 12-10 28-10 42-6V18c-14-4-30-4-42 6z" /><path d="M50 24v58M20 32c8-1 14 0 20 4M20 46c8-1 14 0 20 4M80 32c-8-1-14 0-20 4M80 46c-8-1-14 0-20 4" /></>,
  ночь: <><path d="M66 14a38 38 0 1 0 20 52A32 32 0 0 1 66 14z" /><path d="m76 22 3 8 8 3-8 3-3 8-3-8-8-3 8-3z" /></>
}
export const emblem = (key: string): ReactElement => <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">{E[key] ?? E['лист']}</g>

/** Запускает движение на холсте; возвращает остановку. 30 кадров в секунду, вне экрана не рисует */
export function startMotes(c: HTMLCanvasElement, t: HeroTheme): () => void {
  const g = c.getContext('2d')
  if (!g) return () => {}
  let w = 0, h = 0, raf = 0, last = 0, seen = true
  const size = (): void => { const r = Math.min(2, devicePixelRatio || 1); w = c.clientWidth; h = c.clientHeight; c.width = Math.max(1, w * r); c.height = Math.max(1, h * r); g.setTransform(r, 0, 0, r, 0, 0) }
  const N = t.mote === 'wave' ? 5 : t.mote === 'star' ? 46 : t.mote === 'spark' ? 34 : 20
  const P = Array.from({ length: N }, (_, i) => ({ x: (i * 0.618034) % 1, y: (i * 0.754877) % 1, k: (i * 0.569840) % 1 }))
  const draw = (now: number): void => {
    raf = requestAnimationFrame(draw)
    if (!seen || document.hidden || now - last < 33) return
    last = now
    const s = now / 1000
    g.clearRect(0, 0, w, h)
    g.fillStyle = g.strokeStyle = t.color
    for (const p of P) {
      if (t.mote === 'wave') {
        g.globalAlpha = 0.1 + p.k * 0.14; g.lineWidth = 1.5; g.beginPath()
        for (let x = 0; x <= w; x += 14) { const y = h * (0.55 + p.y * 0.42) + Math.sin(x / (70 + p.k * 60) + s * (0.5 + p.k * 0.5) + p.x * 6) * 9; x ? g.lineTo(x, y) : g.moveTo(x, y) }
        g.stroke(); continue
      }
      const up = t.mote === 'spark', down = t.mote === 'leaf'
      const y = up ? 1 - ((p.y + s * (0.05 + p.k * 0.09)) % 1) : down ? (p.y + s * (0.03 + p.k * 0.03)) % 1 : (p.y + Math.sin(s * 0.13 + p.k * 6) * 0.03 + 1) % 1
      const x = (p.x + Math.sin(s * (0.4 + p.k) + p.k * 20) * (up ? 0.012 : 0.03) + 1) % 1
      const X = x * w, Y = y * h, blink = 0.5 + 0.5 * Math.sin(s * (0.8 + p.k * 1.6) + p.x * 30)
      g.globalAlpha = up ? 0.75 * y * (0.4 + blink * 0.6) : 0.12 + 0.4 * blink * (0.4 + p.k * 0.6)
      if (t.mote === 'leaf') { g.save(); g.translate(X, Y); g.rotate(s * (0.4 + p.k) + p.x * 6); g.beginPath(); g.ellipse(0, 0, 6 + p.k * 4, 2.4, 0, 0, 7); g.fill(); g.restore() }
      else if (t.mote === 'coin') { g.beginPath(); g.ellipse(X, Y, Math.abs(Math.cos(s * 0.9 + p.k * 9)) * 4 + 0.6, 4.4, 0, 0, 7); g.fill() }
      else if (t.mote === 'glint' || (t.mote === 'star' && p.k > 0.72)) { const r = (2 + p.k * 5) * blink; g.beginPath(); g.moveTo(X, Y - r); g.quadraticCurveTo(X, Y, X + r, Y); g.quadraticCurveTo(X, Y, X, Y + r); g.quadraticCurveTo(X, Y, X - r, Y); g.quadraticCurveTo(X, Y, X, Y - r); g.fill() }
      else { g.beginPath(); g.arc(X, Y, up ? 0.8 + p.k * 1.6 : t.mote === 'dust' ? 1 + p.k * 2.4 : 0.7 + p.k, 0, 7); g.fill() }
    }
    g.globalAlpha = 1
  }
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { seen = e.isIntersecting })
  ro.observe(c); io.observe(c); size(); raf = requestAnimationFrame(draw)
  return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect() }
}

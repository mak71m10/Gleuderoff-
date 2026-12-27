// Местность поверх 2D-плана города: горы и холмы — рисунком старой карты, а река и берег, которые добавил
// scripts/city-fit.mjs (в самой картинке плана их нет), — водой с мостами и причалами.
// Возвращает SVG того же размера, что план, или null, если дорисовывать нечего.
type Line = { r: number[]; w: number }
interface Scene {
  world?: 1
  style?: string; rocky?: number; hills?: number; kranz?: unknown; fit?: { river?: 1; coast?: 1; dry?: 1 }
  rivers?: Line[]; water?: number[][]; bridges?: Line[]; planks?: Line[]; roads?: Line[]; walls?: Line[]
  fields?: number[][]; greens?: number[][]; squares?: number[][]; dist?: number[][]
}
export interface LandscapePlan { w: number; h: number; buildings: number[][]; districts?: { x: number; y: number }[]; scene?: Scene }

const UNDERGROUND = new Set(['deep', 'grotta'])
const f1 = (v: number): string => v.toFixed(1)

export function cityLandscape(plan: LandscapePlan, name = ''): string | null {
  const S = plan.scene, W = plan.w, H = plan.h
  if (!S || S.world || S.kranz || UNDERGROUND.has(S.style ?? '')) return null
  const fit = S.fit ?? {}
  if (!S.rocky && !S.hills && !fit.river && !fit.coast) return null
  let seed = 7
  for (const c of name || String(plan.buildings.length)) seed = (seed * 31 + c.charCodeAt(0)) >>> 0
  const R = (): number => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const path = (r: number[], close: boolean): string => {
    let d = ''
    for (let i = 0; i + 1 < r.length; i += 2) d += `${i ? 'L' : 'M'}${f1(r[i])} ${f1(r[i + 1])}`
    return d + (close ? 'Z' : '')
  }

  // занято: дома, дороги, стены, поля, вода — туда горы не ставим
  const C = 16, gw = Math.ceil(W / C), gh = Math.ceil(H / C), busy = new Uint8Array(gw * gh)
  const mark = (x: number, y: number, pad: number): void => {
    for (let j = Math.max(0, Math.floor((y - pad) / C)); j <= Math.min(gh - 1, Math.floor((y + pad) / C)); j++)
      for (let i = Math.max(0, Math.floor((x - pad) / C)); i <= Math.min(gw - 1, Math.floor((x + pad) / C)); i++) busy[j * gw + i] = 1
  }
  const markLine = (r: number[], w: number, close: boolean, from = 0): void => {
    const n = (r.length - from) >> 1
    for (let i = 0; i < (close ? n : n - 1); i++) {
      const a = from + i * 2, b = from + ((i + 1) % n) * 2, L = Math.hypot(r[b] - r[a], r[b + 1] - r[a + 1])
      // дороги уходят далеко за кадр: такие длинные куски обходим только внутри кадра
      const m = Math.min(4000, Math.ceil(L / C))
      for (let t = 0; t <= m; t++) { const x = r[a] + ((r[b] - r[a]) * t) / (m || 1), y = r[a + 1] + ((r[b + 1] - r[a + 1]) * t) / (m || 1); if (x > -90 && y > -90 && x < W + 90 && y < H + 90) mark(x, y, w / 2 + 6) }
    }
  }
  const markPoly = (r: number[]): void => {
    markLine(r, 4, true)
    for (let j = 0; j < gh; j++) {
      const y = (j + 0.5) * C, xs: number[] = []
      for (let i = 0; i < r.length; i += 2) { const k = (i + 2) % r.length; if (r[i + 1] > y !== r[k + 1] > y) xs.push(r[i] + ((y - r[i + 1]) / (r[k + 1] - r[i + 1])) * (r[k] - r[i])) }
      xs.sort((a, b) => a - b)
      for (let n = 0; n + 1 < xs.length; n += 2) for (let i = Math.max(0, Math.floor(xs[n] / C)); i <= Math.min(gw - 1, Math.floor(xs[n + 1] / C)); i++) busy[j * gw + i] = 1
    }
  }
  let out = ''

  if (fit.river || fit.coast) {
    if (fit.river) for (const q of S.rivers ?? []) {
      const d = path(q.r, false)
      out += `<path d="${d}" fill="none" stroke="#d8cfa6" stroke-width="${f1(q.w + 16)}" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/><path d="${d}" fill="none" stroke="#8fb0b8" stroke-width="${f1(q.w + 5)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#416f84" stroke-width="${f1(q.w)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#7ba0ac" stroke-width="${f1(Math.max(1.5, q.w * 0.05))}" stroke-dasharray="26 34" opacity=".7"/>`
    }
    if (fit.coast) for (const r of S.water ?? []) {
      const d = path(r, true)
      out += `<path d="${d}" fill="#416f84" stroke="#d8cfa6" stroke-width="20" stroke-linejoin="round" paint-order="stroke"/><path d="${d}" fill="none" stroke="#9fc2cc" stroke-width="5" opacity=".75"/><path d="${d}" fill="none" stroke="#2c5367" stroke-width="16" stroke-opacity=".25" stroke-dasharray="2 14"/>`
    }
    for (const q of S.planks ?? []) out += `<path d="${path(q.r, false)}" fill="none" stroke="#6b4f33" stroke-width="${f1(Math.max(3, q.w))}"/>`
    if (fit.river) for (const q of S.bridges ?? []) out += `<path d="${path(q.r, false)}" fill="none" stroke="#4a4038" stroke-width="${f1(q.w + 4)}"/><path d="${path(q.r, false)}" fill="none" stroke="#b8ad94" stroke-width="${f1(q.w)}"/>`
  }

  if (S.rocky || S.hills) {
    for (const b of plan.buildings) markLine(b, 10, true, 2)
    for (const r of [...(S.fields ?? []), ...(S.greens ?? []), ...(S.squares ?? []), ...(S.water ?? [])]) markPoly(r)
    // У старых планов внешние районы Вороного выходят за карту и вместе
    // закрывают всю рамку. Сохраняем только внутренние кварталы и подписи.
    for (const r of S.dist ?? []) if (r.every((v, i) => v >= 0 && v <= (i % 2 ? H : W))) markPoly(r)
    for (const district of plan.districts ?? []) mark(district.x, district.y, 36)
    for (const q of [...(S.roads ?? []), ...(S.rivers ?? []), ...(S.planks ?? [])]) markLine(q.r, q.w, false)
    for (const q of S.walls ?? []) markLine(q.r, q.w, true)
    // заголовок и роза ветров
    for (let x = W * 0.25; x < W * 0.75; x += C) for (let y = 0; y < 125; y += C) mark(x, y, 1)
    for (let x = W - 160; x < W; x += C) for (let y = H - 190; y < H; y += C) mark(x, y, 1)
    const free = (x: number, y: number, a: number, h: number): boolean => {
      for (let j = Math.floor((y - h) / C); j <= Math.floor((y + 6) / C); j++) for (let i = Math.floor((x - a) / C); i <= Math.floor((x + a) / C); i++)
        if (j >= 0 && i >= 0 && j < gh && i < gw && busy[j * gw + i]) return false
      return true
    }
    const peaks: { x: number; y: number; a: number; h: number }[] = []
    const want = S.rocky ? 90 : 60
    for (let n = 0; n < 2600 && peaks.length < want; n++) {
      const x = R() * W, y = R() * H, edge = 1 - Math.min(x, y, W - x, H - y) / (Math.min(W, H) * 0.5)
      if (R() > 0.12 + edge * edge) continue
      const a = (S.rocky ? 34 + 62 * edge * (0.55 + R() * 0.6) : 30 + 26 * R()), h = S.rocky ? a * (1.05 + R() * 0.45) : a * 0.5
      if (!free(x, y, a * 0.9, h) || peaks.some((p) => Math.abs(p.x - x) < (p.a + a) * 0.62 && Math.abs(p.y - y) < Math.max(p.h, h) * 0.55)) continue
      peaks.push({ x, y, a, h })
    }
    peaks.sort((p, q) => p.y - q.y)
    for (const { x, y, a, h } of peaks) {
      if (!S.rocky) {
        out += `<path d="M${f1(x - a)} ${f1(y)}Q${f1(x - a * 0.5)} ${f1(y - h * 1.5)} ${f1(x)} ${f1(y - h)}T${f1(x + a)} ${f1(y)}" fill="#a9a273" fill-opacity=".55" stroke="#6d6547" stroke-width="2.4"/>`
        for (let i = 1; i < 5; i++) out += `<path d="M${f1(x + a * (0.1 + i * 0.17))} ${f1(y - h * (0.86 - i * 0.16))}l${f1(-a * 0.05)} ${f1(h * 0.3)}" stroke="#6d6547" stroke-width="1.6" opacity=".7"/>`
        continue
      }
      const tx = x + (R() - 0.5) * a * 0.3, l1 = x - a * (0.42 + R() * 0.12), r1 = x + a * (0.4 + R() * 0.14), ly = y - h * (0.4 + R() * 0.14), ry = y - h * (0.42 + R() * 0.14)
      const mid = `${f1(tx + a * 0.07)} ${f1(y - h * 0.66)}L${f1(tx - a * 0.05)} ${f1(y - h * 0.36)}L${f1(tx + a * 0.1)} ${f1(y)}`
      out += `<path d="M${f1(x - a)} ${f1(y)}L${f1(l1)} ${f1(ly)}L${f1(tx)} ${f1(y - h)}L${f1(r1)} ${f1(ry)}L${f1(x + a)} ${f1(y)}Z" fill="#b5a88b" stroke="#4a4036" stroke-width="2.6" stroke-linejoin="round"/>`
      out += `<path d="M${f1(tx)} ${f1(y - h)}L${f1(r1)} ${f1(ry)}L${f1(x + a)} ${f1(y)}L${mid.split('L').reverse().join('L')}Z" fill="#6f6452" opacity=".62"/>`
      out += `<path d="M${f1(tx)} ${f1(y - h)}L${f1(tx - a * 0.17)} ${f1(y - h * 0.74)}L${f1(tx - a * 0.05)} ${f1(y - h * 0.79)}L${f1(tx + a * 0.05)} ${f1(y - h * 0.7)}L${f1(tx + a * 0.17)} ${f1(y - h * 0.76)}Z" fill="#efe9da" opacity=".85"/>`
      for (let i = 1; i < 5; i++) { const t = i / 5; out += `<path d="M${f1(tx - (tx - x + a) * t * 0.9)} ${f1(y - h + h * t)}l${f1(a * 0.09)} ${f1(h * 0.17)}" stroke="#4a4036" stroke-width="1.5" opacity=".55"/>` }
    }
  }
  if (!out) return null
  // вода могла закрыть заголовок плана — повторяем его сверху
  const esc = name.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)
  if ((fit.river || fit.coast) && name) out += `<text x="${W / 2}" y="64" font-size="58" fill="#2a1d12" stroke="#efe4c6" stroke-width="11.6" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="bold" letter-spacing="6">${esc}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${out}</svg>`
}

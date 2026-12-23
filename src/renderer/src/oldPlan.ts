import type { PlanLine } from './city3d'
import type { GrownPlan } from './growth'

/**
 * План города в прошлом: картинка плана нарисована для настоящего времени, а город прошлых лет меньше.
 * Те же краски и порядок слоёв, что в scripts/city-maps.mjs.
 */
const f = (v: number): string => v.toFixed(1)
const path = (r: number[], close = true, from = 0): string => {
  let d = ''
  for (let i = from; i + 1 < r.length; i += 2) d += `${i === from ? 'M' : 'L'}${f(r[i])} ${f(r[i + 1])}`
  return d && close ? d + 'Z' : d
}
const LAND: Record<number, string> = { 1: '#cdc48f', 2: '#b9ba86', 3: '#c8bd8c', 4: '#beb498', 5: '#dcdfdc', 6: '#dcc894' }
const ROOFS = ['#8a5a44', '#7d5240', '#94644c', '#86604a', '#76503c'], THATCH = ['#a08a58', '#94804f', '#ab9562', '#8b7748']

export function oldPlanSvg(plan: GrownPlan, title: string, terrain = 1): string {
  const S = plan.scene!, W = plan.w, H = plan.h, land = LAND[terrain] ?? LAND[1]
  const line = (q: PlanLine, c: string, extra = 0, op = 1): string => `<path d="${path(q.r, false)}" fill="none" stroke="${c}" stroke-width="${f(Math.max(2, q.w + extra))}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`
  const young = (plan.g ?? 1) < 0.28, roofs = young ? THATCH : ROOFS
  const unit = S.ppm ?? 3
  let trees = '', seed = plan.buildings.length * 7919 + title.length
  const R = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  // лес, который город ещё не вырубил: не на домах, дорогах, полях и воде
  const cell = 34, gw = Math.ceil(W / cell), gh = Math.ceil(H / cell), busy = new Uint8Array(gw * gh)
  const mark = (x: number, y: number, p: number): void => { for (let j = Math.max(0, Math.floor((y - p) / cell)); j <= Math.min(gh - 1, Math.floor((y + p) / cell)); j++) for (let i = Math.max(0, Math.floor((x - p) / cell)); i <= Math.min(gw - 1, Math.floor((x + p) / cell)); i++) busy[j * gw + i] = 1 }
  const walk = (r: number[], p: number, from = 0): void => { for (let i = from; i + 3 < r.length; i += 2) { const l = Math.hypot(r[i + 2] - r[i], r[i + 3] - r[i + 1]), m = Math.min(300, Math.ceil(l / cell)); for (let t = 0; t <= m; t++) mark(r[i] + ((r[i + 2] - r[i]) * t) / (m || 1), r[i + 1] + ((r[i + 3] - r[i + 1]) * t) / (m || 1), p) } }
  const fill = (r: number[]): void => { for (let j = 0; j < gh; j++) { const y = (j + 0.5) * cell, xs: number[] = []; for (let i = 0; i + 1 < r.length; i += 2) { const k = (i + 2) % r.length; if (r[i + 1] > y !== r[k + 1] > y) xs.push(r[i] + ((y - r[i + 1]) / (r[k + 1] - r[i + 1])) * (r[k] - r[i])) } xs.sort((a, b) => a - b); for (let n = 0; n + 1 < xs.length; n += 2) for (let i = Math.max(0, Math.floor(xs[n] / cell)); i <= Math.min(gw - 1, Math.floor(xs[n + 1] / cell)); i++) busy[j * gw + i] = 1 } }
  for (const b of plan.buildings) walk(b, 26, 2)
  for (const r of [...S.fields, ...S.water]) { walk(r, 14); fill(r) }
  for (const q of [...S.roads, ...S.rivers]) walk(q.r, q.w)
  const pip = (x: number, y: number, r: number[]): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c }
  const share = Math.min(0.85, S.forest * 1.1 + (terrain === 2 ? 0.25 : 0))
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    if (busy[j * gw + i] || R() > share) continue
    const x = (i + R()) * cell, y = (j + R()) * cell
    if (S.earth && S.earth.length >= 6 && !pip(x, y, S.earth)) continue
    const r = 9 + R() * 9
    trees += `<circle cx="${f(x + 3)}" cy="${f(y + 4)}" r="${f(r)}" fill="#3c4a28" opacity=".35"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${['#6b7f46', '#617541', '#75894d'][Math.floor(R() * 3)]}" stroke="#46552f" stroke-width="1.2"/>`
  }
  const esc = title.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)
  const at = (i: number): [number, number] => { const b = plan.buildings[i]; let x = 0, y = 0, n = 0; for (let k = 2; k + 1 < b.length; k += 2) { x += b[k]; y += b[k + 1]; n++ } return [x / n, y / n] }
  const label = (x: number, y: number, t: string, size: number): string => `<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="#2a1d12" stroke="#efe4c6" stroke-width="${f(size / 5)}" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-weight="700">${t.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`)}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="${S.earth ? '#3f6f86' : land}"/>${S.earth ? `<path d="${path(S.earth)}" fill="${land}"/>` : ''}
${S.water.map((r) => `<path d="${path(r)}" fill="#3f6f86" stroke="#9fc2cc" stroke-width="5" stroke-opacity=".6"/>`).join('')}
${S.fields.map((r, i) => `<path d="${path(r)}" fill="${['#b9b06e', '#c2b878', '#aea766'][i % 3]}" stroke="#8a8150" stroke-width="1.2"/>`).join('')}
${S.greens.map((r) => `<path d="${path(r)}" fill="#7f9156" stroke="#5c6b3c"/>`).join('')}
${S.rivers.map((q) => line(q, '#9fc2cc', 6, 0.7) + line(q, '#3f6f86')).join('')}
${S.roads.map((q) => line(q, '#8a7a58', 3)).join('')}${S.roads.map((q) => line(q, '#d8cba4')).join('')}
${S.dist.filter((r) => r.length > 5).map((r) => `<path d="${path(r)}" fill="#d6c9a2" fill-opacity=".55"/>`).join('')}
${S.squares.map((r) => `<path d="${path(r)}" fill="#e6dcbc" stroke="#a8966c" stroke-width="1.4"/>`).join('')}
${S.planks.map((q) => line(q, '#6b4f33')).join('')}${(S.bridges ?? []).map((q) => line(q, '#4a4038', 3) + line(q, '#b8ad94')).join('')}${trees}
<g fill="#2a2018" opacity=".28" transform="translate(${f(unit * 0.8)} ${f(unit)})">${plan.buildings.map((b) => `<path d="${path(b, true, 2)}"/>`).join('')}</g>
${plan.buildings.map((b, i) => `<path d="${path(b, true, 2)}" fill="${b[1] === 1 ? '#7b3b33' : roofs[(i * 7) % roofs.length]}" stroke="${b[1] === 1 ? '#e8cd8e' : '#3a2a20'}" stroke-width="${b[1] === 1 ? 1.6 : 0.9}"/>`).join('')}
${S.walls.map((q) => line(q, '#2e2822', 3) + line(q, '#857a6a')).join('')}
${(plan.landmarks ?? []).map((l) => { const [x, y] = at(l.b); return label(x, y - 14, l.name.replace(/^~/, ''), 24) }).join('')}
${label(W / 2, 64, esc, 58)}</svg>`
}

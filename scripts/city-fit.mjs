// Подгонка планов городов под карту мира (правда — scripts/city-truth.mjs): город на реке получает реку,
// город у моря — берег, город в горах — горы; лишние горы на равнине убираются. Меняется только <slug>.plan.json
// (3D берёт воду и горы из него), на 2D-картинку местность накладывает src/renderer/src/cityLandscape.ts.
//   node scripts/city-fit.mjs [слаг …] [--dry]     после пересборки города через city-maps.mjs запустить снова
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { truthAt } from './city-truth.mjs'
import { riverVec, seaAt, waterNear } from './lore/city-grow.mjs'

const only = process.argv.slice(2).filter((a) => !a.startsWith('-')), dry = process.argv.includes('--dry')
const DIR = 'resources/default-world/', D = Math.PI / 180
const SKIP = new Set(['deep', 'grotta']) // подземные города
// воды нет ни на карте, ни в описании поселения
const NOWATER = new Set(['eshelveiler', 'drogagtar', 'ravelero'])
const w = JSON.parse(readFileSync(DIR + 'world.json', 'utf8')), maps = new Map(w.maps.map((m) => [m.id, m]))
const pts = [...w.places.filter((p) => p.mapId === 'world' && p.innerMapId).map((p) => [p.innerMapId, p.x, p.y, p.base.type]), ...w.provinces.filter((p) => p.cityMapId && p.settlement).map((p) => [p.cityMapId, p.settlement.x, p.settlement.y, p.settlement.type])]
const pairs = (r, o = 0) => { const q = []; for (let i = o; i + 1 < r.length; i += 2) q.push([r[i], r[i + 1]]); return q }
const flat = (r) => r.flatMap(([x, y]) => [+x.toFixed(1), +y.toFixed(1)])
const inside = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c }
/** точки ломаной с шагом st, только около кадра */
const walk = (r, st, close, W, H) => { const q = [], n = r.length; for (let i = 0; i < (close ? n : n - 1); i++) { const a = r[i], b = r[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(L / st)); for (let t = 0; t < m; t++) { const p = [a[0] + ((b[0] - a[0]) * t) / m, a[1] + ((b[1] - a[1]) * t) / m]; if (p[0] > -W * .3 && p[1] > -H * .3 && p[0] < W * 1.3 && p[1] < H * 1.3) q.push(p) } } return q }
const area = (r) => { let s = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; s += p[0] * q[1] - q[0] * p[1] }); return Math.abs(s / 2) }
const scaleOf = (plan) => { const S = plan.scene; if (S.metric && S.s > 0) return S.s; const a = plan.buildings.map((b) => area(pairs(b, 2))).sort((x, y) => x - y); return Math.max(.6, Math.min(Math.sqrt((a[a.length >> 1] || 300) / 62), 12)) }
const rnd = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296) }

const stat = { река: 0, берег: 0, горы: 0, холмы: 0, 'горы убраны': 0, 'вода убрана': 0, 'не вышло': [] }, done = new Set(), changed = []
for (const [id, x, y, type] of pts) {
  const m = maps.get(id); if (done.has(id) || !m?.plan) continue
  done.add(id)
  const slug = m.plan.split('/').pop().slice(0, -10), file = DIR + m.plan
  if (only.length && !only.includes(slug) || !existsSync(file)) continue
  const plan = JSON.parse(readFileSync(file, 'utf8')), S = plan.scene
  if (!S || SKIP.has(S.style) || S.kranz) continue
  const T = await truthAt(x, y), M = truthAt.maps, k = scaleOf(plan), W = plan.w, H = plan.h, R = rnd(slug), was = JSON.stringify(plan)
  const C = [W / 2, H / 2], solid = [...plan.buildings.flatMap((b) => walk(pairs(b, 2), 4 * k, true, W, H)), ...(S.walls ?? []).flatMap((q) => walk(pairs(q.r), 4 * k, true, W, H)), ...(S.squares ?? []).flatMap((r) => walk(pairs(r), 4 * k, true, W, H))]
  const roadPts = (S.roads ?? []).flatMap((q) => walk(pairs(q.r), 4 * k, false, W, H))
  const hasSea = S.water?.length > 0, hasRiver = S.rivers?.length > 0, diag = Math.hypot(W, H)
  S.rivers ??= []; S.water ??= []; S.bridges ??= []; S.planks ??= []; S.fields ??= []; S.roads ??= []

  // ---- лишняя вода ----
  if (NOWATER.has(slug) && (hasSea || hasRiver)) { S.rivers = []; S.water = []; S.planks = []; S.bridges = []; S.fit = { ...S.fit, dry: 1 }; stat['вода убрана']++ }

  // ---- берег ----
  const nearSea = ['fishing', 'port'].includes(type) ? waterNear(M, x, y, 14) : waterNear(M, x, y, 8)
  let shore = null
  if (nearSea && !hasSea && !hasRiver) {
    const a = seaAt(M, x, y).angle * D, v = [Math.cos(a), Math.sin(a)], u = [-v[1], v[0]]
    const P = ([px, py]) => [(px - C[0]) * u[0] + (py - C[1]) * u[1], (px - C[0]) * v[0] + (py - C[1]) * v[1]]
    // берег идёт сразу за крайними домами, повторяя очертания поселения
    const N = 28, half = diag * .75, reach = Math.abs(v[0]) * W / 2 + Math.abs(v[1]) * H / 2
    const q = solid.map(P), top = Math.max(...q.map((p) => p[1])), base = []
    for (let i = 0; i <= N; i++) { const c = -half + (2 * half * i) / N, near = q.filter((p) => Math.abs(p[0] - c) < half * .16); base.push(near.length ? Math.max(...near.map((p) => p[1])) : -1e9) }
    const gap = 9 * k, floor = top - reach * .3, ph = R() * 6
    const line = base.map((b, i) => Math.max(b + gap, floor) + (Math.sin(i * .9 + ph) + Math.sin(i * 2.1 + ph * 2)) * 2.5 * k + 5 * k)
    const lim = reach - 6 * k
    if (top + gap < reach * .97) {
      for (let i = 0; i < line.length; i++) line[i] = Math.max(Math.min(line[i], lim), base[i] + 5 * k)
      const raw = line.map((t, i) => [-half + (2 * half * i) / N, t]), sm = []
      for (let i = 0; i < raw.length - 1; i++) for (let t = 0; t < 4; t++) { const f = t / 4, e = f * f * (3 - 2 * f); sm.push([raw[i][0] + (raw[i + 1][0] - raw[i][0]) * f, raw[i][1] + (raw[i + 1][1] - raw[i][1]) * e]) }
      sm.push(raw.at(-1))
      const back = ([a1, b1]) => [C[0] + u[0] * a1 + v[0] * b1, C[1] + u[1] * a1 + v[1] * b1]
      shore = [...sm, [half, diag * 1.6], [-half, diag * 1.6]].map(back)
      // чтобы вода не обрывалась по бокам, крайние точки уводим далеко за кадр
      if (solid.some((p) => inside(p, shore))) shore = null
      else {
        S.water = [flat(shore)]
        const piers = type === 'fishing' || type === 'port' ? 4 : 2, len = Math.min(26 * k, reach * .3)
        for (let i = 0; i < piers; i++) { const c = (i - (piers - 1) / 2) * reach * .28 + (R() - .5) * 8 * k, j = sm.findIndex((p) => p[0] >= c), s0 = sm[Math.max(0, j)]; S.planks.push({ r: flat([back([c, s0[1] - 4 * k]), back([c, s0[1] + len])]), w: +(3 * k).toFixed(1) }) }
        S.fit = { ...S.fit, coast: 1 }; stat.берег++
      }
    }
    if (!shore) stat['не вышло'].push(slug + ' берег')
  }

  // ---- река ----
  if (T.river && !hasRiver && !hasSea) {
    const wd = Math.max(14, Math.min(26, 12 + T.river.count / 6)) * k, base = T.river.axis, ph = R() * 6, amp = 7 * k
    let best = null
    for (const da of [0, -10, 10, -20, 20]) {
      const a = (base + da) * D, u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]]
      const reach = Math.abs(v[0]) * W / 2 + Math.abs(v[1]) * H / 2, Lw = W / 2
      const bend = (c) => (Math.sin(c / (Lw * .34) + ph) + .5 * Math.sin(c / (Lw * .15) + ph * 2)) * amp
      const proj = (p) => { const c = (p[0] - C[0]) * u[0] + (p[1] - C[1]) * u[1]; return (p[0] - C[0]) * v[0] + (p[1] - C[1]) * v[1] - bend(c) }
      const qs = solid.map(proj), qr = roadPts.map(proj), need = wd / 2 + 6 * k
      for (let t = -reach * .5; t <= reach - wd * .35; t += 3 * k) {
        if (qs.some((d) => Math.abs(d - t) < need)) continue
        // дорога должна пересекать реку мостом, а не идти по дну
        const wet = qr.filter((d) => Math.abs(d - t) < wd / 2).length * 4 * k
        const cost = Math.abs(t) / reach + (t < 0 ? .35 : 0) + Math.abs(da) * .01 + Math.max(0, wet / wd - 2.5) * .5
        if (!best || cost < best.cost) best = { cost, t, u, v, bend }
      }
    }
    if (best) {
      const r = []; for (let c = -diag; c <= diag; c += diag / 60) { const o = best.t + best.bend(c); r.push([C[0] + best.u[0] * c + best.v[0] * o, C[1] + best.u[1] * c + best.v[1] * o]) }
      const out = shore ? r.filter((p) => !inside(p, shore) || Math.hypot(p[0] - C[0], p[1] - C[1]) < diag * .1) : r
      S.rivers = [{ r: flat(out), w: +wd.toFixed(1) }]; S.fit = { ...S.fit, river: 1 }; stat.река++
      const inRiver = (p) => out.some((b, i) => { if (!i) return false; const a = out[i - 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) < wd / 2 + k })
      for (const q of S.roads) {
        const p = walk(pairs(q.r), 1.5 * k, false, W * 2, H * 2)
        for (let i = 0; i < p.length; i++) { if (!inRiver(p[i])) continue; let j = i; while (j + 1 < p.length && inRiver(p[j + 1])) j++; const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, e = 5 * k
          if (L < wd * 4) S.bridges.push({ r: flat([[a[0] - dx / L * e, a[1] - dy / L * e], [b[0] + dx / L * e, b[1] + dy / L * e]]), w: +(q.w + 1.5 * k).toFixed(1) }); i = j }
      }
      S.fields = S.fields.filter((f) => !walk(pairs(f), 5 * k, true, W, H).some(inRiver))
    } else stat['не вышло'].push(slug + ' река')
  }
  if (shore) {
    // дороги кончаются у воды, поля из воды убираем
    S.fields = S.fields.filter((f) => !pairs(f).some((p) => inside(p, shore)))
    S.roads = S.roads.flatMap((q) => { const p = walk(pairs(q.r), 1.5 * k, false, W * 2, H * 2); if (!p.some((a) => inside(a, shore))) return [q]; const parts = []; let cur = []; for (const a of p) if (inside(a, shore)) { if (cur.length > 1) parts.push(cur); cur = [] } else cur.push(a); if (cur.length > 1) parts.push(cur); return parts.map((r) => ({ ...q, r: flat(r) })) })
  }

  // ---- горы ----
  if (T.rocky && !S.rocky) { S.rocky = 1; delete S.hills; stat.горы++ }
  else if (!T.rocky && !S.rocky && T.hills && !S.hills) { S.hills = 1; stat.холмы++ }
  else if (S.rocky && !T.rocky) {
    let peak = false
    for (let r = 4; r <= 16 && !peak; r += 4) for (let a = 0; a < 360; a += 20) { const X = Math.round((x + r * Math.cos(a * D)) * M.k), Y = Math.round((y + r * Math.sin(a * D)) * M.k), c = Math.round(M.data[(Y * M.info.width + X) * M.info.channels + 1] / 40); if (c === 4 || c === 5) { peak = true; break } }
    if (!peak) { delete S.rocky; if (T.hills || T.drop > 12) S.hills = 1; stat['горы убраны']++ }
  }
  for (const f of ['rivers', 'water', 'bridges', 'planks', 'fields', 'roads']) if (!S[f].length && !(f in JSON.parse(was).scene)) delete S[f]
  const now = JSON.stringify(plan)
  if (now !== was) { changed.push(slug); if (!dry) writeFileSync(file, now) }
}
console.log(JSON.stringify({ ...stat, 'не вышло': stat['не вышло'].length, изменено: changed.length }), stat['не вышло'].slice(0, 40).join(', '))

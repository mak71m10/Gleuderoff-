// Перестройка городов мира на планировщике генератора (E:/city-forge). Вода, горы, леса и дороги вокруг города
// берутся с карты мира; размер, стены, имена кварталов и именные здания — из прежнего плана.
//   node scripts/city-rebuild.mjs slug slug…     — выборочно, во временную папку OUT
//   node scripts/city-rebuild.mjs all [потоков]  — все, во временную папку
//   node scripts/city-rebuild.mjs apply          — перенести готовое в мир и переписать привязки мест
// После apply: node scripts/city-truth.mjs, node scripts/city-check.mjs all.
import { build } from 'esbuild'
import { fork } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { growFor, loadGrowMaps, riverVec, seaAt } from './lore/city-grow.mjs'
import { extractTerrainPatch, loadWorldTerrain, sampleTerrain } from './lib/world-terrain.mjs'
import { CAPITALS, GIANTS, IMPERIAL } from './lib/city-capitals.mjs'

const FORGE = process.env.CITY_FORGE ?? 'E:/city-forge', OUT = process.env.CITY_OUT ?? 'E:/AI-data/city-rebuild', ROOT = 'resources/default-world/', DIR = ROOT + 'maps/cities/'
/** Подземные города, станы орков и город на вершине спланированы по своим правилам: у них меняется только местность вокруг. */
const KEEP = /^(deep|grotta|kranz|ugluk|orc-camp)/, HARBOR = new Set(['noronado', 'ofir'])
const RIVER_AT = 8, COAST_AT = 14, ENV = 25, ENV_UNITS = 13
const { PI, cos, sin, hypot, atan2, max, min, round, abs, floor, ceil, sqrt } = Math
const clamp = (v, a, b) => max(a, min(b, v))
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
const mid = (r, k = 0) => { let x = 0, y = 0, n = 0; for (let i = k; i + 1 < r.length; i += 2) { x += r[i]; y += r[i + 1]; n++ } return [x / n, y / n] }
const area = (r, k = 0) => { let s = 0; const n = (r.length - k) >> 1; for (let i = 0; i < n; i++) { const a = k + i * 2, b = k + ((i + 1) % n) * 2; s += r[a] * r[b + 1] - r[b] * r[a + 1] } return abs(s / 2) }

const WATERY = /гаван|верф|пристан|причал|маяк|порт\b|рыб|лодоч|мостк|корабельн|шлюз|паром/i, AWAY = /мельниц|кладбищ|погост|виселиц|рудник|шахт|каменолом|пасек|хутор|курган|солян(ой|ые) (двор|яма)|чумн/i
const STREETS = { 'кривые узкие': 'bends', 'прямая сетка': 'grid', 'кольцами вокруг центра': 'rings', 'вдоль берега': 'shore', 'каналы': 'canal' }, LOTS = { 'стенка к стенке': 'row', 'отдельные дома с дворами': 'yards', 'замкнутые дворы': 'court', 'террасы на склоне': 'row' }

const mode = process.argv[2], only = mode === 'all' && process.argv[4] && new Set(readFileSync(process.argv[4], 'utf8').split(/\s+/))
if (mode === 'apply') await apply()
else if (mode === 'all' && !process.send) {
  const n = +(process.argv[3] ?? 10), slugs = readdirSync(DIR).filter((f) => f.endsWith('.plan.json')).map((f) => f.slice(0, -10)).filter((q) => !only || only.has(q)), t0 = Date.now()
  mkdirSync(OUT, { recursive: true })
  let done = 0, bad = []
  // большие города первыми: иначе последний поток досчитывает столицу в одиночку
  const size = new Map(slugs.map((s) => [s, readFileSync(DIR + s + '.plan.json').length])); slugs.sort((a, b) => size.get(b) - size.get(a))
  const queue = slugs.slice()
  await Promise.all(Array.from({ length: n }, () => new Promise((ok) => {
    const c = fork(fileURLToPath(import.meta.url), ['worker'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] }), next = () => { const s = queue.splice(0, queue.length > 3000 ? 4 : 12); s.length ? c.send(s) : c.disconnect() }
    c.on('message', (m) => { if (m.ready) return next(); done += m.n; bad.push(...m.bad); if (floor(done / 400) !== floor((done - m.n) / 400)) console.log(`${done} из ${slugs.length}, ${round((Date.now() - t0) / 1000)} с`); next() })
    c.on('exit', ok)
  })))
  console.log('готово', done, 'за', round((Date.now() - t0) / 1000), 'с; ошибок', bad.length); for (const b of bad.slice(0, 30)) console.log(b)
} else if (mode === 'worker') {
  const W = await world()
  process.on('message', async (list) => { const bad = []; for (const s of list) try { await make(W, s) } catch (e) { bad.push(s + ': ' + e.stack.split('\n').slice(0, 3).join(' ')) } process.send({ n: list.length, bad }) })
  process.send({ ready: 1 })
} else if (mode === 'stale') {
  // какие из готовых планов расходятся с нынешними правилами местности и воды; список — в файл
  const W = await world(), list = [], bad = new Set((process.argv[4] ?? '').split(','))
  const [part, parts] = (process.argv[5] ?? '0/1').split('/').map(Number)
  for (const [k, f] of readdirSync(OUT).filter((f) => f.endsWith('.plan.json')).entries()) {
    if (k % parts !== part) continue
    const slug = f.slice(0, -10), S = JSON.parse(readFileSync(`${OUT}/${f}`, 'utf8')).scene, at = W.at.get('map-city-' + slug); if (!S.env || !at) continue
    const e = envOf(W, at.x, at.y), d = (a, b) => [...a].reduce((s, c, i) => s + abs(c - b[i]), 0) / 9 / a.length
    if (bad.has(slug) || d(e.f, S.env.f) > 0.045 || d(e.m, S.env.m) > 0.045 || (e.tint && S.tint && [1, 3, 5].reduce((s, i) => s + abs(parseInt(e.tint.slice(i, i + 2), 16) - parseInt(S.tint.slice(i, i + 2), 16)), 0) > 14)) list.push(slug)
  }
  writeFileSync(process.argv[3], list.join('\n')); console.log('пересобрать', list.length)
} else if (mode) {
  mkdirSync(OUT, { recursive: true })
  const W = await world()
  for (const s of process.argv.slice(2)) { const t = Date.now(), r = await make(W, s); console.log(s, r, Date.now() - t, 'мс') }
}

/** Всё, что нужно потоку: мир, карты местности, генератор и правила движка о размерах зданий */
async function world() {
  const w = JSON.parse(readFileSync(ROOT + 'world.json', 'utf8')), at = new Map(), states = new Map(w.states.map((s) => [s.id, s]))
  for (const p of w.provinces) if (p.cityMapId && p.settlement) at.set(p.cityMapId, { x: p.settlement.x, y: p.settlement.y, type: p.settlement.type, state: p.owners?.at(-1)?.[1] ?? p.state, terrain: p.terrain })
  const capital = new Map()
  // у села без провинции точка своя, а не достопримечательности, которая открывает тот же план
  const own = new Map(w.maps.map((m) => [m.id, m.placeId])), rank = (p) => (p.id === 'settlement-' + p.innerMapId?.slice(9) ? 0 : p.id === own.get(p.innerMapId) ? 1 : /^(landmark|temple|battle|ruins?|tower|dungeon|cave|camp|monument)$/.test(p.base.type) ? 3 : 2)
  for (const p of [...w.places].sort((a, b) => rank(a) - rank(b))) if (p.mapId === 'world' && p.innerMapId) { if (!at.has(p.innerMapId)) at.set(p.innerMapId, { x: p.x, y: p.y, type: p.base.type, state: p.base.stateId }); if (p.base.type === 'capital') capital.set(p.innerMapId, p) }
  const inner = new Map(); for (const p of w.places) if (p.mapId?.startsWith('map-city-')) (inner.get(p.mapId) ?? inner.set(p.mapId, []).get(p.mapId)).push(p)
  const looks = Object.fromEntries(Object.values(JSON.parse(readFileSync('docs/города/стили-стран.json', 'utf8'))).map((v) => [v['страна'], v]))
  const cache = `node_modules/.cache/city-rebuild-${process.pid}.mjs`
  await build({ stdin: { contents: `export { monumentKind, MON_SIZE } from './src/renderer/src/city3dMonuments'; export { namedLandmark } from './src/renderer/src/city3d/landmarks'; export { STYLES, CUSTOM_MODULES } from './src/renderer/src/city3d'`, resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', outfile: cache, logLevel: 'error', external: [], plugins: [{ name: "url", setup(b) { b.onResolve({ filter: /\?(url|worker|raw|inline)/ }, (a) => ({ path: a.path, namespace: "none" })); b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "export default null" })) } }], loader: { '.webp': 'empty', '.png': 'empty', '.svg': 'empty', '.bin': 'empty', '.glb': 'empty' } })
  const engine = await import(pathToFileURL(cache)), forge = {}
  for (const f of ['make', 'plan', 'options', 'shape']) Object.assign(forge, await import(pathToFileURL(`${FORGE}/src/city/${f}.js`)))
  const maps = await loadGrowMaps(), land = await loadWorldTerrain(), lakes = maps.lakes
  return { w, at, states, capital, inner, looks, engine, forge, maps, land, wetAt: (x, y) => { const q = sampleTerrain(land, x, y); return !q.land || lakes[clamp(round(y * land.k), 0, land.h - 1) * land.w + clamp(round(x * land.k), 0, land.w - 1)] > 0 }, byId: new Map(w.maps.map((m) => [m.id, m])) }
}

/** Сам рисунок карты мира вокруг точки: где нарисованы кроны и какого цвета земля */
function pictureOf(W, x, y) {
  const K = 4, R = ENV_UNITS + 2, n = R * 2 * K, w = 32768, x0 = clamp(round(x * K) - n / 2, 0, w - n), y0 = clamp(round(y * K) - n / 2, 0, 18688 - n), b = Buffer.alloc(n * n * 3)
  W.pic ??= openSync('source-maps/base-render.rgb')
  for (let j = 0; j < n; j++) readSync(W.pic, b, j * n * 3, n * 3, ((y0 + j) * w + x0) * 3)
  const tree = new Uint8Array(n * n), rock = new Uint8Array(n * n); let r = 0, g = 0, l = 0, c = 0
  for (let i = 0; i < n * n; i++) { const [p, q, s] = [b[i * 3], b[i * 3 + 1], b[i * 3 + 2]]; if (s > q + 6 && s > p + 12 || s > p + 10 && q > p + 10 && s > q * 0.86) continue; /* глубина и бирюзовое мелководье */ if (q > p * 1.16 && q > s * 1.1) tree[i] = 1; else if (s > p * 0.73 || p + q + s > 540) rock[i] = 1; if (!tree[i] && hypot(i % n - n / 2, floor(i / n) - n / 2) < 9 * K) { r += p; g += q; l += s; c++ } }
  return { snow: c > 60 && (r + g + l) / c > 500 && l / r > 0.84, tint: c > 60 ? '#' + [r, g, l].map((v) => round(v / c).toString(16).padStart(2, '0')).join('') : '#7f8a55', at: (wx, wy, step) => { let s = 0, k = 0, m = 0; for (let j = floor((wy - step / 2) * K) - y0; j < (wy + step / 2) * K - y0; j++) for (let i = floor((wx - step / 2) * K) - x0; i < (wx + step / 2) * K - x0; i++) if (i >= 0 && j >= 0 && i < n && j < n) { s += tree[j * n + i]; k += rock[j * n + i]; m++ } return m ? [s / m, k / m] : [0, 1] } }
}

/** Местность вокруг точки: доли леса и гор по клеткам, цифрой 0–9 */
function envOf(W, x, y) {
  const f = [], m = [], step = (ENV_UNITS * 2) / (ENV - 1), pic = pictureOf(W, x, y)
  for (let j = 0; j < ENV; j++) for (let i = 0; i < ENV; i++) {
    const wx = x + (i - (ENV - 1) / 2) * step, wy = y + (j - (ENV - 1) / 2) * step; let a = 0, b = 0, n = 0; const [see, rock] = pic.at(wx, wy, step)
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      const px = wx + (u * step) / 3, py = wy + (v * step) / 3, q = sampleTerrain(W.land, px, py); n++
      if (W.wetAt(px, py)) continue
      a += q.cls === 2 ? 1 : q.cls === 4 ? 0.1 : q.cls === 3 ? 0.15 : q.cls === 5 ? 0.05 : q.cls === 6 ? 0 : 0.06
      b += q.cls === 5 ? 1 : q.cls === 4 ? 0.8 : q.cls === 3 ? 0.18 : 0
    }
    f.push(round(min(1, max((a / n) * 0.12, see * 1.3 - 0.04)) * 9)); m.push(round((b / n) * min(1, 0.12 + rock * 1.1 + see * 0.16) * 9))
  }
  return { f: f.join(''), m: m.join(''), tint: pic.tint, snow: pic.snow }
}

/** Вода у города: берег и русло такими, какие они на карте, в долях размера города */
function waterOf(W, x, y, port) {
  const river = riverVec(W.maps, x, y, RIVER_AT), sea0 = seaAt(W.maps, x, y), sea = sea0 && sea0.near <= COAST_AT ? sea0 : null, out = {}
  if (sea) {
    // направление — на ближайшую воду, а не на середину всего моря вокруг
    let sx = 0, sy = 0, first = 99
    for (let d = 0.5; d < min(first + 3, 20); d += 0.5) for (let i = 0; i < 72; i++) { const q = (i * PI) / 36; if (W.wetAt(x + cos(q) * d, y + sin(q) * d)) { first = min(first, d); const w = 1 / (0.5 + d - first); sx += cos(q) * w; sy += sin(q) * w } }
    const clear = hypot(sx, sy) > 1.5, a = clear ? atan2(sy, sx) : (sea.angle * PI) / 180, V = [cos(a), sin(a)], U = [sin(a), -cos(a)], K = 1 / 7 // единица карты — седьмая часть города
    const line = (s) => { const v = []; for (let t = -28; t <= 28; t += 1) { const wet = (k) => W.wetAt(x + U[0] * t + s * V[0] * k, y + U[1] * t + s * V[1] * k); let d = 0; if (wet(0)) while (d > -26 && wet(d)) d -= 0.5; else while (d < 40 && !wet(d)) d += 0.5; v.push(d) } return v }
    const near = line(1)
    // дальний берег: своя суша кончается там, где за городом снова вода; чужой остров за проливом сюда не относится
    const own = line(-1), fb = min(...own.slice(22, 35).map((d) => (d < 0 ? 40 : d))), island = fb <= COAST_AT + 4
    const far = own.map((d, i) => { if (d >= 0) return d; const t = i - 28, wet = (k) => W.wetAt(x + U[0] * t - V[0] * k, y + U[1] * t - V[1] * k); let k = 0; while (k < 26 && wet(k)) k += 0.5; if (k > min(25, fb)) { if (island) near[i] = -26; return null } while (k < 40 && !wet(k)) k += 0.5; return k })
    for (let i = 0; i < far.length; i++) if (far[i] === null) for (let j = 1; j < 57; j++) { const v = own[i - j] >= 0 ? own[i - j] : own[i + j] >= 0 ? own[i + j] : null; if (v !== null) { far[i] = v; break } }
    const base = max(0, min(...near.slice(24, 33))), sm = (v) => v.map((_, i) => { let q = 0, n = 0; for (let j = -2; j <= 2; j++) if (v[i + j] !== undefined) { q += v[i + j]; n++ } return q / n })
    out.angle = a; out.shore = { step: K, ...(min(sea.near, first) <= max(3, port) ? {} : { gap: +max(0.06, (min(sea.near, first) - 3) / 7).toFixed(2) }), v: sm(near.map((d) => clamp((d - base) * K, -6, 5))) }
    if (island && far.slice(18, 39).filter((d) => d < fb + 14).length >= 17) out.back = { step: K, gap: +max(0.1, (fb - 3) / 7).toFixed(2), v: sm(far.map((d) => clamp(((d ?? fb) - max(0, fb)) * K, -6, 5))) }
  }
  if (river) {
    // ближайшее русло и его соседние куски
    const k = W.maps.k, px = x * k, py = y * k
    if (!W.lines) W.lines = JSON.parse(readFileSync('source-maps/rivers.json', 'utf8')).lines
    let best = null
    for (const l of W.lines) for (let i = 3; i < l.length; i += 3) {
      if (max(l[i - 1], l[i + 2]) < 0.12 || abs(l[i] - px) > 40 || abs(l[i + 1] - py) > 40) continue
      const dx = l[i] - l[i - 3], dy = l[i + 1] - l[i - 2], t = clamp(((px - l[i - 3]) * dx + (py - l[i - 2]) * dy) / (dx * dx + dy * dy || 1), 0, 1), qx = l[i - 3] + t * dx, qy = l[i - 2] + t * dy, d = hypot(px - qx, py - qy)
      if (!best || d < best.d) best = { d, l, i, qx, qy, dx, dy, hw: (l[i - 1] + l[i + 2]) / 2 }
    }
    if (best) {
      const pts = [], K = 1 / 7 / k; for (let i = 0; i < best.l.length; i += 3) pts.push([best.l[i], best.l[i + 1]])
      const c = best.i / 3, take = (d) => { const r = []; let p = [best.qx, best.qy], len = 0; for (let i = d > 0 ? c : c - 1; i >= 0 && i < pts.length && len < 24 * k; i += d) { len += hypot(pts[i][0] - p[0], pts[i][1] - p[1]); p = pts[i]; r.push([(p[0] - best.qx) * K, (p[1] - best.qy) * K]) } return r }
      let side = [best.qx - px, best.qy - py], l = hypot(...side)
      if (l < 0.4) { side = [-best.dy, best.dx]; l = hypot(...side); if (out.angle !== undefined && side[0] * cos(out.angle) + side[1] * sin(out.angle) > 0) side = [-side[0], -side[1]] }
      const raw = [...take(-1).reverse(), [0, 0], ...take(1)], line = []
      for (const p of raw) if (!line.length || hypot(p[0] - line.at(-1)[0], p[1] - line.at(-1)[1]) > 0.16) line.push(p)
      if (line.length > 1) out.flow = { ...((port >= 8 && !out.shore) || (best.d - best.hw) / k <= 3 ? {} : { gap: +max(0.05, ((best.d - best.hw) / k - 2.5) / 7).toFixed(2) }), side: [side[0] / l, side[1] / l], pts: line, w: clamp(0.75 + best.hw * 0.35, 0.8, 1.9) }
      out.river = river
    }
  }
  return out
}


export async function make(W, slug) {
  const id = 'map-city-' + slug, P = JSON.parse(readFileSync(DIR + slug + '.plan.json', 'utf8')), S = P.scene, name = W.byId.get(id).name.replace(/ — план города$/, ''), at = W.at.get(id) ?? (S.terrain && { x: S.terrain.wx, y: S.terrain.wy, type: 'town' })
  if (!at) return 'карта без точки в мире'
  const { x, y } = at, h = hash(slug), pick = (l, n = 0) => l[(h >>> n) % l.length], here = sampleTerrain(W.land, x, y), env = envOf(W, x, y), places = W.inner.get(id) ?? []
  // старый масштаб и середина
  const k0 = S.metric && S.s > 0 ? S.s : clamp(sqrt(P.buildings.map((b) => area(b, 2)).sort((a, b) => a - b)[P.buildings.length >> 1] / 62), 0.6, 12), C0 = P.buildings.map((b) => mid(b, 2)), cx0 = C0.reduce((s, p) => s + p[0], 0) / C0.length, cy0 = C0.reduce((s, p) => s + p[1], 0) / C0.length
  const R0 = max(30, C0.map((p) => hypot(p[0] - cx0, p[1] - cy0)).sort((a, b) => a - b)[floor(C0.length * 0.92)]), rel = (px, py) => [(px - cx0) / R0, (py - cy0) / R0]
  const near = [0, 60, 120, 180, 240, 300].map((a) => sampleTerrain(W.land, x + 8 * cos((a * PI) / 180), y + 8 * sin((a * PI) / 180)).h), drop = max(...near, here.h) - min(...near, here.h)
  const high = env.m.split('').reduce((s, v) => s + +v, 0) / 9 / env.m.length, rocky = (here.cls === 4 || here.cls === 5) && high > 0.24, hills = !rocky && (here.cls >= 3 && here.cls <= 5 || drop > 22), terrain = await extractTerrainPatch(x, y)
  if (KEEP.test(S.style) || (HARBOR.has(S.style) && S.planks?.some((q) => q.w / k0 >= 8))) {
    // своя планировка: приводим в согласие с картой только окрестности
    if (!/^(deep|grotta|kranz)/.test(S.style)) Object.assign(S, { ...(env.tint ? { tint: env.tint } : {}), env: { n: ENV, k: envStep(P.w / k0, P.h / k0), c: [round(cx0), round(cy0)], f: env.f, m: env.m } })
    writeFileSync(`${OUT}/${slug}.plan.json`, JSON.stringify(P)); writeFileSync(`${OUT}/${slug}.link.json`, JSON.stringify({ keep: 1 })); return 'своя планировка'
  }
  const type = at.type, water = waterOf(W, x, y, type === 'port' || type === 'fishing' ? 14 : [...(P.landmarks ?? []).map((q) => q.name), ...places.map((q) => q.base.name)].some((n) => /гаван|верф|пристан|причал|корабельн|(^|\s)порт($|\s)/i.test(n)) ? 8 : 0), _ = process.env.WATER && console.log(slug, JSON.stringify(water).slice(0, 700)), atSea = water.shore && !water.shore.gap, atRiver = water.flow && !water.flow.gap, look = W.looks[W.states.get(at.state)?.base.name ?? ''] ?? W.looks[S.country] ?? {}, N0 = P.buildings.length, cap = W.capital.get(id), N = round(max(N0, cap ? 420 : { city: 170, port: 110, town: 70, castle: 34, temple: 30, tower: 22 }[type] ?? 14))
  const big = N >= 150, wild = env.f.split('').reduce((s, v) => s + +v, 0) / 9 / env.f.length
  let gx = 0, gy = 0; for (let a = 0; a < 24; a++) for (const r of [8, 14]) { const dx = cos((a * PI) / 12), dy = sin((a * PI) / 12), q = sampleTerrain(W.land, x + dx * r, y + dy * r), v = q.h + (q.cls === 5 ? 60 : q.cls === 4 ? 45 : 0); gx += v * dx; gy += v * dy }
  const grow = growFor(W.maps, { x, y, type }, {}).why, exits = [...(grow.match(/дороги ([^;]*)/)?.[1] ?? '').matchAll(/(\d+)/g)].map((m) => (+m[1] * PI) / 180).slice(0, 6)
  // ---- именные здания ----
  const own = new Map(), get = (b) => own.get(b) ?? own.set(b, { b, names: new Set() }).get(b)
  for (const q of S.sites ?? []) if (P.buildings[q.b]) { const o = get(q.b); o.kind = q.kind; if (q.name) o.names.add(q.name) }
  for (const q of P.landmarks ?? []) if (P.buildings[q.b]) get(q.b).names.add(q.name)
  for (const q of places) if (q.building != null && P.buildings[q.building]) { const o = get(q.building); o.names.add(q.base.name); o.type ??= q.base.type }
  let blank = 0; P.buildings.forEach((b, i) => { if (b[1] === 1 && !own.has(i) && blank++ < 2) get(i) })
  const E = W.engine, town = N < 60 ? 0.42 : N < 150 ? 0.62 : N < 500 ? 0.84 : 1, rural = N < 60, plots = [], keepish = /замок|замка|цитадел|крепост|гнездо|кастел|касба|острог|форт\b/i
  const land = W.states.get(at.state)?.base.name, giant = [...own.values()].map((o) => [...o.names].find((n) => GIANTS[0][0].test(n))).find(Boolean), white = [...own.values()].some((o) => [...o.names].some((n) => /замок монстаргов|белая цитадель/i.test(n)))
  const wonder = white ? ['whitecitadel', [...own.values()].flatMap((o) => [...o.names]).find((n) => /замок монстаргов|белая цитадель/i.test(n)), 290 / 150 / max(town, 0.8)] : giant ? [GIANTS[0][1][0], giant, GIANTS[0][1][2]] : cap && CAPITALS[land] ? CAPITALS[land] : land === 'Империя' && S.style === 'empire' && N >= 420 ? IMPERIAL : null
  let castle = false
  for (const o of own.values()) {
    const label = [...o.names][0] ?? '', all = [...o.names].join(' '), custom = E.CUSTOM_MODULES[S.style]?.customMonSize?.(label, N, S.style) ?? null, known = E.monumentKind(label, N) ?? E.namedLandmark(label, !rural), b = P.buildings[o.b], [u, v] = rel(...C0[o.b]), d = hypot(u, v), q = 1 / max(1, d / 0.92)
    let site = o.kind && o.kind !== 'landmark' ? o.kind : keepish.test(all) || (o.type === 'castle' && !known) ? 'castle' : null
    if (custom) site = 'landmark'
    else if (site === 'castle') { if (castle && !o.kind) site = known ? 'landmark' : null; else { castle = true } }
    else if (!site && known) site = 'landmark'
    else if (!site && o.type === 'temple' && big && d < 0.7 && ![...own.values()].some((z) => z.kind === 'cathedral')) site = null
    const size = custom ?? (site === 'cathedral' ? [52, 28] : site === 'townhall' ? [40, 24] : site === 'castle' ? [58, 48] : known === 'market' ? [24, 13] : known ? E.MON_SIZE[known] : null), side = sqrt(area(b, 2)) / k0
    const L = size ? max(9, size[0] * (known === 'whitecitadel' ? 1 : town)) : clamp(side * 1.25, 9, big ? 26 : 17), Wd = size ? max(8, size[1] * (known === 'whitecitadel' ? 1 : town)) : clamp(side * 0.85, 7, big ? 18 : 12)
    const out = AWAY.test(all) || (d > 1.3 && !size)
    plots.push({ id: o.b, name: label, special: b[1], site: site === 'castle' && rocky && !o.kind ? 'castle' : site, kind: site === 'cathedral' || o.type === 'temple' ? 'cathedral' : site ?? 'plot', rule: site === 'castle' ? 'castle' : site === 'townhall' ? 'townhall' : site === 'cathedral' || (o.type === 'temple' && d < 0.6) ? 'cathedral' : known === 'market' || known === 'bank' ? known : null, L, W: Wd, at: [u * q, v * q], zone: out ? 'out' : 'in', near: WATERY.test(all) ? 'water' : null, big: L * Wd })
  }
  if (S.citadel >= 0 && !castle) { const c = rel(...mid(S.walls[S.citadel].r)); plots.push({ id: -1, name: '', special: 1, site: pick(rocky ? ['burg', 'burg', 'castle', 'ring'] : ['castle', 'castle', 'rampart', 'ring'], 3), kind: 'castle', rule: 'castle', L: 58 * town, W: 48 * town, at: c, zone: 'in', big: 1e5 }) }
  plots.sort((a, b) => b.big - a.big)
  if (wonder) {
    const [kind, label, k = 1, footprint = kind] = wonder, [L, Wd] = W.forge.MON_SIZE[footprint], z = k * max(town, 0.8), old = plots.findIndex((q) => q.name === label), q = old >= 0 ? plots.splice(old, 1)[0] : { id: -2, name: label, special: 1 }
    plots.unshift({ ...q, site: kind, kind: 'plot', rule: null, L: L * z, W: Wd * z, at: [0, 0], zone: 'in', near: null })
  }
  // ---- облик улиц ----
  const lots = S.lots === 'piles' ? 'row' : S.lots ?? LOTS[look['застройка']] ?? pick(['row', 'court', 'yards'], 5), walled = (S.walls ?? []).some((_, i) => i !== S.citadel), has = (re) => plots.some((q) => re.test(q.name)), wet = atSea || atRiver
  let streets = S.pattern ?? STREETS[look['улицы']] ?? pick(['bends', 'rings', 'grid'], 7)
  if (streets === 'canal' && !atRiver) streets = atSea ? 'shore' : 'bends' // каналы питает только настоящая река
  if (rocky && streets !== 'terrace' && h % 5 < 3) streets = 'terrace'
  else if (atSea && streets !== 'grid' && h % 4 < 2) streets = 'shore'
  const extra = [], add = (kind, re, on) => { if (on && !has(re)) extra.push(kind) }
  add('market', /рынок|торг|базар|сук\b/i, N >= 220); add('warehouse', /склад|пакгауз|амбар/i, wet && (type === 'port' || N > 300) && N >= 90); add('shipyard', /верф|корабельн/i, !!atSea && (type === 'port' || N > 350) && N >= 90); add('lighthouse', /маяк|свеча/i, !!atSea && type === 'port')
  const dry = here.cls === 6, outside = [...(dry || env.snow ? [] : ['farm']), ...(N > 40 ? ['barn', 'smithy'] : []), ...(N > 60 ? ['inn', 'graveyard'] : []), ...(!dry && N > 50 ? ['cowshed', 'pigsty'] : []), ...(atRiver && !has(/мельниц/i) && h % 3 ? ['watermill'] : !has(/мельниц/i) && !rocky && N > 40 ? ['mill'] : []), ...(wild > 0.4 && N > 30 && h % 3 ? ['sawmill'] : []), ...(rocky && N > 40 ? [pick(['mine', 'quarry'], 9)] : []), ...(atRiver && N > 200 ? ['tannery'] : [])].filter((q) => !(q === 'inn' && has(/постоял|трактир|караван/i)) && !(q === 'smithy' && has(/кузн|горн/i)))
  const o = {
    ...W.forge.DEFAULTS, name, seed: slug, culture: 'empire', houses: N, form: pick(['blob', 'round', 'blob', 'bean', 'drop', 'hexagon', 'cross', 'square'], 11), streets, stretch: 1 + (h % 80) / 100, axis: exits[0] !== undefined ? round((exits[0] * 180) / PI) : (h % 180) - 90,
    roads: clamp(exits.length || 2, big ? 3 : 2, 5), water: water.shore ? 'sea' : water.flow ? 'river' : 'none', land: rocky ? 'rocky' : hills ? 'hills' : 'plain', forest: wild, around: N > 900 ? 'near' : 'mid', fields: env.snow ? 0 : dry ? 0.35 : rocky ? 0.45 : wild > 0.7 ? 0.6 : 1, lots: N > 700 && lots === 'yards' ? 'court' : lots, walls: walled ? 'wall' : 'none', castle: 'none', wonder: 'none', temple: false, hall: false,
    extra, outside, up: atan2(gy, gx), plots, quarters: (P.districts ?? []).map((q) => { const [u, v] = rel(q.x, q.y); return { name: q.name, a: atan2(v, u), d: hypot(u, v) } }),
    hand: { real: 1, roads: exits.map((a) => [cos(a), sin(a)]), ...(water.shore ? { shore: water.shore } : {}), ...(water.back ? { back: water.back } : {}), ...(water.flow ? { flow: water.flow } : {}) },
    ...(water.shore ? { toWater: water.angle } : water.flow ? { toWater: atan2(water.flow.side[1], water.flow.side[0]) } : {})
  }
  const t0 = performance.now(), city = W.forge.makeCity(o), t1 = performance.now(), T = city.scene, B = city.buildings, link = {}, taken = new Set(T.sites.map((q) => q.b)), C = B.map((b) => mid(b, 2)), mx = C.reduce((s, p) => s + p[0], 0) / C.length, my = C.reduce((s, p) => s + p[1], 0) / C.length, R1 = city.seedPlan.R * T.s
  for (const b of Object.values(city.plots)) taken.add(b)
  let lost = 0
  // кому не нашлось участка — ближайший к прежнему месту дом
  for (const q of plots) { let b = city.plots[q.id]; if (b === undefined) { if (q.id < 0) continue; lost++; let best = 1e18; C.forEach((c, i) => { const d = hypot(c[0] - mx - q.at[0] * R1, c[1] - my - q.at[1] * R1) - area(B[i], 2) * 0.05; if (d < best && !taken.has(i)) (best = d), (b = i) }); taken.add(b); B[b][1] = q.special; if (q.name) city.landmarks.push({ b, name: q.name }) } link[q.id] = b }
  const px = (v) => round(v * 10) / 10, move = {}, sq = T.squares[0] ? mid(T.squares[0]) : [mx, my]
  for (const q of places) {
    if (q.building != null && link[q.building] !== undefined) { const b = link[q.building]; move[q.id] = [px(C[b][0]), px(C[b][1]), b] }
    else if (/статуя|памятник|плац|площад|помост|столб|колодец/i.test(q.base.name)) { const a = (Object.keys(move).length * 2.4) % 6.28; move[q.id] = [px(sq[0] + cos(a) * 5 * T.s), px(sq[1] + sin(a) * 5 * T.s)] }
    else { const [u, v] = rel(q.x, q.y), d = max(1, hypot(u, v)); move[q.id] = [px(clamp(mx + (u / d) * R1, 20, city.w - 20)), px(clamp(my + (v / d) * R1, 20, city.h - 20))] }
  }
  const line = (q) => ({ r: q.r, w: q.w })
  const scene = {
    s: T.s, metric: true, style: S.style, ...(S.country ? { country: S.country } : {}), forest: +clamp(wild, 0.02, 0.75).toFixed(3), ...(rocky ? { rocky: 1 } : hills ? { hills: 1 } : {}), ...(S.grand ? { grand: S.grand } : {}), ...(S.roof ? { roof: S.roof } : {}), ...(S.ruins ? { ruins: S.ruins } : {}),
    ...(env.tint ? { tint: env.tint } : {}), ...(env.snow ? { snow: 1 } : {}), dense: 1, scale: N < 60 ? 'village' : N < 220 ? 'town' : 'city', lots: o.lots, pattern: o.streets, world: 1, tower: S.tower ?? 4.5, droof: T.dist.map((_, i) => S.droof?.[i] ?? null), citadel: -1, dist: T.dist, water: T.water, fields: T.fields, greens: T.greens, squares: T.squares,
    walls: T.walls, roads: T.roads.map(line), rivers: T.rivers.map(line), planks: T.planks.map(line), bridges: T.bridges.map(line), ...(T.outline ? { outline: T.outline } : {}), gates: T.gates, sites: T.sites.map(({ why, ...q }) => q), terrain, env: { n: ENV, k: envStep(city.w / T.s, city.h / T.s), c: [round(mx), round(my)], f: env.f, m: env.m }
  }
  const plan = { w: city.w, h: city.h, districts: city.districts.map(({ name, x, y }) => ({ name, x: round(x), y: round(y) })), buildings: B, scene, landmarks: city.landmarks }
  writeFileSync(`${OUT}/${slug}.plan.json`, JSON.stringify(plan)); writeFileSync(`${OUT}/${slug}.link.json`, JSON.stringify({ w: plan.w, h: plan.h, move, lost, river: !!water.flow, sea: !!water.shore }))
  // ---- рисунок ----
  city.options = { ...city.options, culture: S.style, seed: slug, land: o.land }
  city.scene = { ...T, ...scene, sites: T.sites, trees: S.style === 'jaka' || dry ? 0.25 : 1 }
  if (N < 120) city.districts = city.districts.filter((q) => !/^слобода \d|^$/i.test(q.name) && q.name !== name)
  const ink = { STYLES: S.roof ? { [S.style]: { roof: S.roof } } : E.STYLES, look: 'color', land: env.tint }, sheet = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${city.w}" height="${city.h}" viewBox="0 0 ${city.w} ${city.h}">${body}</svg>`)
  let wild2 = null
  const base = sheet(W.forge.drawPlan(city, { ...ink, part: 'base', wild: (q) => (wild2 = q) })), names = sheet(W.forge.drawPlan(city, { ...ink, part: 'names' }) + `<rect x="6" y="6" width="${city.w - 12}" height="${city.h - 12}" fill="none" stroke="#2a1d12" stroke-width="5"/><rect x="15" y="15" width="${city.w - 30}" height="${city.h - 30}" fill="none" stroke="#2a1d12" stroke-width="1.5"/>`), t2 = performance.now()
  const { data, info } = await sharp(base).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  await stamp(W, data, info, wild2)
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).composite([{ input: names }]).removeAlpha().webp({ quality: 24, effort: 5 }).toFile(`${OUT}/${slug}.webp`)
  return `${type} ${N0}→${B.length} ${o.water} ${o.land} лес ${wild.toFixed(2)} участков ${plots.length}, без места ${lost} | план ${round(t1 - t0)} рисунок ${round(t2 - t1)} растр ${round(performance.now() - t2)}`
}
/** Деревья и горы печатями: девять тысяч кружков в SVG рисуются секунды, готовые картинки — мгновенно */
async function stamp(W, data, info, { trees, peaks }) {
  const w = info.width, h = info.height, F = W.forge
  const put = (s, x, y) => { const x0 = round(x - s.w / 2), y0 = round(y - s.h / 2); for (let j = max(0, -y0); j < s.h && y0 + j < h; j++) for (let i = max(0, -x0); i < s.w && x0 + i < w; i++) { const p = (j * s.w + i) * 4, a = s.d[p + 3]; if (!a) continue; const q = ((y0 + j) * w + x0 + i) * 4; for (let c = 0; c < 3; c++) data[q + c] += ((s.d[p + c] - data[q + c]) * a) / 255 } }
  const cut = async (key, sw, sh, body) => (W.stamps ??= new Map()).get(key) ?? (W.stamps.set(key, await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}">${body}</svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }).then((q) => ({ d: q.data, w: q.info.width, h: q.info.height }))), W.stamps.get(key))
  for (const p of peaks) { const a = round(p.a / 6) * 6, tall = round((p.h / p.a) * 4) / 4, k = p.k.map((v) => round(v * 2) / 2), H = a * tall, sw = a * 2 + 8, sh = round(H * 1.12 + 10); put(await cut(`p${a} ${tall} ${k} ${p.snow}`, sw, sh, F.peak({ x: sw / 2, y: H + 4, a, h: H, k, snow: p.snow }, F.LOOK.color, 'color')), p.x, p.y - H - 4 + sh / 2) }
  for (const [x, y, r0, k] of trees) { const r = max(2, round(r0 * 2) / 2), sw = ceil(r * 3.4) + 4, c = sw / 2, q = r * 0.42; put(await cut(`t${r} ${k}`, sw, sw, `<circle cx="${c + r * 0.4}" cy="${c + r * 0.5}" r="${r}" fill="#141c0c" opacity=".24"/><circle cx="${c}" cy="${c}" r="${r}" fill="${F.LOOK.color.wood[k]}" stroke="#2c3d1c" stroke-width=".9"/><circle cx="${c - r * 0.25}" cy="${c - r * 0.3}" r="${q}" fill="${F.LOOK.color.leaf}" opacity=".55"/>`), x, y) }
}
/** Метров на клетку местности: край сетки приходится на горизонт 3D-вида */
function envStep(w, h) { return +(((max(w, h) / 2 + max(350, max(w, h) * 0.6)) * 2) / (ENV - 1)).toFixed(2) }

async function apply() {
  const w = JSON.parse(readFileSync(ROOT + 'world.json', 'utf8')), maps = new Map(w.maps.map((m) => [m.id, m])), places = new Map(w.places.map((p) => [p.id, p]))
  let n = 0, kept = 0
  for (const f of readdirSync(OUT)) {
    if (!f.endsWith('.link.json')) continue
    const slug = f.slice(0, -10), L = JSON.parse(readFileSync(`${OUT}/${f}`, 'utf8'))
    copyFileSync(`${OUT}/${slug}.plan.json`, `${DIR}${slug}.plan.json`)
    if (L.keep) { kept++; continue }
    copyFileSync(`${OUT}/${slug}.webp`, `${DIR}${slug}.webp`)
    Object.assign(maps.get('map-city-' + slug), { width: L.w, height: L.h })
    for (const [id, [x, y, b]] of Object.entries(L.move)) { const p = places.get(id); p.x = x; p.y = y; if (b !== undefined) p.building = b }
    n++
  }
  writeFileSync(ROOT + 'world.json', JSON.stringify(w, null, 1))
  console.log('перестроено', n, 'своя планировка', kept)
}

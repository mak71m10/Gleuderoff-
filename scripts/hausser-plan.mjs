// План Хауссера по эскизу автора (02.11.2026): круглый город в стене, в центре — Дистрикт Альфа (владения
// Монстаргов), вокруг по часовой стрелке от верха — Омега (трущобы), Матра (горожане), Дельта (знать и
// министерства, замок Верховного совета у границы с Альфой), Бета (генералитет), Браво (цеха).
// Генератор Watabou такую планировку не строит, поэтому план собирается здесь — в том же формате, что и его
// выгрузка (FeatureCollection, ось y вверх), и дальше рисуется общим кодом scripts/city-maps.mjs.
// У каждого дистрикта свой узор улиц (сетка, кольца, лабиринт) и свой цвет крыш, как на эскизе.
// За стеной у каждых ворот — предместье вдоль тракта (около трети домов: столица переросла свою стену).
// Примечательные здания стоят там, где их ставит этот план (фича landmarks), а не по правилам lore/cities.mjs:
// так они разнесены по городу не ближе 12% ширины плана (правило П8 scripts/city-check.mjs).

const rnd = (seed) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) >>> 0), seed / 4294967296)
const deg = Math.PI / 180
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)]
const inside = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c } return c }
const segDist = ([px, py], [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}
const edgeDist = (p, poly) => Math.min(...poly.map((a, i) => segDist(p, a, poly[(i + 1) % poly.length])))
const lineDist = (p, line) => Math.min(...line.slice(1).map((b, i) => segDist(p, line[i], b)))
const circle = (cx, cy, r, n = 24, a0 = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(a0 + (i / n) * 2 * Math.PI), cy + r * Math.sin(a0 + (i / n) * 2 * Math.PI)])
const ring = (pts) => [...pts, pts[0]]

const R = 800 // внешняя стена
const RA = 395 // стена Альфы
const SPAN = 35.2 // полуширина дистрикта, градусы (между ними — только бульвар)
const HOLD = 150 // радиус подножия белой цитадели
const RL = 700 // кольцо, на котором стоят примечательные здания дистриктов
const SUB = 285 // глубина предместий за стеной

/** Узоры улиц: отображение «координаты кварталов» (u, v) → точка плана */
const grid = (o, ang, warp = 0, seed = 1) => {
  const e1 = [Math.cos(ang), Math.sin(ang)], e2 = [-Math.sin(ang), Math.cos(ang)]
  const ph = [seed * 1.7, seed * 2.3, seed * 0.9, seed * 3.1]
  return (u, v) => [
    o[0] + u * e1[0] + v * e2[0] + warp * (Math.sin(v / 47 + ph[0]) + 0.6 * Math.sin(u / 29 + v / 61 + ph[1])),
    o[1] + u * e1[1] + v * e2[1] + warp * (Math.sin(u / 43 + ph[2]) + 0.6 * Math.sin(v / 31 - u / 53 + ph[3]))
  ]
}
const rings = (c, r0) => (u, v) => [c[0] + u * Math.cos(v / r0), c[1] + u * Math.sin(v / r0)]

export default function buildHausser(c) {
  const rand = rnd(c.seed ?? 977)
  const between = (a, b) => a + (b - a) * rand()
  const buildings = []
  const prisms = []
  const squares = []
  const greens = []
  const fields = []
  const roads = []
  const marks = [] // [имя, индекс в prisms]

  // ---- дистрикты: пятиугольники между бульварами ----
  // внутренний край — дуга за стеной Альфы (хорда между двумя точками срезала бы угол Альфы)
  // стена Альфы — восьмиугольник: дистрикты повторяют его грани, лугов между ними нет
  const oct = (b) => (RA * Math.cos(22.5 * deg)) / Math.cos((b - 45 * Math.round(b / 45)) * deg)
  const sectorPoly = (a) => [...Array.from({ length: 41 }, (_, i) => polar(R * 0.972, (a - SPAN + (i * 2 * SPAN) / 40) * deg)), ...Array.from({ length: 25 }, (_, i) => { const b = a + SPAN - 0.6 - (i * (2 * SPAN - 1.2)) / 24; return polar(oct(b) + 15, b * deg) })]
  const alpha = circle(0, 0, RA, 8, 22.5 * deg)
  const D = [
    { ru: 'Омега', a: -90, roof: ['#6f7a5c', '#7a8566', '#65704f', '#808b6c'], fill: '#c8c9ac' },
    { ru: 'Матра', a: -18, roof: ['#b8774f', '#c4865c', '#a96a45', '#bf7d55'], fill: '#e0cfae' },
    { ru: 'Дельта', a: 54, roof: ['#5f7891', '#6a849c', '#566e86', '#7590a8'], fill: '#d3d6cc' },
    { ru: 'Бета', a: 126, roof: ['#9a4a3c', '#a85646', '#8e4235', '#b0604e'], fill: '#dcc8b4' },
    { ru: 'Браво', a: 198, roof: ['#6b4a35', '#7a5640', '#5f412e', '#86624a'], fill: '#d2c3a8' }
  ].map((d) => ({ ...d, poly: sectorPoly(d.a) }))
  const at = (d, r, da = 0) => polar(r, (d.a + da) * deg)

  // ---- бульвары между дистриктами: от площади у замка через ворота Альфы и городские ворота в тракт ----
  // внешняя стена повёрнута на полшага башен, чтобы ворота приходились на середину пролёта, а не на башню
  const gates = D.map((d) => (d.a + 36) * deg)
  const boulevards = gates.map((a) => [polar(HOLD + 40, a), polar(R + SUB + 140, a)])
  for (const b of boulevards) roads.push({ type: 'LineString', width: 12, coordinates: b })
  const nearRoad = (p, pad) => boulevards.some((b) => segDist(p, b[0], b[1]) < 6 + pad) || roads.slice(5).some((q) => lineDist(p, q.coordinates) < q.width / 2 + pad)

  // ---- примечательные здания: заранее, чтобы кварталы обходили их место ----
  const blob = (x, y, w, h, ang) => {
    const pts = [[-w, -h], [w * 0.2, -h], [w * 0.2, -h * 0.55], [w, -h * 0.55], [w, h], [-w * 0.3, h], [-w * 0.3, h * 0.5], [-w, h * 0.5]]
    return pts.map(([u, v]) => [x + u * Math.cos(ang) - v * Math.sin(ang), y + u * Math.sin(ang) + v * Math.cos(ang)])
  }
  const keepOut = [] // [x, y, радиус] — сюда кварталы не заходят (место под здание и проход вокруг)
  const special = (name, shape, clear) => {
    const cx = shape.reduce((s, p) => s + p[0], 0) / shape.length, cy = shape.reduce((s, p) => s + p[1], 0) / shape.length
    keepOut.push([cx, cy, clear])
    if (name) marks.push([name, prisms.length])
    prisms.push(shape)
  }
  // Альфа: замок Монстаргов в середине, амфитеатр и казармы стражи по краям дистрикта
  special('Замок Монстаргов', circle(0, 0, HOLD, 32, -Math.PI / 32).map((p) => p.map((v) => Math.max(-HOLD * 0.97, Math.min(HOLD * 0.97, v)))), HOLD + 36)
  special('Амфитеатр Альфы', circle(...polar(300, 198 * deg), 40, 24), 58)
  special('Казармы Императорских стражей', blob(...polar(300, -27 * deg), 40, 28, 0), 54)
  // Дельта: замок Верховного совета прямо у стены Альфы — «Дистрикт Власти»
  const [om, ma, de, be, br] = D
  const big = (name, d, r, da, w, h) => special(name, blob(...at(d, r, da), w, h, (d.a + da + 90) * deg), Math.hypot(w, h) + 9)
  big('Замок Верховного совета', de, RA + 90, -17, 50, 36)
  big('Министерства', de, RL, 21, 42, 30)
  big('Городская библиотека', ma, RL, -19, 38, 30)
  big('Управа городской стражи', ma, RL, 18, 40, 32)
  big('Верховная ставка', be, RL, -16, 44, 34)
  big('Военная академия', be, RL, 19, 40, 30)
  big('Дом Сообщества рабочих', br, RL, -20, 40, 30)
  big('Большие цеха', br, RL, 20, 46, 26)
  big('Крысиный двор', om, RL, 20, 34, 28)
  const free = (p) => !(Math.abs(p[0]) < HOLD + 5 && Math.abs(p[1]) < HOLD + 5) && !keepOut.some(([x, y, r]) => Math.hypot(p[0] - x, p[1] - y) < r)

  /** Кварталы по узору: обходит клетки (u, v), застраивает их, оставляет здания внутри многоугольника и вне «дыр» */
  // занятые места: дом, который задел бы соседа, не ставится (зазор не меньше 0,5)
  const cells = new Map()
  const turn = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  const cross = (a, b, c, d) => turn(a, b, c) !== turn(a, b, d) && turn(c, d, a) !== turn(c, d, b)
  const near = (q, f) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); for (let i = Math.floor((Math.min(...xs) - 2) / 30); i <= Math.floor((Math.max(...xs) + 2) / 30); i++) for (let j = Math.floor((Math.min(...ys) - 2) / 30); j <= Math.floor((Math.max(...ys) + 2) / 30); j++) f(`${i}:${j}`) }
  const clash = (q) => {
    const seen = new Set(); let bad = false
    near(q, (key) => { for (const o of cells.get(key) ?? []) if (!seen.has(o) && !bad) { seen.add(o); bad = q.some((p) => inside(p, o) || edgeDist(p, o) < 1) || o.some((p) => inside(p, q) || edgeDist(p, q) < 1) || q.some((p, i) => o.some((a, j) => cross(p, q[(i + 1) % q.length], a, o[(j + 1) % o.length]))) } })
    return bad
  }
  const occupy = (q) => near(q, (key) => (cells.get(key) ?? cells.set(key, []).get(key)).push(q))
  const fill = ({ r0, map, poly, us, vs, ur, vr, street, mode, depth = 12, lot = [8, 14], holes = [], keep = 1, margin = 5, gap = 2.2, bad = () => false }) => {
    const ok = (pts) => pts.every((p) => inside(p, poly) && edgeDist(p, poly) > margin && free(p) && !bad(p) && !nearRoad(p, 3) && !holes.some(([hx, hy, hr]) => Math.hypot(p[0] - hx, p[1] - hy) < hr + 4))
    const quad = (u0, v0, u1, v1) => {
      // длинные стороны — с промежуточными точками, чтобы на кольцах дома изгибались вместе с улицей
      const n = Math.max(1, Math.round(Math.max(u1 - u0, v1 - v0) / 18))
      const pts = []
      for (let i = 0; i < n; i++) pts.push(map(u0 + ((u1 - u0) * i) / n, v0))
      for (let i = 0; i < n; i++) pts.push(map(u1, v0 + ((v1 - v0) * i) / n))
      for (let i = 0; i < n; i++) pts.push(map(u1 - ((u1 - u0) * i) / n, v1))
      for (let i = 0; i < n; i++) pts.push(map(u0, v1 - ((v1 - v0) * i) / n))
      return pts
    }
    const size = (q) => { let a = 0; q.forEach((p, i) => { const n = q[(i + 1) % q.length]; a += p[0] * n[1] - n[0] * p[1] }); return Math.abs(a) / 2 }
    const put = (q) => { if (size(q) > 34 && ok(q) && rand() < keep && !clash(q)) { occupy(q); buildings.push(q) } }
    for (let u = ur[0]; u < ur[1]; u += us)
{
      // на кольцах длина считается в метрах своей окружности: у центра кварталов меньше, а дома той же ширины
      const k = r0 ? r0 / (u + us / 2) : 1
      const vstep = r0 ? (vr[1] - vr[0]) / Math.max(4, Math.round((vr[1] - vr[0]) / k / vs)) : vs
      for (let v = vr[0]; v + vstep <= vr[1] + 1; v += vstep) {
        const u0 = u + street, u1 = u + us - street, v0 = v + street * k, v1 = v + vstep - street * k
        if (mode === 'dense') {
          // трущобы: узкий квартал в две хибары глубиной, каждая выходит в проулок
          const m = (u0 + u1) / 2 + between(-2, 2)
          for (const [a0, a1] of [[u0, m - 1.1], [m + 1.1, u1]])
            for (let b = v0; b < v1 - 4; ) {
              const db = Math.min(between(...lot), v1 - b)
              if (rand() < 0.9) put(quad(a0, b + 1.1, a1, b + db - 1.1))
              b += db
            }
        } else if (mode === 'villa') {
          // особняк посреди сада
          const gu = (u1 - u0) * 0.07, gv = (v1 - v0) * 0.07
          const g = quad(u0, v0, u1, v1)
          if (rand() < 0.07) { if (ok(g)) greens.push(g); continue }
          put(quad(u0 + gu * between(0.6, 1.4), v0 + gv * between(0.6, 1.4), u1 - gu * between(0.6, 1.4), v1 - gv * between(0.6, 1.4)))
        } else if (mode === 'hall') {
          // цеха и склады: квартал — один-два больших корпуса
          if (rand() < 0.5) put(quad(u0 + 2, v0 + 2, u1 - 2, v1 - 2))
          else { const m = (v0 + v1) / 2; put(quad(u0 + 2, v0 + 2, u1 - 2, m - 2)); put(quad(u0 + 2, m + 2, u1 - 2, v1 - 2)) }
        } else {
          // обычный квартал: дома по периметру, внутри дворы
          const d = Math.min(depth, (u1 - u0) / 2 - 1, (v1 - v0) / k / 2 - 1)
          for (const [s0, s1, side] of [[u0, u1, 0], [u0, u1, 1]])
            for (let a = s0; a < s1 - gap - 2; ) {
              const w = Math.min(between(...lot), s1 - a)
              put(side ? quad(a, v1 - d * k, a + w - gap, v1) : quad(a, v0, a + w - gap, v0 + d * k))
              a += w
            }
          for (const side of [0, 1])
            for (let b = v0 + (d + gap) * k; b < v1 - (d + gap + 2) * k; ) {
              const w = Math.min(between(...lot) * k, v1 - (d + gap) * k - b)
              put(side ? quad(u1 - d, b, u1, b + w - gap * k) : quad(u0, b, u0 + d, b + w - gap * k))
              b += w
            }
        }
      }
    }
  }

  // Омега — лабиринт трущоб: кривая сетка узких кварталов
  fill({ map: grid(at(om, 600), om.a * deg + 0.4, 9, 3), poly: om.poly, us: 26, vs: 34, ur: [-480, 480], vr: [-480, 480], street: 2.2, mode: 'dense', lot: [10, 15], keep: 0.96 })
  // Матра — кольца вокруг своего центра, круглые площади на перекрёстках
  const maC = at(ma, 590)
  const maHoles = [[...maC, 34], [...at(ma, 480, -17), 22], [...at(ma, 485, 18), 20]]
  fill({ r0: 200, map: rings(maC, 200), poly: ma.poly, us: 34, vs: 44, ur: [36, 470], vr: [0, 1257], street: 3, mode: 'block', depth: 12, lot: [9, 14], gap: 1.6, holes: maHoles })
  maHoles.forEach(([x, y, r]) => squares.push(circle(x, y, r, 20)))
  // Дельта — широкие кольца и лучи, особняки в садах, большая круглая площадь
  const deC = at(de, 600, 0)
  fill({ r0: 260, map: rings(deC, 260), poly: de.poly, us: 34, vs: 36, ur: [52, 520], vr: [0, 1634], street: 4, mode: 'villa', holes: [[...deC, 46]] })
  squares.push(circle(...deC, 44, 28))
  // Бета — прямая сетка казарм и плац
  const beO = at(be, 595)
  fill({ map: grid(beO, be.a * deg, 0, 7), poly: be.poly, us: 44, vs: 40, ur: [-450, 450], vr: [-450, 450], street: 3.4, mode: 'block', depth: 14, lot: [14, 24], gap: 1.8, holes: [[...beO, 72]] })
  squares.push([[-56, -46], [56, -46], [56, 46], [-56, 46]].map(([u, v]) => grid(beO, be.a * deg)(u, v)))
  // Браво — дуги вокруг центра города, большие цеха
  fill({ r0: 500, map: rings([0, 0], 500), poly: br.poly, us: 38, vs: 46, ur: [RA, R], vr: [(br.a - 40) * deg * 500, (br.a + 40) * deg * 500], street: 3.4, mode: 'hall' })
  // Альфа — кольцо дворцов вокруг сада замка
  fill({ r0: 200, map: rings([0, 0], 200), poly: alpha, us: 42, vs: 48, ur: [HOLD + 38, RA], vr: [0, 1257], street: 3.6, mode: 'block', depth: 14, lot: [16, 26], margin: 9, gap: 2 })

  // ---- предместья за стеной: вдоль каждого тракта, с поперечными улочками ----
  const subs = []
  gates.forEach((a, k) => {
    const map = grid([0, 0], a, 0, 11 + k)
    const tr = (u, v) => map(u, v)
    // клин вдоль тракта: у стены шире, дальше сужается в одну улицу
    const shape = [[R + 26, -175], [R + SUB * 0.55, -165], [R + SUB, -95], [R + SUB + 110, -40], [R + SUB + 110, 40], [R + SUB, 95], [R + SUB * 0.55, 165], [R + 26, 175]].map(([u, v]) => tr(u, v))
    subs.push(shape)
    for (const u of [R + 70, R + 160]) roads.push({ type: 'LineString', width: 6, coordinates: [tr(u, -150 + 40 * (u - R) / 100), tr(u, 150 - 40 * (u - R) / 100)] })
    fill({ map, poly: shape, us: 45, vs: 38, ur: [R + 25, R + SUB + 120], vr: [-190, 190], street: 4.5, mode: 'block', depth: 10, lot: [7, 12], margin: 4, bad: (p) => Math.hypot(...p) < R + 24 })
  })

  // ---- поля за предместьями ----
  for (let k = 0; k < 5; k++)
    for (let r = R + 60; r < R * 1.5; r += between(70, 110)) {
      const a0 = gates[k] + 0.03, a1 = gates[(k + 1) % 5] + (k === 4 ? 2 * Math.PI : 0) - 0.03
      for (let a = a0; a < a1 - 0.02; ) {
        const da = Math.min(between(0.06, 0.13), a1 - a), dr = between(55, 95)
        const f = [polar(r, a), polar(r + dr, a), polar(r + dr, a + da), polar(r, a + da)]
        if (rand() < 0.7 && !subs.some((s) => f.some((p) => inside(p, s) || edgeDist(p, s) < 20))) fields.push(f)
        a += da + 0.012
      }
    }

  const wallOuter = circle(0, 0, R, 40, 4.5 * deg)
  const flip = (r) => r.map(([x, y]) => [+x.toFixed(2), +(-y).toFixed(2)])
  const poly = (list) => list.map((r) => [ring(flip(r))])
  const E = 1900
  return {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', id: 'values', roadWidth: 8, towerRadius: 9, wallThickness: 9, generator: 'gleuderoff-hausser' },
      { type: 'Polygon', id: 'earth', coordinates: [ring(flip([[-E, -E], [E, -E], [E, E], [-E, E]]))] },
      { type: 'GeometryCollection', id: 'roads', geometries: roads.map((g) => ({ ...g, coordinates: flip(g.coordinates) })) },
      { type: 'GeometryCollection', id: 'walls', geometries: [wallOuter, alpha].map((w, i) => ({ type: 'Polygon', width: i ? 7 : 11, coordinates: [ring(flip(w))] })) },
      { type: 'GeometryCollection', id: 'rivers', geometries: [] },
      { type: 'GeometryCollection', id: 'planks', geometries: [] },
      { type: 'MultiPolygon', id: 'buildings', coordinates: poly(buildings) },
      { type: 'MultiPolygon', id: 'prisms', coordinates: poly(prisms) },
      { type: 'MultiPolygon', id: 'squares', coordinates: poly(squares) },
      { type: 'MultiPolygon', id: 'greens', coordinates: poly(greens) },
      { type: 'MultiPolygon', id: 'fields', coordinates: poly(fields) },
      { type: 'MultiPoint', id: 'trees', coordinates: [] },
      // какое здание под какое примечательное место: индекс в общем списке [...buildings, ...prisms]
      { type: 'Feature', id: 'landmarks', items: marks.map(([name, i]) => ({ name, b: buildings.length + i })) },
      {
        type: 'GeometryCollection', id: 'districts',
        geometries: [...D.map((d) => ({ type: 'Polygon', name: d.ru, ru: d.ru, roof: d.roof, fill: d.fill, coordinates: [ring(flip(d.poly))] })),
          { type: 'Polygon', name: 'Альфа', ru: 'Альфа', roof: ['#7a4560', '#86506b', '#6e3b55', '#8f5a74'], fill: '#d9c6c6', coordinates: [ring(flip(alpha))] }]
      },
      { type: 'MultiPolygon', id: 'water', coordinates: [] }
    ]
  }
}

// Древо познаний как дерево: ствол с корой и корнями, сук на каждое дело, ветвь на каждый предмет, листва по знаниям.
// Места узлов не зависят от страны, а длина ветвей зависит: чего не знают, то ещё не выросло.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Knowledge } from '../techTree'
import { BRANCHES, SPROUT, type Branch } from '../techGrowth'

const GROUND = -4.55
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const polar = (r: number, y: number, a: number) => V(r * Math.sin(a), y, r * Math.cos(a))
/** постоянные случайные числа: дерево при каждом открытии одно и то же */
const rnd = (seed: number) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
const isRoot = (n: Knowledge) => !n.graft && (n.line === 'craft' || n.line === 'state')

// ---------- скелет ----------
const groups = [...new Set(BRANCHES.map(b => b.group))]
const side = groups.filter(g => g !== 'magic')
const lineGroup = new Map<string, string>()
for (const b of BRANCHES) if (!lineGroup.has(b.line)) lineGroup.set(b.line, b.group)

const trunkAt = (y: number) => V(.2 * Math.sin(y * .55 + .4), y, .16 * Math.cos(y * .5 + 1))
/** сук дела: t от ствола (0) к кончику (1), дальше единицы — рост на будущее */
function bough(group: string, t: number): T.Vector3 {
  if (group === 'magic') { const y = .7 + t * 4.4; return trunkAt(Math.min(y, 2)).setY(y).add(polar(.42 * t, 0, t * 3.4)) }
  const i = side.indexOf(group), k = i / (side.length - 1)
  const start = trunkAt(-1.75 + k * 2.75), a = i * 2.39996 + .5 * Math.sin(t * 2.2 + i) * t
  const length = 6.5 - 2.5 * k, lift = .2 + .78 * k
  const out = length * Math.cos(lift) * t
  return start.add(polar(out, length * Math.sin(lift) * t + .55 * t * t - .5 * (1 - k) * Math.sin(t * Math.PI) + .13 * Math.sin(t * 7 + i * 2), a))
}
interface Rod { at: number; dir: T.Vector3; length: number; from: T.Vector3; seed: number }
const rods = new Map<string, Rod>()
for (const b of BRANCHES) {
  const mates = BRANCHES.filter(x => x.group === b.group), j = mates.indexOf(b), at = .26 + .74 * j / (mates.length - 1)
  const from = bough(b.group, at), tangent = bough(b.group, at + .04).sub(from).normalize(), seed = BRANCHES.indexOf(b) + 1
  const roll = b.group === 'magic' ? j * 2.39996 : (j % 2 ? 1 : -1) * (1.15 + .5 * rnd(seed)) + (j % 4 > 1 ? .5 : -.1)
  const across = V(0, 1, 0).applyAxisAngle(tangent, roll)
  const open = b.group === 'magic' ? .8 : 1.02 - .62 * at
  rods.set(b.id, { at, from, seed, dir: tangent.multiplyScalar(1 - open * .4).addScaledVector(across, open).add(V(0, .16, 0)).normalize(), length: 2.5 - .75 * at })
}
/** точка ветви предмета; f = 1 — предел нынешней эпохи */
function twig(r: Rod, f: number): T.Vector3 {
  const s = r.length * f, bend = Math.sin(f * 2.6 + r.seed) * .13 * f
  const cross = V(0, 1, 0).cross(r.dir).normalize()
  return r.from.clone().addScaledVector(r.dir, s).addScaledVector(cross, bend + (rnd(r.seed + 7) - .5) * .7 * f * f).add(V(0, .26 * f * f, 0))
}
const reach = (step: number) => (step + 1) / 10.5

/** места прежних, общих и национальных, узлов: на своём суку, ремёсла и учреждения — у корней */
function position(n: Knowledge, nodes: Knowledge[]): T.Vector3 {
  const s = SPROUT.get(n.id)
  // изобретение растёт от своего знания в свою сторону: новая ветвь, а не место в общем ряду
  if (n.graft) {
    const root = nodes.find(x => x.id === n.graft)
    if (root) {
      const from = position(root, nodes), h = [...n.id].reduce((x, c) => x * 31 + c.charCodeAt(0) | 0, 7), out = V(from.x, 0, from.z).normalize()
      const turn = (rnd(h) - .5) * 1.9
      return from.clone().addScaledVector(out.applyAxisAngle(V(0, 1, 0), turn), 1.25 + .4 * rnd(h + 1)).add(V(0, .35 + .4 * rnd(h + 2), 0))
    }
  }
  if (s) { const r = rods.get(s.branch)!; return twig(r, reach(s.step)).add(V(.07 * Math.sin(s.step * 2.4 + r.seed), .06 * Math.cos(s.step * 2.4), .07 * Math.cos(s.step * 2.4 + r.seed))) }
  const mates = nodes.filter(x => !SPROUT.has(x.id) && x.line === n.line && x.tier === n.tier && !!x.only === !!n.only)
  const slot = mates.indexOf(n) - (mates.length - 1) / 2
  if (isRoot(n)) {
    const a = (n.line === 'state' ? 1 : -1) * (1.3 + .73 * slot + n.tier * .41 + (n.only ? 1.8 : 0))
    return polar((n.only ? 5.6 : 4.3) - .36 * n.tier, GROUND + .3 + n.tier * .1, a)
  }
  const g = lineGroup.get(n.line) ?? 'state', t = .16 + .155 * n.tier + slot * .06 + (n.only ? .05 : 0)
  const p = bough(g, t), ahead = bough(g, t + .03).sub(p).normalize()
  const roll = (n.only ? 2.5 : .2) + slot * 1.5 + n.tier * .8
  return p.add(V(0, 1, 0).applyAxisAngle(ahead, roll).multiplyScalar(n.only ? .74 : .5))
}

// ---------- дерево ----------
const bark = [new T.Color('#2f2118'), new T.Color('#6f4f36'), new T.Color('#a98560')]
/** живая ветка: сужается к концу, кора идёт продольными бороздами */
function limb(points: T.Vector3[], r0: number, r1: number, sides: number, rough: number, seed: number, flare?: (t: number, a: number) => number, moss = 0): T.BufferGeometry {
  const curve = new T.CatmullRomCurve3(points), rings = Math.max(2, points.length * (sides > 7 ? 5 : 2)), frames = curve.computeFrenetFrames(rings)
  const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new T.Color(), green = new T.Color('#5c7337')
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, p = curve.getPointAt(t), r = r0 + (r1 - r0) * Math.pow(t, .82)
    for (let j = 0; j <= sides; j++) {
      const a = (j % sides) / sides * Math.PI * 2
      const ridge = .5 + .5 * Math.sin(a * Math.round(sides * .36) + Math.sin(t * 9 + seed) * 1.3 + seed), knot = rnd(seed + i * 1.7 + (j % sides) * 9.1)
      const k = r * (1 + rough * (ridge - .5) + rough * .45 * (knot - .5)) * (flare ? flare(t, a) : 1)
      const d = V().addScaledVector(frames.normals[i], Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a))
      pos.push(p.x + d.x * k, p.y + d.y * k, p.z + d.z * k)
      const tone = ridge * .75 + knot * .25
      c.copy(tone < .5 ? bark[0] : bark[1]).lerp(tone < .5 ? bark[1] : bark[2], tone < .5 ? tone * 2 : tone * 2 - 1)
      if (moss) c.lerp(green, moss * Math.max(0, d.y * .6 + .35) * (.4 + .6 * knot))
      col.push(c.r, c.g, c.b)
      if (i < rings && j < sides) { const q = i * (sides + 1) + j; idx.push(q, q + sides + 1, q + 1, q + 1, q + sides + 1, q + sides + 2) }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // шов: первая и последняя грань делят одну нормаль
  const n = g.attributes.normal
  for (let i = 0; i <= rings; i++) { const q = i * (sides + 1); n.setXYZ(q + sides, n.getX(q), n.getY(q), n.getZ(q)) }
  return g
}

/** лист: ромб, согнутый по жилке */
function leafShape(): T.BufferGeometry {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.42, .5, .1, 0, .46, -.03, .42, .5, .1, 0, 1.15, .06], 3))
  g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4])
  g.computeVertexNormals()
  return g
}
/** у каждого дела свой оттенок листвы: ветви различают издали */
const TINT: Record<string, string> = { crop: '#8fb043', herd: '#a3a548', ore: '#7f9a72', alloy: '#c98a45', gun: '#c4603c', gear: '#d0a441', steam: '#a9b8a4', print: '#d9c678', money: '#dcb93f', ship: '#5fa596', med: '#7cc07a', magic: '#69d6e8', fort: '#8d9a5b', alch: '#b57fb0', cloth: '#c97f86', build: '#b9945c', food: '#d99a4e', state: '#7f94c9' }

export interface Grown { positions: Map<string, T.Vector3>; foliage: T.MeshStandardMaterial; age: number; top: number }
/** возраст дерева 0.2…1: от сколького знают. Малая страна — росток, держава — раскидистое древо */
export const ageOf = (known: number) => Math.min(1, .2 + .8 * (known / 1300) ** .65)
/** knows — сколько знают из ветви: от этого зависит густота листвы */
export function grow(scene: T.Scene, nodes: Knowledge[], knows: (id: string) => boolean, light: boolean): Grown {
  // дерево растёт из земли: всё, кроме поляны, уменьшено вокруг основания ствола
  const age = ageOf(nodes.filter(n => knows(n.id)).length), crown = new T.Group()
  crown.scale.setScalar(age); crown.position.y = GROUND * (1 - age)
  const lift = (p: T.Vector3) => p.multiplyScalar(age).setY(p.y + GROUND * (1 - age))
  const positions = new Map(nodes.map(n => [n.id, lift(position(n, nodes))]))
  const young = 1 - age
  const wood: T.BufferGeometry[] = [], magic: T.BufferGeometry[] = []
  // ствол расширяется к земле и переходит в корни
  wood.push(limb([-4.75, -4.3, -3.5, -2.5, -1.4, -.2, 1, 2.1].map(trunkAt), .78 * (1 - .3 * young), .3 * (1 - .35 * young), 22, .2, 3,
    (t, a) => 1 + 1.25 * Math.exp(-t * 11) * (.55 + .45 * Math.cos(a * 5 + .6)) + .09 * Math.sin(a * 3 + t * 6), .3))
  const roots = Math.round(5 + 6 * age)
  for (let i = 0; i < roots; i++) {
    const a = i * Math.PI * 2 / roots + .3 * rnd(i + 3), l = 3.6 + 2.7 * rnd(i + 20), w = .17 + .15 * rnd(i + 40)
    wood.push(limb([polar(.45, -3.75, a), polar(1.1, -4.2, a + .08), polar(l * .45, GROUND + .06, a + .24 * Math.sin(i)), polar(l * .75, GROUND + .02, a + .3 * Math.sin(i * 2)), polar(l, GROUND - .22, a + .38 * Math.sin(i * 3))], w * 1.75, w * .25, 9, .22, i + 11, undefined, .55))
  }
  const alive = new Map<string, { b: Branch; last: number; known: number }>()
  for (const n of nodes) {
    const s = SPROUT.get(n.id)
    if (!s) continue
    const x = alive.get(s.branch) ?? { b: BRANCHES[rods.get(s.branch)!.seed - 1], last: 0, known: 0 }
    x.last = Math.max(x.last, s.step); if (knows(n.id)) x.known++
    alive.set(s.branch, x)
  }
  // сук тянется до самой дальней живой ветви или узла; дела, где не знают ничего, ещё не проросли
  for (const [i, g] of groups.entries()) {
    const old = nodes.filter(n => !SPROUT.has(n.id) && !n.graft && !isRoot(n) && lineGroup.get(n.line) === g)
    if (!old.length && ![...alive.values()].some(x => x.b.group === g)) continue
    const end = Math.max(.2, ...[...alive.values()].filter(x => x.b.group === g).map(x => rods.get(x.b.id)!.at), ...old.map(n => .18 + .155 * n.tier))
    const load = [...alive.values()].filter(x => x.b.group === g).reduce((s, x) => s + x.known, 0)
    const pts = Array.from({ length: 8 }, (_, k) => bough(g, end * k / 7)), w = g === 'magic' ? .3 : .15 + Math.min(.17, load / 700)
    ;(g === 'magic' ? magic : wood).push(limb(pts, w, .035, 9, .2, i + 40, t => 1 + .55 * Math.exp(-t * 14), g === 'magic' ? 0 : .25))
  }
  for (const { b, last, known } of alive.values()) {
    const r = rods.get(b.id)!, f = reach(last)
    ;(b.group === 'magic' ? magic : wood).push(limb([0, .25, .5, .75, 1].map(k => twig(r, f * k)), .035 + known * .005, .009, 5, .12, r.seed))
  }
  const grafts: [T.Vector3, T.Vector3, string][] = []
  // прежние узлы сидят на коротких побегах, а ремёсла и учреждения — на корнях
  for (const n of nodes) {
    if (SPROUT.has(n.id)) continue
    if (n.graft) {
      const root = nodes.find(x => x.id === n.graft)
      if (root) { const a = position(root, nodes), b = position(n, nodes); wood.push(limb([a, a.clone().lerp(b, .5).add(V(0, .12, 0)), b], .05, .02, 6, .12, n.tier + 21)); grafts.push([a, b, TINT[lineGroup.get(n.line) ?? 'state']]) }
      continue
    }
    const end = position(n, nodes), a = Math.atan2(end.x, end.z)
    if (isRoot(n)) { wood.push(limb([polar(.8, -4.1, a), polar(Math.hypot(end.x, end.z) * .5, GROUND + .1, a + .12), end.clone().setY(GROUND + .02)], .1, .03, 5, .15, n.tier + 5, undefined, .5)); continue }
    const g = lineGroup.get(n.line)!, base = bough(g, Math.max(.05, .1 + .155 * n.tier))
    ;(g === 'magic' ? magic : wood).push(limb([base, base.clone().lerp(end, .5).add(V(0, .1, 0)), end], .042, .014, 5, .1, n.tier + 9))
  }
  const add = (parts: T.BufferGeometry[], m: T.MeshStandardMaterial) => {
    if (!parts.length) return
    const mesh = new T.Mesh(mergeGeometries(parts), m)
    mesh.castShadow = mesh.receiveShadow = true
    crown.add(mesh); parts.forEach(g => g.dispose())
  }
  add(wood, new T.MeshStandardMaterial({ vertexColors: true, roughness: .92 }))
  add(magic, new T.MeshStandardMaterial({ vertexColors: true, color: '#9fd8e6', roughness: .55, emissive: '#1f7d96', emissiveIntensity: .85 }))

  // листва: гуще там, где больше знают
  const spots: { p: T.Vector3; c: string; s: number }[] = []
  for (const { b, last, known } of alive.values()) {
    const r = rods.get(b.id)!, f = reach(last), count = Math.round((16 + known * 9) * (light ? .5 : 1))
    for (let i = 0; i < count; i++) {
      const q = r.seed * 31 + i, k = .22 + .85 * Math.sqrt(rnd(q)), spread = .12 + .42 * rnd(q + .3)
      const p = twig(r, f * Math.min(1.05, k)).add(V(rnd(q + .1) - .5, rnd(q + .2) - .42, rnd(q + .4) - .5).normalize().multiplyScalar(spread))
      spots.push({ p, c: TINT[b.group], s: (light ? .2 : .16) + .13 * rnd(q + .6) })
    }
  }
  for (const [j, [a, b, c]] of grafts.entries()) for (let i = 0; i < 22; i++) { const q = 9000 + j * 40 + i; spots.push({ p: a.clone().lerp(b, .25 + .85 * rnd(q)).add(V(rnd(q + .1) - .5, rnd(q + .2) - .4, rnd(q + .4) - .5).multiplyScalar(.5)), c, s: .15 + .1 * rnd(q + .6) }) }
  const foliage = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .7, emissive: '#273414', emissiveIntensity: .55 })
  const leaves = new T.InstancedMesh(leafShape(), foliage, Math.max(1, spots.length)), o = new T.Object3D(), c = new T.Color(), tint = new T.Color()
  leaves.count = spots.length
  spots.forEach((s, i) => {
    o.position.copy(s.p); o.rotation.set(rnd(i + .5) * 2.4 - .6, rnd(i + .7) * 6.28, rnd(i + .9) * 2 - 1); o.scale.setScalar(s.s); o.updateMatrix()
    leaves.setMatrixAt(i, o.matrix)
    leaves.setColorAt(i, c.set('#6f9a3c').lerp(tint.set(s.c), .5).offsetHSL((rnd(i + 5) - .5) * .05, 0, (rnd(i + 8) - .5) * .17))
  })
  leaves.frustumCulled = false; leaves.castShadow = !light; leaves.receiveShadow = true
  crown.add(leaves)
  scene.add(crown)

  // поляна у корней: трава темнеет к краю и растворяется
  const lawn = new T.CircleGeometry(9.2, 72, 0, Math.PI * 2), rich = new T.RingGeometry(.01, 9.2, 72, 14)
  lawn.dispose()
  const lp = rich.attributes.position, shade: number[] = [], g1 = new T.Color('#4d6532'), g2 = new T.Color('#1d2c22')
  for (let i = 0; i < lp.count; i++) {
    const r = Math.hypot(lp.getX(i), lp.getY(i)) / 9.2
    lp.setZ(i, .3 * Math.exp(-r * 5) + .09 * Math.sin(lp.getX(i) * 1.7) * Math.cos(lp.getY(i) * 1.4))
    c.copy(g1).lerp(g2, r).multiplyScalar(.82 + .36 * rnd(i))
    shade.push(c.r, c.g, c.b, Math.max(0, 1 - Math.pow(r, 3.2)))
  }
  rich.setAttribute('color', new T.Float32BufferAttribute(shade, 4)); rich.computeVertexNormals()
  const ground = new T.Mesh(rich, new T.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 1 }))
  ground.rotation.x = -Math.PI / 2; ground.position.y = GROUND - .08; ground.receiveShadow = true
  scene.add(ground)
  const blades = light ? 500 : 1500, grass = new T.InstancedMesh(new T.ConeGeometry(.018, .26, 3), new T.MeshStandardMaterial({ roughness: 1 }), blades)
  for (let i = 0; i < blades; i++) {
    const r = 1 + 6.4 * Math.sqrt(rnd(i + .11)), a = rnd(i + .22) * 6.283
    o.position.copy(polar(r, GROUND + .05, a)); o.rotation.set((rnd(i + .3) - .5) * .7, 0, (rnd(i + .4) - .5) * .7); o.scale.setScalar(.6 + .8 * rnd(i + .5)); o.updateMatrix()
    grass.setMatrixAt(i, o.matrix); grass.setColorAt(i, c.set('#5d7a38').offsetHSL((rnd(i) - .5) * .06, 0, (rnd(i + 2) - .6) * .2 - .12 * r / 7))
  }
  grass.frustumCulled = false
  scene.add(grass)
  // верх кроны для камеры: ростку не нужен общий план держав
  return { positions, foliage, age, top: GROUND + (2.2 - GROUND) * age }
}

import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { lines, type Knowledge } from '../techTree'

const tau = Math.PI * 2
const polar = (r: number, y: number, a: number) => new T.Vector3(r * Math.sin(a), y, r * Math.cos(a))
const crown = lines.map(l => l.key).filter(l => !['magic', 'state', 'craft'].includes(l))
const height = (tier: number) => -3.55 + tier * 1.48
const vein = (y: number) => polar(.55 + (y + 4) * .065, y, 1.3 * y + 1)
const root = (n: Knowledge) => n.line === 'craft' || n.line === 'state'

// Узлы одной линии и ступени разводим по глубине и высоте.
// Национальные побеги занимают внешний край и не смещают общие при сравнении.
function position(n: Knowledge, nodes: Knowledge[]) {
  const group = nodes.filter(x => x.line === n.line && x.tier === n.tier && !!x.only === !!n.only)
  const slot = group.indexOf(n) - (group.length - 1) / 2
  const i = crown.indexOf(n.line)
  const y = height(n.tier) + slot * .46 + (n.only ? .27 : 0)
  if (root(n)) {
    const a = (n.line === 'state' ? 1 : -1) * (1.3 + .73 * slot + n.tier * .41 + (n.only ? 1.8 : 0))
    return polar((n.only ? 5.85 : 4.65) - .38 * n.tier, -4.18 + n.tier * .58 + slot * .09, a)
  }
  if (n.line === 'magic') return polar((n.only ? 2.85 : 1.56) + slot * .6, y, 1.3 * y + 1)
  const r = [2.4, 3.42, 4.42, 5.16, 5.55, 5.72][n.tier]
  return polar(r + slot * 1.35 + (n.only ? 1.28 : 0), y + .24 * Math.sin(4 * i),
    i * tau / crown.length + .16 * n.tier + slot * .17 + (n.only ? .24 : 0))
}

export function grow(scene: T.Scene, nodes: Knowledge[]) {
  const positions = new Map(nodes.map(n => [n.id, position(n, nodes)]))
  const wood: T.BufferGeometry[] = [], magic: T.BufferGeometry[] = []
  function branch(points: T.Vector3[], width: number, enchanted = false, trunk = false) {
    const curve = new T.CatmullRomCurve3(points)
    const segments = points.length * 3
    const tube = new T.TubeGeometry(curve, segments, 1, 6)
    const attr = tube.attributes.position
    const v = new T.Vector3()
    for (let j = 0; j <= segments; j++) {
      const t = j / segments, p = curve.getPointAt(t)
      const radius = width * (1 - .93 * t) * (trunk ? Math.min(1, .035 + t * 3.8) : 1)
      for (let k = j * 7; k < (j + 1) * 7; k++) {
        v.fromBufferAttribute(attr, k).sub(p).multiplyScalar(radius).add(p)
        attr.setXYZ(k, v.x, v.y, v.z)
      }
    }
    const group = enchanted ? magic : wood
    group.push(tube)
  }

  for (let i = 0; i < crown.length; i++) {
    const a = i * tau / crown.length
    branch([polar(5.1, -4.55, a - .7), polar(3.2, -4.46, a - .58), polar(1.35, -4.25, a - .3), polar(.5, -3.5, a),
      polar(.31, -2.4, a + .6), polar(.38, -.85, a + 1), polar(1.45, .55, a + .8),
      polar(3.75, 1.65, a + .65), polar(5.18, 3.05, a + .8)], .305, false, true)
  }
  const spiral = Array.from({ length: 28 }, (_, i) => vein(-4.42 + i * .32))
  branch(spiral, .125, true)
  branch(spiral.map(p => p.clone().multiply(new T.Vector3(.65, 1, .65))), .052, true)
  for (const n of nodes) {
    const end = positions.get(n.id)!
    const enchanted = n.line === 'magic' || n.kind === 'magic'
    const y = root(n) ? -4.28 : Math.max(-4.15, end.y - 2.85)
    const a = Math.atan2(end.x, end.z)
    const start = enchanted ? vein(end.y - .51) : polar(.33, y, a + .52)
    const mid = start.clone().lerp(end, .54)
    mid.y += root(n) ? -.32 : .22
    branch([start, start.clone().lerp(mid, .43).add(polar(.25, .26, a + 1.4)),
      mid, mid.clone().lerp(end, .68).add(polar(.1, -.24, a)), end], enchanted ? .077 : root(n) ? .095 : .063, enchanted)
  }
  for (const [parts, color, emissive] of [[wood, 0x815e39, 0x251810], [magic, 0x72ffff, 0x259cba]] as const) {
    const merged = mergeGeometries(parts)
    scene.add(new T.Mesh(merged, new T.MeshPhongMaterial({ color, emissive, shininess: 17, specular: 0x997847 })))
    parts.forEach(g => g.dispose())
  }

  // Градуированная роза под корнями.
  const engraving: T.Vector3[] = []
  for (let i = 0; i < 180; i++) {
    const a = i * tau / 180
    for (const r of [2.9, 5.12, 5.38]) engraving.push(polar(r, -4.56, a), polar(r, -4.56, a + tau / 180))
    engraving.push(polar(i % 15 ? 5.22 : 4.94, -4.56, a), polar(5.38, -4.56, a))
  }
  scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(engraving),
    new T.LineBasicMaterial({ color: 0xcea368, transparent: true, opacity: .46 })))
  return positions
}

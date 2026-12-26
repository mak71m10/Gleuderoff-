import { body, measure } from './citizenBody'
import * as T from 'three'
import { Tailor, type Inspection, citizenAtlas, Surface as S } from './peopleMesh'
import { sculpt } from './faces'
import type { Look } from './wardrobe'
import { folkKit, folkTailor, freeFolk, loadFolk, wearFolk, type Folk } from './folk'
import { folkFits } from './folkShape'
import { heldTool, wornLoad, type Act } from './tasks'

export const STRIDE = 1.04
// Подол ограничивает размах ног. Период шага и положение стопы используют одну длину.
export const strideFor = (look: Look): number => look.skirt ? .78 : STRIDE
interface Pose {
  act?: Act
  talking?: boolean
  torch?: boolean
  lift?: number
  key: object
  look: Look
  fine: boolean
  x: number
  y: number
  z: number
  a: number
  scale: number
  moving: boolean
  ph: number
}

// Половину цикла стопа стоит в мире, затем возвращается по дуге. Длины бедра и голени равны.
export function step(phase: number, moving: boolean, stride = STRIDE) {
  const u = (phase / Math.PI % 2 + 2) % 2, swing = u > 1
  const forward = moving ? stride * .5 * (swing ? -.5 * Math.cos(Math.PI * (u - 1)) : .5 - u) : 0
  const lift = moving && swing ? .103 * Math.sin(Math.PI * (u - 1)) ** 2 : 0
  const rise = moving ? .041 * Math.sin(phase) ** 2 : .041
  const drop = .756 + rise - lift
  const half = Math.acos(Math.min(1, Math.hypot(drop, forward) / .8))
  return { rise, hip: -Math.atan2(forward, drop) - half, knee: 2 * half }
}

function build(l: Look, fine: boolean, material: T.Material, audit?: Inspection) {
  const m = new Tailor(fine, audit)
  const { race, skin } = l
  const guard = l.role === 'guard', f = race.feats ?? []
  const leather = '#563729', metal = '#afb8bf'
  const root = m.joint(null), trunk = m.joint(root, 0, .826)
  const { stature, lean, bend } = measure(l)
  const neck = m.joint(trunk, 0, .754, lean + (bend ? .042 : 0))
  const cape = m.joint(trunk, 0, .565, -.068), skirt = m.joint(trunk, 0, .094)
  const { arms, limbs } = body(m, l, trunk, neck, root, skirt, cape)
  const eyes = sculpt(m, neck, l)
  const wings: T.Bone[] = []
  for (const s of [-1, 1]) {
    if (f.includes('wings') || l.high) {
      const wing = m.joint(trunk, s * .114, .489, -.158)
      wings.push(wing)
      for (let i = 0; i < (fine ? 9 : 5); i++) {
        const a = i / (fine ? 8 : 4)
        m.loft(wing, i % 2 ? hairColor(l) : l.hair, S.Hair, [[-1 + a * .78, 0, 0, -.27, s * (.38 + .58 * a)], [-.34 + a * .48, .102, .052, -.147, s * (.21 + .51 * a)], [.018 + .432 * a, .087, .054, -.104, s * (.053 + .568 * a)], [.08 + .46 * a, 0, 0, -.09, s * .59 * a]], 8)
      }
    }
  }
  const prop = guard ? m.joint(arms[1].elbow, .008, -.325, .033) : null
  if (prop) {
    // Силуэт караула. Обе детали следуют за кистью.
    m.loft(prop, leather, S.Leather, [[-1, .018, .018], [.975, .018, .018]], 8)
    m.loft(prop, metal, S.Steel, [[.929, .023, .023], [1.01, .047, .018], [1.206, 0, 0]], 8)
  }
  const tail = m.joint(trunk, 0, .017, -.107)
  if (f.includes('tail') || f.includes('tailThick')) {
    const r = f.includes('tailThick') ? .108 : .035
    m.loft(tail, skin, S.Skin, [[-.54, .006, .012, -.873], [-.438, r, .113, -.604], [-.21, r, .127, -.244], [.021, r, .096]])
  }
  const mesh = m.finish(material)
  if (prop) prop.rotation.x = 1.22
  mesh.name = fine ? 'Житель вблизи' : 'Житель на улице'
  return { mesh, stature, trunk, cape, skirt, neck, eyes, wings, tail, arms, limbs, fine }
}

function hairColor(l: Look): string { return l.high ? '#777485' : l.sash }

type Rig = ReturnType<typeof build>
// Опорная сторона, вынос левого и правого предплечья, разворот плеч.
const resting = [
  [-1, .14, .28, .13], [1, .32, .05, -.12], [-.65, .53, .27, -.16], [.73, .1, .79, .19],
  [.48, .48, .19, .04], [-.72, .24, .64, -.08], [.92, .58, .57, .11], [-.46, .08, .08, -.14]
]
function animate(r: Rig, p: Pose, t: number): void {
  const { race, role, seed } = p.look
  const sw = p.moving ? Math.cos(p.ph) : 0
  const idle = Math.sin(t * 1.7 + seed % 23)
  const sway = p.moving ? Math.sin(p.ph) : idle * .16
  const stance = resting[(Math.imul(seed, 0x45d9f3b) >>> 19) % 8]
  const rest = p.moving ? 0 : stance[0] * .105
  r.mesh.position.set(p.x, p.y, p.z)
  r.mesh.rotation.y = p.a
  r.mesh.scale.set(p.scale * race.w, p.scale * race.h * r.stature, p.scale * race.h)
  r.limbs.forEach(({ hip, knee, foot }, i) => {
    const s = i ? 1 : -1
    const a = step(p.ph + i * Math.PI, p.moving, strideFor(p.look))
    hip.position.y = .826 + a.rise
    hip.rotation.x = a.hip
    knee.rotation.x = a.knee
    foot.rotation.x = -a.hip - a.knee
    const { arm, elbow } = r.arms[i]
    const gesture = p.talking && i === 1 ? Math.max(0, Math.sin(t * 1.63 + seed % 19)) : 0
    const carry = role === 'guard' && i === 1 || p.torch && i === 0
    const lift = i === 0 ? p.lift ?? 0 : 0
    arm.rotation.z = s * (.12 + gesture * .32 + rest * .32)
    arm.rotation.x = carry ? (i === 1 ? .04 : -.19 - lift * 1.38) : -.31 * s * sw + .063 + rest * s
    elbow.rotation.x = carry ? -1.26 + lift * .54 : role === 'vendor' ? -.74 + idle * .22 : -(p.moving ? .224 : stance[i + 1]) - sw * .107 * s + idle * .028 - gesture * 1.27
  })
  r.trunk.position.y = r.limbs[0].hip.position.y + (p.moving ? 0 : .003 * idle)
  // Плечи идут навстречу тазу. У опорной ноги отдельная цепь до корня,
  // поэтому поперечный перенос веса не сдвигает стопу.
  r.trunk.position.x = -.014 * sway + rest * .35
  r.trunk.rotation.z = -.028 * sway + rest * .55
  r.trunk.rotation.y = sw * .065 + (p.talking ? idle * .105 : p.moving ? 0 : stance[3])
  r.skirt.rotation.z = -r.trunk.rotation.z - rest * .49
  r.skirt.scale.z = p.moving ? 1 : .68
  r.neck.rotation.x = (p.talking ? .065 : .017) * idle
  r.neck.rotation.z = .014 * sway - rest * .28
  const headSize = role === 'child' ? 1.28 : race.h < .8 ? 1.14 : 1
  r.neck.scale.set(headSize * Math.sqrt(race.h / race.w), headSize, headSize)
  r.neck.rotation.y = Math.sin(t * .87 + seed % 13) * (p.moving ? .13 : .4)
  const blink = Math.abs((t + (seed % 120) / 30) % 4.7 - .115)
  r.eyes.scale.y = Math.min(1, .065 + blink * 9)
  r.skirt.rotation.y = -.113 * sw - (p.moving ? 0 : r.trunk.rotation.y * .84)
  r.cape.rotation.x = .066 + Math.abs(sw) * .083 + idle * .023
  r.tail.rotation.y = idle * .31
  r.wings.forEach((b, i) => { b.rotation.y = (i ? 1 : -1) * (.44 + idle * .081) })
}

/** Верх лавки над землёй, см. PLACE.sit в tasks.ts */
const BENCH = 0.45
/** Работа руками: каждое дело задаёт обе руки, наклон спины и, если надо, посадку */
function working(r: Folk, p: Pose, t: number, idle: number): { bend: number; seat: number } {
  const { bones: b, J } = r, k = t + (p.look.seed % 100) * 0.37, saw = Math.sin(k * 4.6)
  const R = (x: number, z = 0, e = 0, y = 0): void => { b.armR.rotation.set(x, y, -z); b.foreR.rotation.x = e }
  const L = (x: number, z = 0, e = 0, y = 0): void => { b.armL.rotation.set(x, y, z); b.foreL.rotation.x = e }
  const down = (seat: number, thigh: number, shin: number): number => { for (const S of ['L', 'R']) { b['hip' + S].position.y = J.hipL[1] - seat; b['hip' + S].rotation.x = -thigh; b['knee' + S].rotation.x = shin; b['foot' + S].rotation.x = thigh - shin } return seat }
  const up = J.hipL[1] - J.kneeL[1]
  /** Сесть на лавку: таз ложится точно на доску, ступни на землю, у маленьких ноги висят */
  const bench = (): number => {
    const top = BENCH / r.mesh.scale.y, h = Math.min(J.hipL[1], top + r.legR), thigh = up, shin = J.kneeL[1], e = Math.max(-0.12, Math.min(0.55, Math.asin(Math.max(-1, Math.min(1, (shin - h) / thigh)))))
    return down(J.hipL[1] - h, Math.PI / 2 + e, Math.PI / 2 + e)
  }
  switch (p.act) {
    // свиток в правой, левая рубит воздух на каждой фразе
    case 'cry': { const g = Math.max(0, Math.sin(k * 1.9)) ** 2; R(-0.55, 0.1, -1.35 + 0.04 * idle); L(-0.35 - g * 1.5, 0.15 + g * 0.35, -0.9 + g * 0.6); b.neck.rotation.set(0.1 - g * 0.22, Math.sin(k * 0.7) * 0.5, 0); return { bend: -0.05 + g * 0.09, seat: 0 } }
    case 'listen': b.neck.rotation.set(-0.12 + 0.05 * idle, Math.sin(k * 0.31) * 0.18, 0.05 * Math.sin(k * 0.23)); if (p.look.seed % 3 === 0) { R(-0.35, -0.05, -1.75, 0.5); L(-0.3, -0.05, -1.55, -0.5) } return { bend: 0, seat: 0 }
    case 'cheer': { const g = Math.abs(Math.sin(k * 5)); R(-2.5 - g * 0.25, 0.2, -0.5 + g * 0.3); b.neck.rotation.x = -0.2; return { bend: -0.04, seat: 0 } }
    case 'sweep': R(-0.55 + saw * 0.12, -0.1 + saw * 0.22, -0.75); L(-0.85 + saw * 0.12, -0.25 + saw * 0.22, -0.9); b.trunk.rotation.y = saw * 0.28; b.neck.rotation.set(0.35, 0, 0); return { bend: 0.22, seat: 0 }
    case 'chop': case 'spar': { const c = (k * 0.55) % 1, g = c < 0.6 ? Math.sin((c / 0.6) * Math.PI * 0.5) : Math.max(0, 1 - (c - 0.6) / 0.09), a = p.act === 'chop' ? 2.55 : 1.9; R(-0.55 - g * a * 0.85, -0.12, -0.55 - g * 0.6); if (p.act === 'chop') L(-0.55 - g * a * 0.85, -0.22, -0.6 - g * 0.6); else L(-0.7, 0.2, -1.3); return { bend: 0.42 - g * 0.5, seat: 0 } }
    case 'hammer': { const g = Math.abs(Math.sin(k * 2.7)); R(-0.55 - g * 0.9, 0.05, -0.8 - g * 0.75); L(-0.6, -0.05, -0.75); b.neck.rotation.set(0.35, 0, 0); return { bend: 0.24 - g * 0.08, seat: 0 } }
    case 'dig': { const g = Math.sin(k * 1.8); R(-0.5 + g * 0.3, -0.05, -0.45 - g * 0.2); L(-0.9 + g * 0.3, -0.25, -0.5 - g * 0.2); b.neck.rotation.x = 0.2; return { bend: 0.5 + g * 0.16, seat: 0 } }
    case 'wash': R(-0.95 + saw * 0.22, -0.12, -0.35 - saw * 0.2); L(-0.95 - saw * 0.22, -0.12, -0.35 + saw * 0.2); b.neck.rotation.x = 0.15; return { bend: 0.72, seat: down(up * 0.2, 0.62, 1.1) }
    case 'saw': { const g = Math.sin(k * 3.4); R(-0.55 + g * 0.42, 0, -1.0 + g * 0.42); L(-0.75, 0.1, -0.35); b.neck.rotation.x = 0.25; return { bend: 0.42, seat: 0 } }
    case 'fish': R(-0.55, 0, -0.65 + 0.03 * idle); L(-0.75, -0.2, -0.75); return { bend: 0.05, seat: 0 }
    case 'read': R(0.05, 0.05, -0.2); L(-0.2, -0.05, -1.95, -0.35); b.neck.rotation.set(-0.08, Math.sin(k * 0.8) * 0.22, 0.04); return { bend: 0.08, seat: 0 }
    case 'play': R(-0.35, -0.02, -1.25 + Math.sin(k * 9) * 0.1, 0.45); L(-0.55, 0.12, -1.35, -0.25); b.neck.rotation.set(0.12, 0.25, Math.sin(k * 2.2) * 0.1); b.trunk.rotation.z = Math.sin(k * 2.2) * 0.05; return { bend: 0.02, seat: 0 }
    case 'dance': { const g = Math.sin(k * 5); R(-2.2 + g * 0.3, 0.35, -0.6); L(-2.2 - g * 0.3, 0.35, -0.6); const s = Math.max(0, g) * 0.5, q = Math.max(0, -g) * 0.5; b.hipL.rotation.x = -s; b.kneeL.rotation.x = s * 1.6; b.hipR.rotation.x = -q; b.kneeR.rotation.x = q * 1.6; b.trunk.rotation.y = g * 0.3; return { bend: -0.04, seat: 0 } }
    case 'sit': R(-0.36, -0.02, -0.46); L(-0.36, -0.02, -0.46); return { bend: 0.06, seat: bench() }
    case 'eat': { const g = Math.max(0, Math.sin(k * 0.9)); R(-0.5 - g * 0.35, -0.05, -0.8 - g * 1.25, 0.2); L(-0.45, 0, -0.7); b.neck.rotation.x = g * 0.1; return { bend: 0.08, seat: bench() } }
    case 'pray': R(-0.62, -0.12, -1.5, 0.35); L(-0.62, -0.12, -1.5, -0.35); b.neck.rotation.x = 0.38 + 0.05 * idle; return { bend: 0.1, seat: down(up * 0.97, 0.12, 1.62) }
    case 'paint': { const g = Math.sin(k * 2.4); R(-1.75 + g * 0.4, 0.1, -0.55); L(0.05, 0.08, -0.2); b.neck.rotation.x = -0.12; return { bend: 0, seat: 0 } }
    case 'draw': { const g = Math.sin(k * 1.6); R(-0.95 + g * 0.35, -0.1, -0.6 - g * 0.3); L(-0.95 - g * 0.35, -0.1, -0.6 + g * 0.3); return { bend: 0.28, seat: 0 } }
    case 'carry': R(-0.42, -0.16, -1.1, 0.3); L(-0.5, -0.24, -1.12, -0.35); return { bend: -0.04, seat: 0 }
    case 'sack': R(-0.75, 0.25, -2.25, 0.2); return { bend: 0.24, seat: 0 }
    case 'yoke': R(-0.35, 1.0, -1.3); L(-0.35, 1.0, -1.3); return { bend: 0.06, seat: 0 }
    case 'hoop': R(-0.65, 0, -0.35 + saw * 0.2); return { bend: 0.12, seat: 0 }
    default: return { bend: 0, seat: 0 }
  }
}

/** Те же движения для фигур из MakeHuman: длины ног у каждого свои, поэтому колено ищем по расстоянию до стопы */
export function animateFolk(r: Folk, p: Pose, t: number, near = true): void {
  const { race, role, seed } = p.look, { bones: b, J } = r
  const own = race.id === 'dwarves' || race.id === 'orcs' || race.id === 'ogres' || race.id === 'trolls'
  const size = (p.scale * race.h * 1.78 * (0.96 + ((seed >>> 5) % 9) / 100)) / r.height * (role === 'woman' ? 0.95 : 1), wide = own ? 1 : Math.max(0.92, Math.min(1.14, race.w / race.h))
  const sw = p.moving ? Math.cos(p.ph) : 0, idle = Math.sin(t * 1.7 + (seed % 23)), sway = p.moving ? Math.sin(p.ph) : idle * 0.16
  const stance = resting[(Math.imul(seed, 0x45d9f3b) >>> 19) % 8], rest = p.moving ? 0 : stance[0] * 0.105
  r.mesh.position.set(p.x, p.y, p.z)
  r.mesh.rotation.y = p.a
  r.mesh.scale.set(size * wide, size, size * wide)
  const thigh = J.hipL[1] - J.kneeL[1], shin = J.kneeL[1] - J.ankleL[1], leg = thigh + shin, far = (p.scale * race.h) / (size * wide)
  const low = p.moving ? 0.012 + 0.05 * leg * (1 - Math.sin(p.ph) ** 2) : 0.008
  for (const i of [0, 1]) {
    const S = i ? 'L' : 'R', s = i ? 1 : -1, ph = p.ph + i * Math.PI
    const u = ((ph / Math.PI) % 2 + 2) % 2, swing = u > 1, stride = strideFor(p.look)
    const forward = p.moving ? stride * 0.5 * far * (swing ? -0.5 * Math.cos(Math.PI * (u - 1)) : 0.5 - u) : 0
    const lift = p.moving && swing ? 0.12 * leg * Math.sin(Math.PI * (u - 1)) ** 2 : 0
    const drop = leg - low - lift, d = Math.min(leg * 0.9995, Math.hypot(drop, forward))
    const hip = -Math.atan2(forward, drop) - Math.acos(Math.min(1, (thigh * thigh + d * d - shin * shin) / (2 * thigh * d))), knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, (thigh * thigh + shin * shin - d * d) / (2 * thigh * shin))))
    b['hip' + S].position.y = J.hipL[1] - low
    b['hip' + S].rotation.x = hip
    b['knee' + S].rotation.x = knee
    b['foot' + S].rotation.x = -hip - knee + (p.moving && swing ? 0.45 * Math.sin(Math.PI * (u - 1)) * (1.5 - u) : 0)
    const gesture = p.talking && i === 1 ? Math.max(0, Math.sin(t * 1.63 + (seed % 19))) : 0
    const carry = (role === 'guard' && i === 1) || (p.torch && i === 0), up = i === 0 ? (p.lift ?? 0) : 0
    b['arm' + S].rotation.z = s * (0.02 + gesture * 0.28 + Math.abs(rest) * 0.2)
    b['arm' + S].rotation.x = carry ? (i === 1 ? 0.04 : -0.19 - up * 1.38) : -0.36 * s * sw + 0.05 + rest * s * 0.6
    b['fore' + S].rotation.x = carry ? -1.26 + up * 0.54 : role === 'vendor' ? -0.74 + idle * 0.22 : -(p.moving ? 0.18 : stance[i + 1] * 0.7) - sw * 0.12 * s + idle * 0.028 - gesture * 1.27
    b['fore' + S].rotation.y = -s * gesture * 0.3
  }
  let bend = 0, seat = 0
  if (p.act) { const w = working(r, p, t, idle); bend = w.bend; seat = w.seat }
  b.trunk.position.y = r.hipY - low - seat + (p.moving ? 0 : 0.003 * idle)
  b.trunk.position.x = -0.014 * sway + rest * 0.2
  b.trunk.rotation.x = (p.moving ? 0.035 : 0.008 * idle) + bend
  b.trunk.rotation.z = -0.022 * sway + rest * 0.3
  b.trunk.rotation.y = sw * 0.065 + (p.talking ? idle * 0.105 : p.moving ? 0 : stance[3] * 0.7)
  b.neck.rotation.x = (p.talking ? 0.065 : 0.017) * idle
  b.neck.rotation.z = 0.014 * sway - rest * 0.2
  b.neck.rotation.y = Math.sin(t * 0.87 + (seed % 13)) * (p.moving ? 0.13 : 0.4)
  // одежда ложится по телу уже после того, как поза готова
  const k = 1 / size, on = p.act === 'sit' || p.act === 'eat' ? { y: BENCH * k, x: 0.76 / (size * wide), z0: -0.225 * k, z1: 0.185 * k } : null, geo = r.mesh.geometry, pos = geo.attributes.position as T.BufferAttribute, nor = geo.attributes.normal as T.BufferAttribute
  let fresh = false
  for (const c of r.cloths) if (((c.far = !near), c.update(b, r.mesh, t, on, 0.012))) {
    c.write(pos.array as Float32Array, nor.array as Float32Array)
    // на видеокарту уходит только сама ткань, а не вся фигура
    if (!fresh) { pos.clearUpdateRanges(); nor.clearUpdateRanges() }
    pos.addUpdateRange(c.first * 3, c.count * 3); nor.addUpdateRange(c.first * 3, c.count * 3)
    fresh = true
  }
  if (fresh) pos.needsUpdate = nor.needsUpdate = true
}

export function inspectCitizen(look: Look, fine: boolean, audit: Inspection, material: T.Material) {
  const rig = build(look, fine, material, audit)
  return (ph: number, moving = true) => {
    animate(rig, { look, fine, ph, key: look, x: 0, y: 0, z: 0, a: 0, scale: 1, moving }, 2)
    rig.mesh.updateMatrixWorld(true)
    return rig.mesh
  }
}

export function createCitizens(scene: T.Scene, capacity: number) {
  const map = citizenAtlas()
  const material = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })
  const cache = new Map<object, Rig>()
  // фигуры MakeHuman: у жителя есть подробная и лёгкая, портной шьёт их в отдельном потоке
  const folks = new Map<object, [Folk | null, Folk | null]>(), waiting = new Set<object>()
  let sew: Awaited<ReturnType<typeof folkTailor>> | null = null, alive = true, broken = typeof Worker === 'undefined'
  if (!broken) void Promise.all([folkTailor(), loadFolk()]).then(([s]) => { sew = s }).catch((e) => { console.error('Заготовки жителей не загрузились', e); broken = true })
  function release(r: Rig): void {
    scene.remove(r.mesh)
    r.mesh.geometry.dispose()
    r.mesh.skeleton.dispose()
  }
  const hand = new T.Vector3()
  // вещи в руках и на спине: геометрия общая, у жителя только два лёгких меша
  const gear = new WeakMap<Folk, { act?: Act; held: T.Mesh; worn: T.Mesh }>()
  function equip(f: Folk, act: Act | undefined): void {
    let g = gear.get(f)
    if (!g) {
      if (!act) return
      const make = (bone: T.Bone): T.Mesh => { const m = new T.Mesh(undefined, folkKit()!.cloth); m.userData.shared = true; bone.add(m); return m }
      gear.set(f, (g = { held: make(f.bones.foreR), worn: make(f.bones.trunk) }))
      g.held.position.set(f.J.wristR[0] - f.J.elbowR[0], f.J.wristR[1] - f.J.elbowR[1] - 0.07, f.J.wristR[2] - f.J.elbowR[2] + 0.03)
      g.held.rotation.x = 0.9
      const none = g
      none.held.visible = none.worn.visible = false
    }
    if (g.act === act) return
    g.act = act
    const h = act ? heldTool(act) : null, w = act ? wornLoad(act) : null
    if (h) g.held.geometry = h
    if (w) g.worn.geometry = w
    g.held.visible = !!h
    g.worn.visible = !!w
  }
  const shown = (key: object): Folk | null => folks.get(key)?.find((f) => f?.mesh.visible) ?? null
  function folk(p: Pose, t: number, near: boolean): void {
    let pair = folks.get(p.key)
    if (pair) folks.delete(p.key)
    else pair = [null, null]
    folks.set(p.key, pair)
    const want = p.fine ? 1 : 0
    if (!pair[want] && sew && waiting.size < 3 && !waiting.has(p.key)) {
      waiting.add(p.key)
      sew(p.look, p.fine, (shape) => {
        waiting.delete(p.key)
        const now = folks.get(p.key)
        if (!alive || !shape || !now || now[want]) return
        const f = (now[want] = wearFolk(shape, folkKit()!))
        f.mesh.visible = false
        scene.add(f.mesh)
      })
    }
    const f = pair[want] ?? pair[1 - want]
    if (!f) return
    f.mesh.visible = true
    equip(f, p.act)
    animateFolk(f, p, t, near)
  }
  return {
    hand(key: object, target: T.Vector3) {
      const f = shown(key)
      if (f) { f.bones.foreR.localToWorld(target.copy(hand.set(f.J.wristR[0] - f.J.elbowR[0], f.J.wristR[1] - f.J.elbowR[1] - 0.075, f.J.wristR[2] - f.J.elbowR[2] + 0.02))); return true }
      const rig = cache.get(key)
      if (!rig?.mesh.visible) return false
      rig.arms[0].elbow.localToWorld(target.set(-.008, -.325, .033))
      return true
    },
    visible(key: object) { return !!shown(key) || cache.get(key)?.mesh.visible === true },
    show(list: Pose[], t: number) {
      let built = 0, rank = 0
      const start = performance.now()
      for (const r of cache.values()) r.mesh.visible = false
      for (const pair of folks.values()) for (const f of pair) if (f) f.mesh.visible = false
      for (const p of list) {
        if (!broken && folkFits(p.look)) { folk(p, t, p.fine && rank++ < 6); continue }
        let rig = cache.get(p.key)
        if (rig) cache.delete(p.key)
        // На время очереди в сцене остаётся предыдущий LOD или дальняя
        // инстансная фигура. Ближайшие идут первыми в списке city3dLife.
        if ((!rig || p.fine !== rig.fine) && (built === 3 || built > 0 && performance.now() - start > 3)) {
          if (!rig || rig.fine) {
            if (rig) cache.set(p.key, rig)
            continue
          }
        } else if (!rig || p.fine !== rig.fine) {
          built++
          if (rig) release(rig)
          rig = build(p.look, p.fine, material)
          scene.add(rig.mesh)
        }
        cache.set(p.key, rig)
        rig.mesh.visible = true
        animate(rig, p, t)
      }
      while (cache.size > capacity * 2) {
        const key = cache.keys().next().value!
        release(cache.get(key)!)
        cache.delete(key)
      }
      while (folks.size > capacity * 2) {
        const key = folks.keys().next().value!
        folks.get(key)!.forEach((f) => f && freeFolk(f))
        folks.delete(key)
      }
    },
    dispose() {
      alive = false
      cache.forEach(release)
      cache.clear()
      for (const pair of folks.values()) pair.forEach((f) => f && freeFolk(f))
      folks.clear()
      material.dispose()
      map.dispose()
    }
  }
}

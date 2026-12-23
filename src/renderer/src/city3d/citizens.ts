import { body, measure } from './citizenBody'
import * as T from 'three'
import { Tailor, type Inspection, citizenAtlas, Surface as S } from './peopleMesh'
import { sculpt } from './faces'
import type { Look } from './wardrobe'

export const STRIDE = 1.04
// Подол ограничивает размах ног. Период шага и положение стопы используют одну длину.
export const strideFor = (look: Look): number => look.skirt ? .78 : STRIDE
interface Pose {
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
  function release(r: Rig): void {
    scene.remove(r.mesh)
    r.mesh.geometry.dispose()
    r.mesh.skeleton.dispose()
  }
  return {
    hand(key: object, target: T.Vector3) {
      const rig = cache.get(key)
      if (!rig?.mesh.visible) return false
      rig.arms[0].elbow.localToWorld(target.set(-.008, -.325, .033))
      return true
    },
    visible(key: object) { return cache.get(key)?.mesh.visible === true },
    show(list: Pose[], t: number) {
      let built = 0
      const start = performance.now()
      for (const r of cache.values()) r.mesh.visible = false
      for (const p of list) {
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
    },
    dispose() {
      cache.forEach(release)
      cache.clear()
      material.dispose()
      map.dispose()
    }
  }
}

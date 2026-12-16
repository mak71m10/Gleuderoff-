import * as T from 'three'
import { Tailor, citizenAtlas, Surface as S } from './peopleMesh'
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
  const u = phase / Math.PI % 2, swing = u > 1
  const forward = moving ? stride * .5 * (swing ? -.5 * Math.cos(Math.PI * (u - 1)) : .5 - u) : 0
  const lift = moving && swing ? .103 * Math.sin(Math.PI * (u - 1)) ** 2 : 0
  const rise = moving ? .041 * Math.sin(phase) ** 2 : .041
  const drop = .756 + rise - lift
  const half = Math.acos(Math.min(1, Math.hypot(drop, forward) / .8))
  return { rise, hip: -Math.atan2(forward, drop) - half, knee: 2 * half }
}

function build(l: Look, fine: boolean, material: T.Material) {
  const m = new Tailor(fine)
  const { role, race, skin, legs, cloth, sash, trim, calling, cut } = l
  const f = race.feats ?? [], guard = role === 'guard', child = role === 'child'
  const artisan = calling.startsWith('ремеслен'), priest = calling === 'монах' || calling === 'священник' || calling === 'жрица'
  const rich = calling === 'знать' || role === 'vendor', apron = artisan || role === 'vendor'
  const heavy = f.includes('tusks') || f.includes('crab'), elf = f.includes('earsLong')
  const leather = '#563729', metal = '#afb8bf'
  const root = m.joint(null), trunk = m.joint(root, 0, .826)
  const neck = m.joint(trunk, 0, .779, heavy ? .066 : .017)
  const cape = m.joint(trunk, 0, .565, -.068)
  const W = role === 'woman' ? .92 : child ? .96 : heavy ? 1.09 : 1
  const belly = race.id === 'ogres' ? .206 : .141
  m.loft(trunk, cloth, S.Linen, [[-.102, .224, .168], [.019, .193, .15], [.151, .164, belly], [.249, .168, belly], [.428, .217 * W, .161], [.523, .239 * W, .135], [.567, .217 * W, .124], [.627, .084, .087]], 24, .011)
  m.loft(trunk, skin, S.Skin, [[.557, .086, .08], [.692, .067, .071, heavy ? .06 : .01], [.733, .074, .076, heavy ? .066 : .01]])
  m.loft(trunk, sash, S.Linen, [[.509, .256 * W, .159], [.588, .204 * W, .129], [.634, .106, .11], [.65, .091, .095]], 22, .009)
  m.loft(trunk, trim, S.Braid, [[.505, .259 * W, .164], [.53, .25 * W, .159]], 24)
  if (guard || cut === 'clan' || rich || priest || elf) {
    m.loft(cape, guard || rich ? cloth : sash, S.Linen, [[-1.09, .342, .085, -.244], [-.82, .294, .081, -.208], [-.373, .26, .07, -.159], [-.045, .254 * W, .077, -.055], [.045, .142, .065]], 32, .021)
    m.loft(cape, trim, S.Braid, [[-1.075, .346, .09, -.243], [-1.03, .343, .09, -.234]], 32, .02)
    for (const s of [-1, 1]) m.oval(trunk, trim, S.Steel, s * .129, .532, .13, .031, .031, .014)
  }
  if (guard || f.includes('crab')) {
    m.loft(trunk, guard ? metal : skin, guard ? S.Steel : S.Skin, [[.204, .179, belly + .011], [.267, .198, .166], [.437, .227 * W, .181], [.513, .218 * W, .159]], 20)
  }
  if (priest || rich || cut === 'east' || cut === 'coast') {
    for (const s of [-1, 1]) {
      const x = cut === 'east' ? s * .078 : 0
      m.loft(trunk, priest || rich ? trim : sash, S.Braid, [[.181, .032, .01, belly + .012, s * .065 - x], [.421, .033, .011, .16, s * .058], [.519, .035, .008, .15, s * .062 + x]], 8)
    }
    if (priest || rich) m.oval(trunk, trim, S.Steel, 0, .435, .173, .034, .047, .013)
  }
  m.loft(trunk, cut === 'east' || cut === 'south' ? sash : leather, S.Leather, [[.097, .185, belly + .012], [.178, .18, belly + .012]], 20)
  m.oval(trunk, trim, S.Steel, 0, .137, belly + .014, .042, .033, .012)
  if (fine && !child) {
    m.oval(trunk, leather, S.Leather, -.166, .058, .104, .064, .081, .046)
    m.oval(trunk, trim, S.Steel, -.166, .069, .15, .009, .009, .005)
  }
  const hem = l.skirt ? -.592 : -.181
  const skirt = m.joint(trunk, 0, .094)
  m.loft(skirt, l.skirt ?? cloth, S.Linen, [[hem - .094, l.skirt ? .328 : .262, l.skirt ? .36 : .27], [hem * .53, .233, l.skirt ? .294 : .214], [.02, .183, belly + .008]], 32, .016)
  m.loft(skirt, trim, S.Braid, [[hem - .082, l.skirt ? .33 : .265, l.skirt ? .363 : .273], [hem - .051, l.skirt ? .325 : .257, l.skirt ? .36 : .26]], 32, .016)
  if (apron) {
    m.loft(skirt, artisan ? leather : '#ead7ab', artisan ? S.Leather : S.Linen, [[-.51, .254, .049, l.skirt ? .302 : .248], [-.265, .225, .05, l.skirt ? .259 : .212], [.004, .138, .031, .137]], 16, .006, 1.17)
    m.loft(trunk, artisan ? leather : '#ead7ab', S.Linen, [[.179, .108, .023, belly], [.436, .083, .024, .158]], 10)
  }
  const eyes = sculpt(m, neck, l)
  const wings: T.Bone[] = []
  const arms = [], limbs = []
  for (const s of [-1, 1]) {
    const hip = m.joint(root, s * .098, .826), knee = m.joint(hip, 0, -.4), foot = m.joint(knee, 0, -.4)
    if (!l.skirt) m.loft(hip, legs, S.Linen, [[-.442, .061, .07], [-.39, .074, .08], [-.226, .094, .103], [-.048, .11, .117], [.054, .081, .08]])
    if (!l.skirt) m.loft(knee, legs, S.Linen, [[-.324, .055, .061], [-.122, .078, .079], [.043, .071, .079]])
    m.loft(knee, leather, S.Leather, [[-.412, .067, .076], [-.33, .061, .071], [l.skirt ? -.243 : -.157, .08, .088], [l.skirt ? -.22 : -.139, .088, .092]])
    if (!l.skirt) m.loft(knee, sash, S.Leather, [[-.17, .086, .091], [-.131, .091, .099]])
    m.loft(foot, leather, S.Leather, [[-.068, .069, .131, .047], [-.03, .074, .138, .049], [.009, .067, .123, .04], [.064, .061, .069], [.085, .046, .042]])
    m.loft(foot, '#352621', S.Leather, [[-.07, .069, .134, .048], [-.049, .074, .14, .048]])
    limbs.push({ hip, knee, foot })
    const arm = m.joint(trunk, s * .218 * W, .507), elbow = m.joint(arm, 0, -.29)
    const cuff = !artisan && (cut === 'east' || priest) ? .092 : .054
    m.loft(arm, cloth, S.Linen, [[-.326, .064, .068], [-.265, .072, .077], [-.127, .081, .086], [-.04, .099, .109], [.038, .081, .084], [.073, .021, .04]], 14, .006)
    if (artisan) m.loft(arm, sash, S.Linen, [[-.325, .074, .076], [-.299, .081, .085], [-.276, .076, .081]])
    if (guard) m.oval(arm, metal, S.Steel, 0, .008, 0, .108, .085, .114)
    m.loft(elbow, artisan ? skin : cloth, artisan ? S.Skin : S.Linen, [[-.256, cuff, cuff], [-.135, .061, .064], [-.039, .074, .075], [.037, .058, .062]])
    m.loft(elbow, guard ? metal : trim, guard ? S.Steel : S.Braid, [[-.255, cuff + .003, cuff + .003], [-.215, cuff + .009, cuff + .009]])
    m.oval(elbow, skin, S.Skin, 0, -.307, 0, .041, .08, .049)
    m.oval(elbow, skin, S.Skin, -s * .032, -.298, .034, .019, .042, .024)
    if (f.includes('crab')) m.oval(elbow, skin, S.Skin, 0, -.348, .056, .103, .093, .119)
    arms.push({ arm, elbow })
    if (f.includes('wings') || l.high) {
      const wing = m.joint(trunk, s * .114, .489, -.158)
      wings.push(wing)
      for (let i = 0; i < (fine ? 9 : 5); i++) {
        const a = i / (fine ? 8 : 4)
        m.loft(wing, i % 2 ? hairColor(l) : l.hair, S.Hair, [[-1 + a * .78, 0, 0, -.27, s * (.38 + .58 * a)], [-.34 + a * .48, .102, .052, -.147, s * (.21 + .51 * a)], [.018 + .432 * a, .087, .054, -.104, s * (.053 + .568 * a)], [.08 + .46 * a, 0, 0, -.09, s * .59 * a]], 8)
      }
    }
  }
  const prop = guard ? m.joint(arms[1].elbow, 0, -.31, .035) : null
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
  return { mesh, trunk, cape, skirt, neck, eyes, wings, tail, arms, limbs, fine }
}

function hairColor(l: Look): string { return l.high ? '#777485' : l.sash }

type Rig = ReturnType<typeof build>
function animate(r: Rig, p: Pose, t: number): void {
  const { race, role, seed } = p.look
  const sw = p.moving ? Math.cos(p.ph) : 0
  const idle = Math.sin(t * 1.7 + seed % 23)
  r.mesh.position.set(p.x, p.y, p.z)
  r.mesh.rotation.y = p.a
  r.mesh.scale.set(p.scale * race.w, p.scale * race.h, p.scale * race.h)
  r.limbs.forEach(({ hip, knee, foot }, i) => {
    const s = i ? 1 : -1
    const a = step(p.ph + i * Math.PI, p.moving, strideFor(p.look))
    hip.position.y = .826 + a.rise
    hip.rotation.x = a.hip
    knee.rotation.x = a.knee
    foot.rotation.x = -a.hip - a.knee
    const { arm, elbow } = r.arms[i]
    const gesture = p.talking && i === 1 ? Math.max(0, Math.sin(t*1.63 + seed%19)) : 0
    const carry = role === 'guard' && i === 1 || p.torch && i === 0
    const lift = i === 0 ? p.lift ?? 0 : 0
    arm.rotation.z = s * (.094 + gesture*.32)
    arm.rotation.x = carry ? (i === 1 ? .04 : -.19 - lift * 1.38) : -.31 * s * sw + .063
    elbow.rotation.x = carry ? -1.26 + lift*.54 : role === 'vendor' ? -.74 + idle * .22 : -.224 - sw * .107 * s + idle * .028 - gesture * 1.27
  })
  r.trunk.position.y = r.limbs[0].hip.position.y + (p.moving ? 0 : .003 * idle)
  r.trunk.rotation.y = sw * .066 + (p.talking ? idle*.14 : 0)
  const headSize = role === 'child' ? 1.18 : race.id === 'gnomes' || race.id === 'goblins' ? 1.15 : 1
  r.neck.scale.set(headSize * Math.sqrt(race.h / race.w), headSize, headSize)
  r.neck.rotation.y = Math.sin(t * .87 + seed % 13) * (p.moving ? .13 : .4)
  r.eyes.scale.y = (t + (seed % 120) / 30) % 4.7 < .113 ? .09 : 1
  r.skirt.rotation.y = -.113 * sw
  r.cape.rotation.x = .066 + Math.abs(sw) * .083 + idle * .023
  r.tail.rotation.y = idle * .31
  r.wings.forEach((b, i) => { b.rotation.y = (i ? 1 : -1) * (.44 + idle * .081) })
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
      rig.arms[0].elbow.localToWorld(target.set(0,-.31,.035))
      return true
    },
    show(list: Pose[], t: number) {
      for (const r of cache.values()) r.mesh.visible = false
      for (const p of list) {
        let rig = cache.get(p.key)
        if (rig) cache.delete(p.key)
        if (!rig || p.fine !== rig.fine) {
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

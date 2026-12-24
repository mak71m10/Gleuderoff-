import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { buildCity, type CityBuildOptions } from '../city3d'
import type { Battle } from './catalog'
import type { Place } from './place'
import { duration, noise, opening, tints, type Frame } from './script'
import { createSoldiers, GAIT, type Clip, type Fighter, type Soldiers } from './soldiers'
import { createBanner, createPuffs, dyed } from './effects'
import { createHorses, createShips } from './models'
import { FOLK, SOLDIERS, variantOf } from './army'
import type { Kind } from './soldiers'

/**
 * Битва в объёме: настоящий город того года или местность, собранная тем же строителем городов.
 * Сценарий говорит, где отряд в каждый миг; здесь по пройденному пути выбирается движение и разворот.
 */
export type Shot = 'all' | 'near' | 'free'
interface Past {
  ox: number; oz: number; x: number; z: number; way: number; a: number; v: number
  /** Пройденные циклы шага: при переходе с шага на бег ноги не сбиваются */
  beat: number; gait: 0 | 1 | 2
  /** На лестнице или уже на стене; высота меняется плавно */
  up: boolean; y: number
  /** Прошлое движение, из которого тело переходит в новое */
  clip: Clip; at: number; was: Clip; wasAt: number; blend: number
}
/** Быстрее этого никто не бежит, м/с: боец всегда доходит до места ногами */
const FAST = 5.2, FLEET = 16
const mix = (a: number, b: number, t: number): number => a + (b - a) * t
const nap = (): Promise<void> => new Promise((r) => setTimeout(r, 16))

/** Снег лежит на всём, что смотрит вверх: на земле, крышах, ветвях */
function snowfall(scene: T.Scene): void {
  const done = new Set<T.Material>()
  scene.traverse((o) => {
    const m = (o as T.Mesh).material
    for (const q of Array.isArray(m) ? m : m ? [m] : []) {
      if (done.has(q) || q.transparent || !((q as T.MeshStandardMaterial).isMeshStandardMaterial || (q as T.MeshLambertMaterial).isMeshLambertMaterial)) continue
      done.add(q)
      const old = q.onBeforeCompile, key = q.customProgramCacheKey.bind(q)
      const name = key()
      q.onBeforeCompile = (s, r) => { old.call(q, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float up = inverseTransformDirection(normal, viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .85, .91), smoothstep(.42, .78, up) * .9); }') }
      q.customProgramCacheKey = () => name + '|снег'
      q.needsUpdate = true
    }
  })
}

export async function scene3d(canvas: HTMLCanvasElement, b: Battle, place: Place, kinds: Kind[], setup: Omit<CityBuildOptions, 'maxTexture' | 'mobile' | 'places' | 'battle'>, mobile: boolean, alive: () => boolean, onShot: (s: Shot) => void) {
  let gate = false
  // ущелье поднимается по обе стороны дороги, в чаще склоны пологие
  const steep = b.terrain === 2 ? 6 : 23
  const rise = (x: number, z: number): number => { let d = 1e9; for (const [u, v] of place.path) d = Math.min(d, (u - x) ** 2 + (v - z) ** 2); const t = Math.min(1, Math.max(0, (Math.sqrt(d) - 12) / 34)); return steep * t * t * (3 - 2 * t) * (0.85 + 0.15 * Math.sin(x * 0.07) * Math.cos(z * 0.05)) }
  const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.15 : 1.6))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = mobile ? T.PCFShadowMap : T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  const city = buildCity(place.plan, b.city ?? b.id, { ...setup, mobile, maxTexture: renderer.capabilities.maxTextureSize, places: [], battle: { path: place.path, clear: place.clear, gates: b.kind === 'siege' ? () => gate : undefined, rise: b.kind === 'ambush' ? rise : undefined } })
  const { scene } = city, sea = b.kind === 'sea', siege = b.kind === 'siege', quiet = ['execution', 'strike', 'gathering'].includes(b.kind)
  const seed = [...b.id].reduce((n, c) => n + c.charCodeAt(0), 0), hour = b.night ? 22.4 : b.fog ? 8 : 9.5 + noise(seed) * 6.5, weather = b.snow ? 'snow' : b.fog ? 'fog' : noise(seed + 3) < 0.3 ? 'cloud' : 'clear'
  if (b.snow) snowfall(scene)
  const spread = sea ? (b.ships ? 3 : 2.2) : 1
  const spot = (x: number, z: number): { x: number; z: number; a: number } => place.at(x * spread, z * spread)
  const ground = (x: number, z: number): number => Math.max(city.deckAt(x, z) ?? city.heightAt(x, z), sea ? 0 : b.kind === 'ford' ? -0.75 : -0.2)
  // фонтаны, лавки и колодцы обходят: ближайшее свободное место вокруг
  const detour = new Map<string, [number, number]>()
  const around = (p: { x: number; z: number }): [number, number] => {
    if (sea || b.kind === 'ford' || siege) return [0, 0]
    const key = Math.round(p.x) + ':' + Math.round(p.z)
    let o = detour.get(key)
    if (!o) {
      o = [0, 0]
      if (!city.walkable(p.x, p.z)) search: for (let r = 1; r < 9; r += 0.8) for (let i = 0; i < 14; i++) { const u = Math.sin(i * 0.449) * r, v = Math.cos(i * 0.449) * r; if (city.walkable(p.x + u, p.z + v)) { o = [u * 1.12, v * 1.12]; break search } }
      detour.set(key, o)
    }
    return o
  }
  const camera = new T.PerspectiveCamera(48, 1, 0.3, 9000), orbit = new OrbitControls(camera, canvas), eye = new T.Vector3(), aim = new T.Vector3()
  orbit.enableDamping = true; orbit.maxPolarAngle = 1.53; orbit.minDistance = 3; orbit.maxDistance = 420
  const trash: { dispose(): void }[] = []
  const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })
  trash.push(solid)
  const thing = (g: T.BufferGeometry, hex: string, x: number, y: number, z: number, a = 0): T.Mesh => { const m = new T.Mesh(dyed(g, hex), solid); m.position.set(x, y, z); m.rotation.y = a; m.castShadow = m.receiveShadow = true; scene.add(m); trash.push(m.geometry); return m }

  // ---------- стена: верх по лучу сверху, чтобы защитники стояли на настоящем ходу ----------
  const ladders = [-17, -12, 12, 17], tops = new Map<number, number>()
  if (siege && place.wall) {
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0)), solidThings = scene.children.filter((o) => (o as T.Mesh).isMesh && !(o as T.InstancedMesh).isInstancedMesh && (o as T.Mesh).castShadow)
    scene.updateMatrixWorld(true)
    for (let d = -30; d <= 30; d += 3) {
      const w = place.wall(d), g = city.heightAt(w.x, w.z), hits: number[] = []
      for (const s of [-0.35, 0.35]) { ray.ray.origin.set(w.x + Math.sin(w.a) * s, g + 40, w.z + Math.cos(w.a) * s); const h = ray.intersectObjects(solidThings, false)[0]; if (h) hits.push(h.point.y) }
      const y = Math.min(...hits, 1e3)
      tops.set(d, y < 1e3 && y - g > 1.4 && y - g < 16 ? y : g + 3)
      await nap()
      if (!alive()) break
    }
    if (b.ladders) for (const d of ladders) {
      const w = place.wall(d), g = city.heightAt(w.x + Math.sin(w.a) * 2.4, w.z + Math.cos(w.a) * 2.4), h = (tops.get(Math.round(d / 3) * 3) ?? g + 4) - g + 0.6, L = Math.hypot(h, 1.7), parts: T.BufferGeometry[] = []
      for (const s of [-0.27, 0.27]) parts.push(new T.CylinderGeometry(0.035, 0.045, L, 6).translate(s, L / 2, 0))
      for (let y = 0.3; y < L; y += 0.36) parts.push(new T.CylinderGeometry(0.02, 0.02, 0.54, 5).rotateZ(Math.PI / 2).translate(0, y, 0))
      const o = new T.Group()
      for (const q of parts) { const m = new T.Mesh(dyed(q, '#a87c4c'), solid); m.castShadow = true; o.add(m); trash.push(q) }
      o.position.set(w.x + Math.sin(w.a) * 2.3, g, w.z + Math.cos(w.a) * 2.3); o.rotation.set(-Math.atan2(1.7, h), w.a, 0, 'YXZ'); o.name = 'Лестница'
      scene.add(o)
    }
  }
  const wallTop = (d: number): number => { const n = Math.max(-30, Math.min(30, Math.round(d / 3) * 3)); return tops.get(n) ?? 0 }
  if (b.kind === 'execution') {
    const p = spot(0, 0), y = ground(p.x, p.z)
    thing(new T.BoxGeometry(5, 0.22, 4.4), '#8a6844', p.x, y + 1.1, p.z, p.a)
    for (const [u, v] of [[-2.2, -1.9], [2.2, -1.9], [-2.2, 1.9], [2.2, 1.9]]) thing(new T.CylinderGeometry(0.1, 0.12, 1.5, 7), '#5d4229', p.x + u * Math.cos(p.a) + v * Math.sin(p.a), y + 0.4, p.z - u * Math.sin(p.a) + v * Math.cos(p.a))
    for (let i = 0; i < 4; i++) thing(new T.BoxGeometry(1.3, 0.12, 0.34), '#7a5a3a', p.x - Math.sin(p.a) * (2.5 + i * 0.32), y + 0.9 - i * 0.26, p.z - Math.cos(p.a) * (2.5 + i * 0.32), p.a)
    if (!b.fire) { for (const s of [-1.3, 1.3]) thing(new T.CylinderGeometry(0.08, 0.1, 3, 8), '#5d4229', p.x + s * Math.cos(p.a), y + 2.7, p.z - s * Math.sin(p.a)); thing(new T.BoxGeometry(3.1, 0.16, 0.16), '#5d4229', p.x, y + 4.2, p.z, p.a) } else thing(new T.CylinderGeometry(0.09, 0.12, 2.9, 8), '#4b3322', p.x, y + 2.6, p.z)
  }
  // каменный круг из предания
  if (b.kind === 'duel' && /кам[еня]/i.test(b.title)) for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, p = spot(Math.cos(a) * 14, Math.sin(a) * 14), h = 2.4 + noise(i + 4) * 1.5, g = new T.DodecahedronGeometry(1, 1), q = g.attributes.position
    for (let j = 0; j < q.count; j++) { const w = 0.85 + 0.3 * noise(Math.round(q.getX(j) * 50 + q.getY(j) * 90 + q.getZ(j) * 130) + i); q.setXYZ(j, q.getX(j) * 0.62 * w, q.getY(j) * h * 0.55, q.getZ(j) * 0.42 * w) }
    g.computeVertexNormals()
    thing(g, '#85837c', p.x, ground(p.x, p.z) + h * 0.42, p.z, a + 1.57)
  }
  const smoke = createPuffs(scene, mobile ? 160 : 420, false), flame = createPuffs(scene, mobile ? 70 : 200, true)
  const banners = b.sides.map((s) => createBanner(scene, s.heraldry, tints(b)[b.sides.indexOf(s)]))
  const horses = b.id === 'lore-battle-talfields' ? createHorses(scene, 30, b.sides[0].color) : null
  const galley = /драккар|ледунг|викинг|норд|север/i.test(b.title + b.story.slice(0, 400)), fleet = sea ? b.sides.map((s, i) => createShips(scene, 40, tints(b)[i], s.heraldry?.colors[1] ?? '#d8b45c', galley)) : null
  const bolts = new T.InstancedMesh(new T.CylinderGeometry(0.018, 0.018, 0.85, 4).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: '#d8c49a' }), 160), balls = new T.InstancedMesh(new T.SphereGeometry(0.13, 8, 6), new T.MeshStandardMaterial({ color: '#22252a' }), 80)
  for (const m of [bolts, balls]) { m.frustumCulled = false; m.count = 0; scene.add(m); trash.push(m.geometry, m.material as T.Material, m) }
  const lamps = b.fire || b.night ? [0, 1].map(() => { const l = new T.PointLight('#ff9a45', 0, 70, 1.6); scene.add(l); return l }) : []
  const focus = new T.Vector3(place.center[0], 0, place.center[1])
  city.setTime(hour, focus, weather, true)
  renderer.toneMappingExposure = city.exposure()

  let army: Soldiers | null = null
  void createSoldiers(scene, kinds, mobile ? 60 : 190, mobile, alive).then((s) => { if (alive()) army = s; else s.dispose() })

  // ---------- камера ----------
  let shot: Shot = 'all', spin = 0, jump = true, ticks = 0
  const free = (): void => { if (shot !== 'free') { shot = 'free'; onShot('free') } }
  orbit.addEventListener('start', free)
  const clash = siege ? -1 : b.kind === 'execution' ? 0 : 1
  // в городе камера встаёт с той стороны, где меньше крыш между ней и боем
  const open = ((): number => {
    if (!place.real || siege) return 0
    const c = spot(0, 0)
    let best = -1, way = 0
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; let v = 0; for (let r = 2; r < 40; r += 2) for (const d of [-0.2, 0, 0.2]) if (city.walkable(c.x + Math.sin(a + d) * r, c.z + Math.cos(a + d) * r)) v += 1 - r / 60; if (v > best) { best = v; way = a } }
    return way
  })()
  const guide = (dt: number, f: Frame): void => {
    if (shot === 'free') return
    spin += dt
    const near = shot === 'near', wide = !place.real || sea, c = spot(near ? clash : siege ? 1 : 0, 0), y = ground(c.x, c.z)
    // на улице камера смотрит вдоль неё, на поле обходит строй сбоку
    const side = wide ? Math.PI / 2 : 0, a = place.real && !siege && !near ? open + Math.sin(spin * 0.07) * 0.2 : c.a + side + (near ? 0.5 : 0.42) + Math.sin(spin * 0.07) * (wide ? 0.85 : 0.22) + (siege || !wide ? Math.PI : 0)
    const far = near ? (sea ? 34 : 7.5) : sea ? (b.ships ? 105 : 78) : !place.real ? (b.kind === 'duel' ? 24 : mobile ? 54 : 43) : siege ? 46 : mobile ? 27 : 33, up = near ? (sea ? 9 : 2.5) : sea ? 36 : !place.real ? (b.kind === 'duel' ? 9 : 17) : siege ? 24 : mobile ? 25 : 31
    aim.set(c.x, y + (near ? 1.35 : 1), c.z); eye.set(c.x + Math.sin(a) * far, 0, c.z + Math.cos(a) * far)
    eye.y = Math.max(y + up, city.heightAt(eye.x, eye.z) + (near ? 2 : 6))
    void f
    const k = jump ? 1 : 1 - Math.exp(-dt * 1.6)
    camera.position.lerp(eye, k); orbit.target.lerp(aim, k); jump = false
  }

  const past = new Map<number, Past>(), list: Fighter[] = [], m4 = new T.Matrix4(), q4 = new T.Quaternion(), up = new T.Vector3(0, 0, 1), dir = new T.Vector3(), one = new T.Vector3(1, 1, 1), at = new T.Vector3()
  let last = -1
  function draw(f: Frame, dt: number, now: number): void {
    const step = last < 0 ? 0 : (f.time - last) * duration, jumped = step < 0 || step > 1.2
    last = f.time
    gate = opening(b, f) > 0.3
    guide(dt, f)
    orbit.update()
    const floor = city.heightAt(camera.position.x, camera.position.z) + 0.8
    if (camera.position.y < floor) camera.position.y = floor
    smoke.start(); flame.start()
    list.length = 0
    const flags: { x: number; y: number; z: number; lean: number; a: number }[][] = [[], []], ride: Parameters<NonNullable<typeof horses>['show']>[0] = [], ships: Parameters<ReturnType<typeof createShips>['show']>[0][] = [[], []], sec = f.time * duration, over = f.time > 0.84
    for (const u of f.units) {
      let climb = -1, tall = -1, rung = false, x = u.x, z = u.z
      if (siege && place.wall && !b.peaceful) {
        if (u.side && u.file === 0 && Math.abs(z) > 3.5) tall = 1
        else if (!u.side && b.ladders && u.file < 2) { const n = ladders.findIndex((d) => Math.abs(z - d) < 0.75); if (n >= 0 && f.time > 0.4) { rung = true; climb = Math.max(0, (f.time - 0.5 - u.file * 0.09) / 0.2); z = ladders[n] } }
      }
      let p = spot(x, z), y: number, tilt = 0
      if (tall > 0 && place.wall) { p = place.wall(z * 1.25); y = wallTop(z * 1.25) }
      else if (rung && place.wall) {
        const w = place.wall(z), t = Math.min(1, climb), g = city.heightAt(w.x + Math.sin(w.a) * 2.4, w.z + Math.cos(w.a) * 2.4), h = wallTop(z)
        const out = climb <= 0 ? 2.6 + u.file * 1.1 : t < 1 ? mix(2.55, 0.75, t) : -0.4
        p = { x: w.x + Math.sin(w.a) * out, z: w.z + Math.cos(w.a) * out, a: w.a + Math.PI }; y = climb > 0 ? mix(g, h, t) : g; tilt = climb > 0 && t < 1 ? 0.16 : 0
      } else y = ground(p.x, p.z)
      let s = past.get(u.index)
      const free0 = tall > 0 || rung ? [0, 0] : around(p)
      const to = p.a + (u.dir > 0 ? 0 : Math.PI)
      if (!s || jumped) past.set(u.index, (s = { ox: free0[0], oz: free0[1], x: p.x + free0[0], z: p.z + free0[1], way: noise(u.index) * 3, a: to, v: 0, beat: noise(u.index), gait: 0, up: climb > 0, y, clip: 'stand', at: 0, was: 'stand', wasAt: 0, blend: 0 }))
      if (!u.down) { const q = Math.min(1, dt * 3.5); s.ox += (free0[0] - s.ox) * q; s.oz += (free0[1] - s.oz) * q }
      p = { x: p.x + s.ox, z: p.z + s.oz, a: p.a }
      let dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz)
      if (climb <= 0) s.up = false
      else if (d < 0.6) s.up = true
      // павший лежит, где упал; живой не может оказаться на месте быстрее, чем добежит
      const most = u.down && !sea ? 0 : (sea || u.mounted ? FLEET : FAST) * Math.max(0, step)
      if (d > most) { const q = d > 1e-6 ? most / d : 0; dx *= q; dz *= q; d *= q; p = { x: s.x + dx, z: s.z + dz, a: p.a } }
      if (s.up) { const rise = 2.6 * Math.max(0, step); y = s.y + Math.max(-rise, Math.min(rise, y - s.y)) } else { if (tall < 0) { const to = rung ? city.heightAt(p.x, p.z) : ground(p.x, p.z), rise = 3.5 * Math.max(0, step); y = s.y + Math.max(-rise, Math.min(rise, to - s.y)) } climb = -1; tilt = 0 }
      s.y = y
      const v = step > 1e-4 ? d / step : 0
      if (step > 1e-4) s.v += (v - s.v) * Math.min(1, dt * 7)
      s.way += d; s.x = p.x; s.z = p.z
      // идёт лицом по ходу, в схватке лицом к врагу, но спиной вперёд не бежит
      if (step > 1e-4 || jumped) s.gait = s.v > (s.gait === 2 ? 1.9 : 2.6) ? 2 : s.v > (s.gait ? 0.22 : 0.42) ? 1 : 0
      const run = s.gait === 2, move = s.gait > 0
      s.beat += d / (run ? GAIT.run : GAIT.walk)
      const face = tall > 0 ? p.a : climb > 0 ? p.a : move && !u.down ? Math.atan2(dx, dz) : to
      if (!(step <= 1e-4) || jumped) { let q = face - s.a; q = Math.atan2(Math.sin(q), Math.cos(q)); s.a += u.down ? 0 : Math.max(-dt * 6, Math.min(dt * 6, q * Math.min(1, dt * 7))) }
      if (sea) {
        const sc = b.ships ? 1.15 : 1.35, bob = Math.sin(now * 0.8 + u.index) * 0.16
        ships[u.side].push({ x: p.x, z: p.z, a: s.a, y: 0.35 + bob, roll: Math.sin(now * 0.7 + u.index * 2) * 0.05, pitch: Math.cos(now * 0.6 + u.index) * 0.025, scale: sc })
        if (city.heightAt(p.x, p.z) < 0) for (let i = 0; i < 3; i++) smoke.add(p.x - Math.sin(s.a) * (8 + i * 2.4) * sc, 0.15, p.z - Math.cos(s.a) * (8 + i * 2.4) * sc, 2.4 + i, 0.85, 0.93, 0.95, 0.12 * Math.min(1, s.v / 2))
        // команда на палубе
        if (camera.position.distanceTo(at.set(p.x, 1, p.z)) < 130) for (let i = 0; i < (mobile ? 3 : 7); i++) {
          const lz = (-3.6 + i * 1.25) * sc, lx = (i % 2 ? 0.72 : -0.72) * sc, fightOn = f.time > 0.45 && f.time < 0.8
          list.push({ variant: u.side * (SOLDIERS + FOLK) + (i % 5), x: p.x + Math.sin(s.a) * lz + Math.cos(s.a) * lx, y: 0.35 + bob + 1.0 * sc, z: p.z + Math.cos(s.a) * lz - Math.sin(s.a) * lx, a: s.a + (fightOn ? (u.side ? -0.5 : 0.5) : i), scale: 1, clip: fightOn ? (i % 5 === 4 ? 'aim' : 'guard') : 'stand', at: now * 0.35 + i * 0.3 + u.index, near: false, tone: 1 })
        }
        continue
      }
      const variant = variantOf(u, quiet, b.kind === 'duel'), kind = kinds[variant], shooter = !u.civilian && variant % (SOLDIERS + FOLK) === 4, seedU = noise(u.index + 5), eyeD = Math.hypot(camera.position.x - p.x, camera.position.y - y, camera.position.z - p.z)
      let clip: Clip = 'stand', t = now * 0.24 + seedU * 7
      if (u.down > 0) { clip = noise(u.index + 91) < 0.55 ? 'back' : 'front'; t = u.down }
      else if (climb > 0 && climb < 1) { clip = 'climb'; t = climb * 5 + seedU }
      else if (tall > 0 || climb >= 1) { const hot = f.time > 0.36 && f.time < 0.82; clip = !hot ? 'stand' : shooter ? 'aim' : climb >= 1 || Math.abs(Math.abs(z) - 14) < 5 ? 'fight' : 'guard'; t = hot ? sec / (clip === 'aim' ? 2.4 : 1.25) + seedU * 7 : t }
      else if (u.mounted) { clip = 'ride'; t = now * 1.4 }
      else if (move) { clip = run ? 'run' : 'walk'; t = s.beat }
      else if (u.civilian) { if (b.kind === 'city' && f.time > 0.3 && f.time < 0.75 && seedU < 0.14 && !u.down) clip = 'cower'; else { clip = f.time > 0.3 && f.time < 0.75 ? 'crowd' : 'stand'; t = now * 0.33 + seedU * 9 } }
      else if (u.swing && u.file < 2 && !shooter) { clip = 'fight'; t = sec / (1.15 + seedU * 0.35) + seedU * 5 }
      else if (shooter && !quiet && f.time > 0.24 && f.time < 0.5) { const t0 = 0.29 + noise(u.index + 1) * 0.045; clip = 'aim'; t = Math.max(0, Math.min(0.999, 0.6 + ((f.time - t0) * duration) / 2.6)) }
      else if (!quiet && !over && f.time > 0.3 && !u.civilian) { clip = 'guard'; t = now * 0.5 + seedU * 5 }
      else if (over && !quiet && b.kind !== 'city' && u.side !== b.retreat && !b.peaceful && seedU < 0.6) { clip = 'cheer'; t = now * 0.7 + seedU * 4 }
      if (jumped) { s.clip = clip; s.blend = 0 }
      if (clip !== s.clip) { s.was = s.clip; s.wasAt = s.at; s.blend = 1; s.clip = clip }
      s.at = t
      s.blend = Math.max(0, s.blend - dt * 4.5)
      const lie = u.down > 0.5
      list.push({ variant, x: p.x, y: y + (u.mounted ? 0.62 : 0), z: p.z, a: s.a, tilt, scale: kind.look.race.h * (0.95 + seedU * 0.09), clip, at: t, was: s.was, wasAt: s.wasAt, blend: s.blend, near: eyeD < (mobile ? 9 : 17), tone: lie ? 0.82 : 0.9 + noise(u.index + 14) * 0.2, hue: u.civilian ? noise(u.index + 27) : undefined })
      if (u.mounted) ride.push({ x: p.x, y, z: p.z, a: s.a, ph: s.way / 3.2 + seedU, speed: Math.min(1, s.v / 3), down: 0 })
      if (u.standard) flags[u.side].push({ x: p.x + Math.cos(s.a) * 0.25, y: y + 0.35, z: p.z - Math.sin(s.a) * 0.25, lean: 0.07, a: s.a - 1.1 })
      // пыль из под ног
      if (run && !b.snow && !u.down && u.index % 4 === 0 && b.kind !== 'ford') { const q = (now * 1.1 + seedU) % 1; smoke.add(p.x - Math.sin(s.a) * q, y + 0.25 + q * 0.5, p.z - Math.cos(s.a) * q, 0.7 + q * 1.8, 0.62, 0.54, 0.42, 0.2 * (1 - q)) }
      if (b.kind === 'ford' && move && y < 0 && u.index % 2 === 0) { const q = (now * 2 + seedU) % 1; smoke.add(p.x, 0.1 + q * 0.4, p.z, 0.5 + q, 0.86, 0.94, 0.97, 0.35 * (1 - q)) }
    }
    army?.show(list)
    banners.forEach((n, i) => n.show(flags[i], now))
    horses?.show(ride)
    fleet?.forEach((n, i) => n.show(ships[i]))
    // ---------- стрелы, ядра, дым выстрелов ----------
    bolts.count = balls.count = 0
    for (const s of f.shots) {
      const arm = kinds[s.side * (SOLDIERS + FOLK) + 4]?.arm, gun = sea ? !galley : arm === 'gun', a = spot(s.x, s.z), e = spot(s.x + s.dir * s.range, s.z), ya = sea ? 2.2 : ground(a.x, a.z) + 1.45, ye = sea ? 1.4 : ground(e.x, e.z) + 1, q = s.flight, arc = gun ? 0.4 : 3.2 * spread
      const w = (t: number, o: T.Vector3): T.Vector3 => o.set(mix(a.x, e.x, t), mix(ya, ye, t) + Math.sin(Math.PI * t) * arc, mix(a.z, e.z, t))
      if (gun) {
        for (let i = 0; i < 4; i++) smoke.add(mix(a.x, e.x, 0.05 + i * 0.03 + q * 0.03), ya + 0.1 + q * (0.6 + i * 0.3), mix(a.z, e.z, 0.05 + i * 0.03 + q * 0.03), (0.6 + q * 2.6) * (sea ? 2.4 : 1), 0.88, 0.87, 0.84, 0.5 * (1 - q))
        if (q < 0.12) flame.add(mix(a.x, e.x, 0.05), ya, mix(a.z, e.z, 0.05), sea ? 2.4 : 0.9, 1, 0.72, 0.3, 1)
        if (sea && balls.count < 80) { w(q, at); balls.setMatrixAt(balls.count++, m4.makeTranslation(at.x, at.y, at.z)) }
      } else if (bolts.count < 158) {
        w(q, at); w(Math.min(1, q + 0.02), dir).sub(at).normalize()
        bolts.setMatrixAt(bolts.count++, m4.compose(at, q4.setFromUnitVectors(up, dir), one))
      }
    }
    bolts.instanceMatrix.needsUpdate = balls.instanceMatrix.needsUpdate = true
    // ---------- пожар ----------
    const hearth: { x: number; y: number; z: number; r: number; k: number }[] = []
    if (f.fire > 0) {
      if (b.kind === 'execution') { const p = spot(0, 0); hearth.push({ x: p.x, y: ground(p.x, p.z) + 1.2, z: p.z, r: 1.3, k: f.fire }) }
      else if (sea) for (const i of [0, 1]) { const s = ships[1 - (b.retreat ? 0 : 1)][i * 3 + 1]; if (s) hearth.push({ x: s.x, y: 2.4, z: s.z, r: 2.2, k: f.fire }) }
      else place.burning.forEach((n, i) => { const t = city.buildingTop(n), k = Math.min(1, Math.max(0, f.fire * 1.7 - i * 0.09)); if (t && k > 0) hearth.push({ x: t[0], y: t[1] - 1.6, z: t[2], r: 3, k }) })
    }
    for (const h of hearth) {
      const n = mobile ? 7 : 17
      for (let i = 0; i < n; i++) {
        const s1 = noise(i * 7 + h.x), s2 = noise(i * 13 + h.z), q = (now * (0.55 + s1 * 0.4) + s2) % 1, a = s1 * 6.28, r = h.r * Math.sqrt(s2) * (1 - q * 0.6)
        flame.add(h.x + Math.cos(a) * r, h.y + q * h.r * 1.5, h.z + Math.sin(a) * r, h.r * (1.15 - q * 0.75) * h.k, 1, 0.52 - q * 0.26, 0.14, 0.85 * h.k * (1 - q))
      }
      for (let i = 0; i < (mobile ? 6 : 15); i++) { const q = (now * 0.075 + i / (mobile ? 6 : 15) + noise(h.x)) % 1; smoke.add(h.x + q * 17 + Math.sin(i * 2 + now * 0.3) * h.r * 0.5, h.y + h.r + q * 26, h.z - q * 8 + Math.cos(i * 3) * h.r * 0.5, h.r * (1.1 + q * 4.6), 0.16 + q * 0.2, 0.15 + q * 0.19, 0.15 + q * 0.18, 0.62 * h.k * (1 - q) * Math.min(1, q * 7)) }
    }
    lamps.forEach((l, i) => { const h = hearth[i * 2] ?? hearth[i]; l.intensity = h ? h.k * (b.night ? 420 : 90) * (0.85 + 0.15 * Math.sin(now * 13 + i * 2) * Math.sin(now * 7.3)) : 0; if (h) l.position.set(h.x, h.y + 3, h.z) })
    // ворота выбиты: пыль и щепа
    if (siege && !b.peaceful) { const o = opening(b, f); if (o > 0 && o < 1) for (let i = 0; i < 16; i++) { const p = spot(6 + noise(i) * 3 - 1.5, (noise(i + 9) - 0.5) * 5); smoke.add(p.x, ground(p.x, p.z) + 0.6 + o * 3 * noise(i + 4), p.z, 1.5 + o * 4, 0.6, 0.54, 0.45, 0.5 * (1 - o)) } }
    // обвал в ущелье
    if (b.id === 'lore-battle-wolf-gorge' && f.time > 0.42 && f.time < 0.7) for (let i = 0; i < 14; i++) { const q = Math.min(1, (f.time - 0.42) * 5), p = spot(noise(i) * 36 - 18, (i % 2 ? 1 : -1) * (17 - q * 14)); smoke.add(p.x, ground(p.x, p.z) + 0.8, p.z, 3 + q * 3, 0.6, 0.55, 0.48, 0.3 * (1 - q)) }
    smoke.end(); flame.end()
    city.tick(dt, now, camera)
    if (ticks++ % (place.real ? 3 : 2) === 0 || city.takeDirty()) renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
  }
  return {
    draw,
    shot(s: Shot) { shot = s; jump = false },
    resize(w: number, h: number) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 62 : 48; camera.updateProjectionMatrix() },
    ready: () => !!army,
    probe: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, camera, orbit, city, place }),
    dispose() { orbit.dispose(); army?.dispose(); smoke.dispose(); flame.dispose(); banners.forEach((n) => n.dispose()); horses?.dispose(); fleet?.forEach((n) => n.dispose()); for (const t of trash) t.dispose(); city.dispose(); renderer.dispose() }
  }
}
export type Scene3d = Awaited<ReturnType<typeof scene3d>>

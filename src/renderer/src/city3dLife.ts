import * as THREE from 'three'
import { cat, pigeon, hen, quadruped, cow, sheep, soft } from './city3d/livestock'
import { cartFrame, cartWheel, horseBody, horseShin, horseThigh } from './city3d/horse'
import { gatherings, meetingPlaces, visit, type Stop } from './city3d/market'
import { Bucket } from './city3d'
import type { Streets } from './city3dStreets'
import type { Feat, Race } from './city3dRaces'
import { detour } from './city3d/detour'
import { createCitizens, strideFor } from './city3d/citizens'
import { FAR_FEATURES, farGear, farHair, farHead, farLeg, farLong, farSkirt, farTorso } from './city3d/farFigure'
import { wardrobe, type Look } from './city3d/wardrobe'
import { phrase, type Role } from './city3dSpeech'
import { PODIUM, TASKS, placeProps, podium, type Act } from './city3d/tasks'
import type { HeraldNews } from './tidings'

type P2 = [number, number]
const enum K { Man, Woman, Child, Guard, Vendor }

interface Person {
  kind: K
  x: number
  z: number
  a: number
  ph: number
  speed: number
  side: number
  scale: number
  path: Float32Array | null
  seg: number
  laneX: number
  /** шаг в сторону от встречного */
  pushX: number
  pushZ: number
  laneZ: number
  rest: number
  home: P2
  /** Показан ли сейчас: тот, кто вошёл в дом, исчезает до следующего выхода */
  inside: boolean
  race: Race
  /** Особые черты: номер меша и место в нём */
  slots: [number, number][]
  shown: boolean
  y: number
  /** Бродит сам по себе, а не идёт по маршруту: иначе все сходятся на главную улицу */
  wander: boolean
  /** Где нарисован на этом кадре (со сдвигом от оси улицы) и идёт ли */
  dx: number
  dz: number
  moving: boolean
  stop?: Stop
  talking?: boolean
  lamplighter?: boolean
  lift?: number
  look: Look | null
  /** Дозор на стене или башне: ломаная с высотами, своя высота вместо земли */
  beat?: [number, number, number][]
  leg?: number
  dir?: 1 | -1
  high?: number
  /** Отряд: у старшего — след, по которому идут остальные, у бойца — старший и место в строю */
  trail?: number[]
  lead?: Person
  back?: number
  /** Чем занят прямо сейчас */
  act?: Act
  /** Работник: место, где стоит за делом, и сколько ещё там пробудет */
  job?: { spot: Spot | null; left: number; load?: Act }
  /** Идёт слушать глашатая: место в толпе */
  hear?: { x: number; z: number; a: number; stage: Stage; there: boolean }
  crier?: boolean
  /** Куда хочет повернуться гуляющий без цели */
  aim?: number
}
/** Место дела: житель стоит в точке и смотрит вдоль a */
interface Spot { act: Act; x: number; z: number; a: number; busy: boolean }
interface Stage { x: number; z: number; a: number; y: number; man: Person; phase: 'wait' | 'up' | 'cry' | 'down'; clock: number; line: number; way: number; news: HeraldNews | null; crowd: Person[] }
export interface PersonInfo { race: Race; role: string; say: string }
export interface Speech { id: number; text: string; x: number; y: number; z: number }

const CLOTHES: Record<string, string[]> = {
  styria: ['#2a2630', '#3a3540', '#322a30', '#4a4048', '#3a3028', '#2e2e36'],
  church: ['#d8d2c2', '#8a8678', '#3f4f6a', '#a89f8a', '#6a7a8a', '#c9c2ae'],
  south: ['#b8553a', '#d9a23c', '#3f7a7a', '#8a3f5a', '#cdb88a', '#5a7a3a', '#c97a3a'],
  kalt: ['#6a6a48', '#7d5f3a', '#4a5a3a', '#8a7a52', '#5a4a30'],
  argus: ['#5a4038', '#3f4a5a', '#6a5a40', '#4a4a4a', '#7a6a58'],
  empire: ['#7a3b2e', '#3f5f7a', '#6a7a3a', '#8a6a3a', '#5a4a6a', '#a8a08a', '#3f6a4a', '#9a5f3a']
}
const GUARD: Record<string, string> = { styria: '#1e1a22', church: '#e6e0d0', south: '#7a2f2f', kalt: '#4a5230', argus: '#3a3a40', empire: '#8f2f2f' }

export interface Life {
  tick: (dt: number, t: number, night: number, focus: THREE.Vector3, boost: number) => void
  /** куда падают тени прохожих: направление на солнце */
  setSun: (dir: THREE.Vector3) => void
  setMarks: (on: boolean) => void
  pick: (o: THREE.Vector3, d: THREE.Vector3, maxT: number) => PersonInfo | null
  /** Ближайший житель впереди (до range м), который «заговаривает»; после реплики молчит 30 с */
  speak: (o: THREE.Vector3, d: THREE.Vector3, range: number, t: number) => Speech | null
  /** Сколько жителей какого народа сейчас в городе */
  census: { race: Race; count: number }[]
  /** Помосты на площадях и новые вести для них */
  stages: { x: number; z: number; a: number }[]
  setNews: (list: HeraldNews[]) => void
  /** Что сейчас кричит ближайший к точке глашатай */
  crying: (at: THREE.Vector3) => { id: number; who: string; text: string; x: number; y: number; z: number } | null
  dispose: () => void
}

/** Жители поселения: ходят по улицам от двери к двери, торгуют, стоят в карауле; повозки, куры, собаки, овцы. */
export function createLife(o: {
  scene: THREE.Scene
  streets: Streets | null
  heightAt: (x: number, z: number) => number
  gridAt: (x: number, z: number) => number
  doors: P2[]
  pois: P2[]
  gates: P2[]
  /** Дозорные пути по стенам и башням */
  beats?: [number, number, number][][]
  /** Размах укреплений 0–4: от него число дозорных и отрядов */
  rank?: number
  vendors: { x: number; z: number; a: number }[]
  hub?: P2
  lamps?: { x: number; z: number }[]
  center: P2
  radius: number
  size: P2
  style: string
  buildings: number
  abandoned?: boolean
  mobile: boolean
  rnd: () => number
  dot: THREE.Texture
  population: { race: Race; weight: number }[]
  state?: string
  culture?: string
  gov?: string
  /** Что объявляют на площади (по одному помосту на глашатая) */
  news?: HeraldNews[]
}): Life {
  if (o.abandoned) {
    return { tick() {}, setSun() {}, setMarks() {}, pick: () => null, speak: () => null, setNews() {}, crying: () => null, stages: [], census: [], dispose() {} }
  }
  const { scene, streets, heightAt, doors, pois, gates, rnd: R } = o
  // помосты глашатаев занимают место на площади: остальные обходят их, как фонтан
  const boards: { x: number; z: number; a: number }[] = []
  const gridAt = (x: number, z: number): number => { for (const b of boards) if ((b.x - x) ** 2 + (b.z - z) ** 2 < 5.3) return -1; return o.gridAt(x, z) }
  const lot = (n: number): number => { let q = Math.imul(n ^ 0x2545f491, 0x9e3779b1) >>> 0; q ^= q >>> 15; return (Math.imul(q, 0x85ebca6b) >>> 0) / 4294967296 }
  {
    // место: ровная свободная площадка ближе к середине главной площади, лицом туда, где просторнее
    const [hx, hz] = o.hub ?? o.center, clear = (x: number, z: number): boolean => o.gridAt(x, z) === 0 && heightAt(x, z) > 0.2
    const want = o.buildings < 10 ? 0 : Math.max(1, o.news?.length ?? 1)
    const found: { x: number; z: number; a: number; v: number }[] = []
    for (let rr = 0; rr <= 44; rr += 2) for (let k = 0; k < (rr ? 14 : 1); k++) {
      const x = hx + Math.sin(k * 0.4488 + rr) * rr, z = hz + Math.cos(k * 0.4488 + rr) * rr, y = heightAt(x, z)
      let ok = clear(x, z)
      for (let j = 0; ok && j < 12; j++) for (const d of [1.2, 2.3]) { const xx = x + Math.sin(j * 0.5236) * d, zz = z + Math.cos(j * 0.5236) * d; if (!clear(xx, zz) || Math.abs(heightAt(xx, zz) - y) > 0.45) { ok = false; break } }
      if (!ok || o.vendors.some((v) => Math.hypot(v.x - x, v.z - z) < 4.5)) continue
      for (let j = 0; j < 12; j++) {
        const a = j * 0.5236
        let room = 0
        for (let q = -2; q <= 2; q++) for (let d = 3; d <= 8; d += 1.25) if (clear(x + Math.sin(a + q * 0.28) * d, z + Math.cos(a + q * 0.28) * d)) room++
        if (clear(x - Math.sin(a) * 2.8, z - Math.cos(a) * 2.8)) room += 2
        found.push({ x, z, a, v: room - rr * 0.3 })
      }
    }
    found.sort((a, b) => b.v - a.v)
    for (const f of found) { if (boards.length >= want) break; if (boards.every((b) => Math.hypot(b.x - f.x, b.z - f.z) > 20)) boards.push(f) }
  }
  const dress = wardrobe(o.state ?? '', o.style)
  const clothes = CLOTHES[o.style] ?? CLOTHES.empire
  const N = o.buildings
  // фонтаны, памятники и мелкие предметы; дома (1…N) в расчёт не идут, дорога и так кончается у двери
  const inTheWay = (x: number, z: number): boolean => { const v = gridAt(x, z); return v === -1 || v > N }
  const trip = (a: P2, b: P2): Float32Array | null => {
    const path = streets?.trip(a, b)
    return path ? detour(path, inTheWay) : null
  }
  const pick = <T,>(a: T[]): T => a[Math.floor(R() * a.length)]
  const disposable: { dispose: () => void }[] = []
  const meshes: THREE.InstancedMesh[] = []
  const pMat = new THREE.MeshLambertMaterial({ vertexColors: true })
  disposable.push(pMat)

  const people: Person[] = []
  // раса: сперва по одному из самых заметных народов, чтобы в большом городе встречались все, затем по долям
  const total = o.population.reduce((a, q) => a + q.weight, 0) || 1
  const drawRace = (filter?: (r: Race) => boolean): Race => {
    const list = filter ? o.population.filter((q) => filter(q.race)) : o.population
    const sum = list.reduce((a, q) => a + q.weight, 0)
    let x = R() * sum
    for (const q of list) { x -= q.weight; if (x <= 0) return q.race }
    return list[0]?.race ?? o.population[0].race
  }
  const guaranteed: Race[] = N > 150 ? o.population.map((q) => q.race).slice(0, Math.min(o.population.length, 60)) : o.population.filter((q) => q.weight / total > 0.02).map((q) => q.race)
  const add = (kind: K, x: number, z: number, a: number, race = drawRace()): Person => {
    const small = kind === K.Child
    const p: Person = { kind, x, z, a, ph: R() * 6.28, speed: (1 + R() * 0.55) * (0.75 + race.h * 0.3), side: (0.12 + R() * 0.42) * (N > 150 ? 3.6 : 1.7), scale: small ? 0.62 : 0.94 + R() * 0.12, path: null, seg: 0, laneX: 0, laneZ: 0, pushX: 0, pushZ: 0, rest: 0, home: [x, z], inside: false, race, slots: [], shown: true, y: 0, wander: false, dx: x, dz: z, moving: false, look: null }
    if (small) p.speed *= 1.25
    people.push(p)
    return p
  }

  // ---- кто живёт в городе ----
  const walkers = Math.min(o.mobile ? 160 : 1100, Math.round(N * (o.mobile ? 0.38 : 0.95)) + 16)
  const focusNow = new THREE.Vector3(o.center[0], 0, o.center[1])
  let nearR = Math.max(90, Math.min(220, o.radius * 0.6))
  const hub = o.hub ?? o.center
  const central = doors.filter(([x,z]) => Math.hypot(x-hub[0],z-hub[1]) < Math.max(50, o.radius*.29))
  const busyDoor = (): P2 => pick(central.length && R() < .58 ? central : doors)
  const nearDoor = (): P2 => {
    let d = busyDoor()
    for (let i = 0; i < 14; i++) {
      if (Math.hypot(d[0] - focusNow.x, d[1] - focusNow.z) < nearR) return d
      d = busyDoor()
    }
    return d
  }
  /** Поворот за кадр: быстро, но не рывком */
  const turnBy = (da: number, dt: number): number => Math.max(-dt * 5, Math.min(dt * 5, da * Math.min(1, dt * 6)))
  /** Человек остаётся ровно там, где его видно: сдвиг к краю улицы входит в само место */
  const settle = (p: Person): void => { p.x += p.laneX; p.z += p.laneZ; p.laneX = p.laneZ = 0 }
  const nextTrip = (p: Person, teleport = !p.path): void => {
    if (!streets || !doors.length) return
    // кто вышел из дома — выходит рядом с тем местом, куда смотрят: большой город не кажется пустым
    if (!teleport) settle(p)
    const from: P2 = teleport ? nearDoor() : [p.x, p.z]
    // чаще всего — к соседям: по переулкам, а не всем скопом по главной улице
    const roll = R()
    let to = roll < 0.15 && pois.length ? pick(pois) : nearDoor()
    if (roll >= 0.15 && roll < 0.8) for (let i = 0; i < 20; i++) {
      const d = pick(doors)
      if (Math.hypot(d[0] - from[0], d[1] - from[1]) < 45) { to = d; break }
    }
    const path = trip(from, to)
    if (!teleport) {
      // дороги отсюда нет: возвращается, откуда пришёл, а не переносится в другой квартал
      if (!path && p.path) for (let i = 0, back = p.path.slice(), n = back.length / 2; i < n; i++) { p.path[i * 2] = back[(n - 1 - i) * 2]; p.path[i * 2 + 1] = back[(n - 1 - i) * 2 + 1] }
      else p.path = path
      p.seg = 0
      if (!p.path) p.wander = true
      return
    }
    p.path = path ?? trip(nearDoor(), nearDoor()) ?? trip(pick(doors), pick(doors))
    p.seg = 0
    p.laneX = p.laneZ = 0
    if (p.path) { p.x = p.path[0]; p.z = p.path[1] }
  }
  for (let i = 0; i < walkers && doors.length; i++) {
    const r = R()
    const race = i < guaranteed.length ? guaranteed[i] : drawRace()
    const p = add(r < 0.42 ? K.Man : r < 0.86 ? K.Woman : K.Child, 0, 0, 0, race)
    nextTrip(p)
    if (!p.path) {
      const d = busyDoor()
      p.wander = true
      p.x = d[0]; p.z = d[1]; p.a = R() * 6.283
      continue
    }
    if (i % 5 < 3) {
      p.wander = true
      const d = busyDoor()
      p.x = d[0]; p.z = d[1]; p.a = R() * 6.283; p.path = null
      continue
    }
    // часть уже в пути: город живой с первого кадра
    p.seg = Math.floor(R() * (p.path.length / 2 - 1)) * 2
    p.x = p.path[p.seg]
    p.z = p.path[p.seg + 1]
  }
  for (const v of o.vendors) add(K.Vendor, v.x, v.z, v.a)
  const guardRace = (r: Race): boolean => r.h >= 0.72 && !r.feats?.includes('wings') && !r.feats?.includes('crab')
  // караул у ворот и обходы
  for (const g of gates) for (const sd of [-1, 1]) {
    const x = g[0] + sd * 1.6, z = g[1] + sd * 1.1
    if (gridAt(x, z) === 0) add(K.Guard, x, z, R() * 6.28, drawRace(guardRace))
  }
  /** Ближайшая свободная клетка вокруг (кольцами 1.5…12 м) */
  const unstick = (p: Person): void => {
    for (let r = 1.5; r <= 12; r += 1.5) for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 6.283, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r
      if (gridAt(x, z) === 0 && groundY(x, z) >= 0.2) { p.x = x; p.z = z; p.a = a; return }
    }
  }
  const patrols = Math.min(o.mobile ? 8 : 30, Math.floor(N / 40))
  for (let i = 0; i < patrols; i++) {
    const p = add(K.Guard, 0, 0, 0, drawRace(guardRace))
    nextTrip(p)
    if (!p.path) { people.pop(); continue }
    p.speed = 1.05
  }

  // дозор на стенах: ходит от башни к башне, на башнях стоят и смотрят наружу
  const beats = o.beats ?? [], rank = o.rank ?? 0
  const watch = Math.min(beats.length, (o.mobile ? 8 : 18) + rank * (o.mobile ? 6 : 24))
  for (let i = 0; i < watch; i++) {
    const beat = beats[Math.floor((i * beats.length) / watch)]
    const leg = Math.floor(R() * Math.max(1, beat.length - 1)), u = beat.length > 1 ? R() : 0
    const A = beat[leg], B = beat[Math.min(beat.length - 1, leg + 1)]
    const p = add(K.Guard, A[0] + (B[0] - A[0]) * u, A[2] + (B[2] - A[2]) * u, Math.atan2(A[0] - o.center[0], A[2] - o.center[1]), drawRace(guardRace))
    p.beat = beat; p.leg = leg; p.dir = 1; p.side = 0; p.speed = 0.95
    p.high = A[1] + (B[1] - A[1]) * u
  }
  // отряды: старший идёт обходом, за ним строй по двое
  const squads = N < 170 || !streets ? 0 : Math.min(o.mobile ? 2 : 8, 1 + rank + Math.floor(N / 900))
  for (let q = 0; q < squads; q++) {
    const lead = add(K.Guard, 0, 0, 0, drawRace(guardRace))
    nextTrip(lead)
    if (!lead.path) { people.pop(); break }
    lead.speed = 1.15; lead.side = 0; lead.scale = 1.03; lead.trail = []
    for (let j = 0; j < 6 + rank * 2; j++) {
      const p = add(K.Guard, lead.x, lead.z, lead.a, lead.race)
      p.lead = lead; p.back = 1.7 + Math.floor(j / 2) * 1.35; p.side = j % 2 ? 0.55 : -0.55; p.scale = 0.98; p.speed = 1.15
    }
  }

  // Ночью площадь остаётся под присмотром даже вдали от городских ворот.
  if (N >= 40 && o.vendors.length) {
    const v = o.vendors[Math.floor(o.vendors.length / 2)]
    const x = v.x+Math.sin(v.a)*5.85, z = v.z+Math.cos(v.a)*5.85
    if (gridAt(x,z) === 0 && heightAt(x,z) > .2) add(K.Guard,x,z,v.a+Math.PI*.78,drawRace(guardRace))
  }

  // Часть местных жителей проводит день у воды и лавок. Численность от этого не растёт.
  const stops = meetingPlaces(pois, o.vendors, (x, z) => gridAt(x, z) === 0 && heightAt(x, z) >= .2)
  let served = 0
  for (const p of people) {
    if (served >= Math.min(stops.length, Math.ceil(walkers * .15))) break
    if (!p.wander || p.kind === K.Child || p.race.h > 1.4 || p.race.id === 'vampires') continue
    const stop = stops[served++]
    p.stop = stop
    p.x = stop.x; p.z = stop.z; p.a = stop.a
    p.wander = false
  }

  const free = (x: number, z: number) => gridAt(x,z) === 0 && heightAt(x,z) > .2
  const available = people.filter(p => p.wander && p.kind !== K.Child && p.race.h < 1.4 && p.race.id !== 'vampires')
  const hubs: P2[] = [hub]
  for (const v of o.vendors) if (hubs.every(([x,z]) => Math.hypot(v.x-x,v.z-z)>26)) hubs.push([v.x,v.z])
  const circles = gatherings(hubs, stops, free, Math.min(o.mobile ? 4 : 15,Math.ceil(walkers/31)))
  for (const circle of circles) {
    if (available.length < circle.length) break
    for (const spot of circle) Object.assign(available.pop()!, spot, { wander: false, talking: true })
  }
  // ---- дела ----
  // Место каждого дела находится у чьей-то двери, на берегу или на площади; работник отработал и идёт с ношей к следующему.
  const spots: Spot[] = []
  const roomy = (x: number, z: number, a: number, ahead: number): boolean => {
    for (const [d, w] of [[0, 0], [0, 0.6], [0, -0.6], [ahead * 0.6, 0.5], [ahead * 0.6, -0.5], [ahead, 0]]) { const xx = x + Math.sin(a) * d + Math.cos(a) * w, zz = z + Math.cos(a) * d - Math.sin(a) * w; if (!free(xx, zz) || Math.abs(heightAt(xx, zz) - heightAt(x, z)) > 0.35) return false }
    return spots.every((q) => (q.x - x) ** 2 + (q.z - z) ** 2 > 9) && stops.every((q) => (q.x - x) ** 2 + (q.z - z) ** 2 > 9) && boards.every((b) => Math.hypot(b.x - x, b.z - z) > 9)
  }
  const trades: Act[] = ['sweep', 'chop', 'wash', 'hammer', 'saw', 'dig', 'sit', 'paint', 'draw', 'eat', 'sweep', 'read', 'play', 'dance', 'pray', 'chop', 'sit', 'wash', 'spar']
  const wantSpots = Math.min(o.mobile ? 26 : 130, Math.max(4, Math.round(N * 0.4)))
  const byHub = [...doors].sort((a, b) => Math.hypot(a[0] - hub[0], a[1] - hub[1]) - Math.hypot(b[0] - hub[0], b[1] - hub[1]))
  for (let i = 0; i < wantSpots * 3 && spots.length < wantSpots && byHub.length; i++) {
    // половина дел в сердце города, остальные по всем улицам
    const act = trades[spots.length % trades.length], d = byHub[Math.floor((i % 2 ? lot(i) : lot(i) ** 2.4) * byHub.length)], central2 = act === 'play' || act === 'dance' || act === 'read'
    const [cx, cz] = central2 ? [hub[0] + (lot(i * 7) - 0.5) * 44, hub[1] + (lot(i * 7 + 1) - 0.5) * 44] : d
    for (let k = 0; k < 10; k++) {
      const q = lot(i * 31 + k) * 6.283, rr = 1.4 + k * 0.35, x = cx + Math.sin(q) * rr, z = cz + Math.cos(q) * rr, a = act === 'sweep' ? q + 1.2 : act === 'sit' || act === 'eat' ? Math.atan2(hub[0] - x, hub[1] - z) : q
      if (!roomy(x, z, a, act === 'sweep' || act === 'sit' || act === 'eat' ? 0.8 : 1.3)) continue
      spots.push({ act, x, z, a, busy: false })
      // рядом с музыкантом пляшут, бойцы стоят парами
      if (act === 'spar') { const x2 = x + Math.sin(a) * 1.7, z2 = z + Math.cos(a) * 1.7; if (free(x2, z2)) spots.push({ act, x: x2, z: z2, a: a + Math.PI, busy: false }) }
      if (act === 'play') for (const e of [-0.5, 0.5]) { const x2 = x + Math.sin(a + e) * 3, z2 = z + Math.cos(a + e) * 3; if (free(x2, z2)) spots.push({ act: 'dance', x: x2, z: z2, a: a + e + Math.PI, busy: false }) }
      break
    }
  }
  // рыбаки: край берега, лицом к воде
  for (let i = 0, got = 0; i < 700 && got < (o.mobile ? 3 : 9); i++) {
    const q = lot(i + 9000) * 6.283, d = o.radius * (0.2 + lot(i + 9500) * 1.0), x = o.center[0] + Math.cos(q) * d, z = o.center[1] + Math.sin(q) * d
    if (x < 3 || z < 3 || x > o.size[0] - 3 || z > o.size[1] - 3 || !free(x, z)) continue
    for (let k = 0; k < 8; k++) { const a = k * 0.785; if (heightAt(x + Math.sin(a) * 2.4, z + Math.cos(a) * 2.4) < -0.05 && spots.every((s) => Math.hypot(s.x - x, s.z - z) > 6)) { spots.push({ act: 'fish', x, z, a, busy: false }); got++; break } }
  }
  const fits = (p: Person, act: Act): boolean => act === 'hammer' || act === 'chop' || act === 'saw' || act === 'spar' ? p.kind === K.Man || (act === 'spar' && p.kind === K.Guard) : act === 'wash' ? p.kind === K.Woman : true
  const loads: (Act | undefined)[] = ['carry', 'sack', 'yoke', undefined, undefined, undefined]
  const nextJob = (p: Person): void => {
    const j = p.job!
    if (j.spot) j.spot.busy = false
    j.spot = null
    p.act = undefined
    let best: Spot | null = null, bd = 1e9
    for (let i = 0; i < 14; i++) { const q = spots[Math.floor(R() * spots.length)]; if (q.busy || !fits(p, q.act)) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 6 && d < bd) { bd = d; best = q } }
    if (!best) { j.left = 4; return }
    best.busy = true
    j.spot = best
    j.left = 90 + R() * 170
    j.load = p.kind === K.Man || p.kind === K.Woman ? loads[Math.floor(R() * loads.length)] : undefined
    if (p.kind === K.Woman && j.load === 'sack') j.load = 'carry'
    p.path = trip([p.x, p.z], [best.x, best.z])
    p.seg = 0; p.laneX = p.laneZ = 0; p.rest = 0
    if (!p.path) { best.busy = false; j.spot = null; j.left = 4 }
  }
  {
    const hands = people.filter((p) => p.wander && (p.kind === K.Man || p.kind === K.Woman) && p.race.h < 1.4 && p.race.id !== 'vampires' && !p.talking)
    let i = 0
    for (const q of spots) {
      const at = hands.findIndex((p, k) => k >= 0 && fits(p, q.act))
      if (at < 0) break
      if (i++ % 6 === 5) continue // часть мест свободна: есть куда перейти
      const p = hands.splice(at, 1)[0]
      q.busy = true
      Object.assign(p, { wander: false, path: null, x: q.x, z: q.z, a: q.a, act: q.act, inside: false, rest: 0, job: { spot: q, left: 40 + R() * 200 } })
    }
    // дети гоняют обруч
    let kids = 0
    for (const p of people) if (p.kind === K.Child && p.wander && kids++ % 2 === 0) p.act = 'hoop'
    // прохожие с ношей
    let walk = 0
    for (const p of people) if (p.path && !p.job && (p.kind === K.Man || p.kind === K.Woman) && walk++ % 5 === 0) p.act = p.kind === K.Woman ? (walk % 2 ? 'carry' : 'yoke') : walk % 2 ? 'sack' : 'carry'
  }

  // ---- глашатаи ----
  const stages: Stage[] = boards.map((b, i) => {
    const man = add(K.Man, b.x, b.z, b.a, [...o.population].filter((q) => guardRace(q.race)).sort((c, d) => d.weight - c.weight)[0]?.race ?? drawRace())
    man.crier = true; man.scale = 1.03; man.side = 0; man.speed = 1.1
    return { ...b, y: heightAt(b.x, b.z), man, phase: 'cry', clock: i * 1.5, line: 0, way: 0, news: o.news?.[i] ?? null, crowd: [] }
  })
  const onStage = (s: Stage, x: number, z: number): P2 => [s.x + Math.cos(s.a) * x + Math.sin(s.a) * z, s.z - Math.sin(s.a) * x + Math.cos(s.a) * z]
  /** Созвать толпу; now: сразу на места (первый кадр), иначе люди подходят сами */
  const gather = (s: Stage, now: boolean): void => {
    const size = Math.min(o.mobile ? 9 : 26, 5 + Math.floor(walkers * 0.2)), idle = people.filter((p) => (p.wander || (p.path && !p.job && !p.trail)) && !p.hear && !p.crier && !p.lead && !p.stop && !p.talking && p.kind !== K.Guard && p.kind !== K.Vendor && p.race.id !== 'vampires')
    idle.sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))
    let n = 0
    for (let row = 0; row < 5 && n < size; row++) for (let k = 0; k < 7 + row * 2 && n < size; k++) {
      const spread = 1.7, a = s.a + ((k + 0.5) / (7 + row * 2) - 0.5) * spread + (lot(row * 40 + k) - 0.5) * 0.1, d = 3.7 + row * 1.15 + (lot(row * 77 + k * 3) - 0.5) * 0.45
      const x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d
      if (!free(x, z) || lot(row * 13 + k * 5) < 0.12) continue
      const p = idle[n]
      if (!p) break
      if (!now && Math.hypot(p.x - x, p.z - z) > 60) { n = size; break }
      n++
      if (!now) settle(p)
      const way = now ? null : trip([p.x, p.z], [x, z])
      if (!now && !way) continue
      p.hear = { x, z, a: a + Math.PI, stage: s, there: now }
      p.act = now ? 'listen' : undefined
      p.wander = false; p.inside = false; p.rest = 0; p.laneX = p.laneZ = 0; p.seg = 0
      if (now) { p.x = x; p.z = z; p.a = a + Math.PI; p.path = null } else p.path = way
      s.crowd.push(p)
    }
  }
  const dismiss = (s: Stage): void => { for (const p of s.crowd) { p.hear = undefined; p.act = undefined; p.path = null; p.wander = false; nextTrip(p, false); p.rest = R() * 5 } s.crowd = [] }
  for (const s of stages) {
    const [x, z] = onStage(s, PODIUM.stand[0], PODIUM.stand[1])
    Object.assign(s.man, { x, z, a: s.a, high: s.y + PODIUM.h, act: 'cry' })
    if (s.news) gather(s, true)
  }
  /** Подняться по ступеням, сказать всё по строчке, спуститься, передохнуть */
  const preach = (s: Stage, dt: number, awake: boolean): boolean => {
    const p = s.man, route = [PODIUM.foot, PODIUM.step, PODIUM.stand].map((q) => onStage(s, q[0], q[1])), high = [s.y, s.y + PODIUM.h, s.y + PODIUM.h]
    if (s.phase === 'wait') {
      p.act = undefined
      s.clock -= dt
      if (s.clock <= 6 && !s.crowd.length && awake && s.news) gather(s, false)
      if (s.clock <= 0 && awake && s.news) { s.phase = 'up'; s.way = 0 }
      return false
    }
    if (s.phase === 'cry') {
      p.act = 'cry'
      p.a += turnBy(Math.atan2(Math.sin(s.a - p.a), Math.cos(s.a - p.a)), dt)
      s.clock += dt
      const text = s.news?.lines[s.line] ?? ''
      if (s.clock > 3.2 + text.length * 0.062) { s.clock = 0; s.line++; for (const q of s.crowd) if (q.hear?.there) q.act = lot(s.line * 97 + Math.round(q.x * 31)) < 0.22 ? 'cheer' : 'listen' }
      if (!s.news || s.line >= s.news.lines.length || !awake) { s.phase = 'down'; s.way = 0; s.line = 0; s.clock = 0; dismiss(s) }
      return false
    }
    p.act = undefined
    const order = s.phase === 'up' ? [0, 1, 2] : [2, 1, 0], from = order[s.way], to = order[s.way + 1]
    if (to === undefined) { if (s.phase === 'up') { s.phase = 'cry'; s.line = 0; s.clock = 0 } else { s.phase = 'wait'; s.clock = 22 + R() * 16 } return false }
    const dx = route[to][0] - p.x, dz = route[to][1] - p.z, l = Math.hypot(dx, dz), st = 1.05 * dt, whole = Math.hypot(route[to][0] - route[from][0], route[to][1] - route[from][1]) || 1
    if (l <= st) { p.x = route[to][0]; p.z = route[to][1]; p.high = high[to]; s.way++ } else {
      p.x += (dx / l) * st; p.z += (dz / l) * st; p.a += turnBy(Math.atan2(Math.sin(Math.atan2(dx, dz) - p.a), Math.cos(Math.atan2(dx, dz) - p.a)), dt)
      p.high = high[to] + (high[from] - high[to]) * Math.min(1, l / whole)
    }
    return true
  }

  // Фонарщик отходит от столба вдоль проверенного участка и возвращается зажечь свет.
  const posts = [...(o.lamps ?? [])].sort((a,b) => Math.hypot(a.x-hub[0],a.z-hub[1])-Math.hypot(b.x-hub[0],b.z-hub[1]))
  let keepers = 0
  for (const lamp of posts) {
    if (keepers >= (o.mobile ? 3 : 9)) break
    const a = Math.atan2(lamp.x-hub[0], lamp.z-hub[1])
    const stop = meetingPlaces([], [{ ...lamp, a: a+Math.PI, x: lamp.x+2.35*Math.sin(a), z: lamp.z+2.35*Math.cos(a) }],free)[0]
    if (!stop) continue
    const keeper = add(K.Man,stop.x,stop.z,stop.a,drawRace(guardRace))
    keeper.stop = stop
    keeper.lamplighter = true
    stop.wait = 1 + keepers++*.81
  }

  // У каждого взрослого есть куда идти. Бесцельно по улице бегают только дети с обручем.
  for (const p of people) if (p.wander && p.act !== 'hoop') {
    p.wander = false
    nextTrip(p, true)
    if (!p.path) { p.wander = true; continue }
    p.seg = Math.floor(R() * (p.path.length / 2 - 1)) * 2
    p.x = p.path[p.seg]; p.z = p.path[p.seg + 1]
  }

  // Несколько прохожих могут выбрать одну дверь. Разводим их перед первым кадром,
  // сохраняя места торговцев, покупателей и караула и не меняя случайность города.
  const occupied = new Set<string>()
  const cellKey = (x: number, z: number) => Math.round(x) + ':' + Math.round(z)
  for (const p of people) if (!p.wander) occupied.add(cellKey(p.x, p.z))
  for (const p of people) if (p.wander) {
    if (occupied.has(cellKey(p.x, p.z))) {
      for (let k = 0; k < 18; k++) {
        const a = p.a + k * 2.4, r = 1.15 + k * .14
        const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r
        if (occupied.has(cellKey(x, z)) || gridAt(x, z) !== 0 || heightAt(x, z) < .2) continue
        p.x = x
        p.z = z
        break
      }
    }
    occupied.add(cellKey(p.x, p.z))
  }

  // ---- модели ----
  const inst = (g: THREE.BufferGeometry, n: number, shadow = false): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(g, pMat, Math.max(1, n))
    m.count = n
    m.frustumCulled = false
    m.castShadow = shadow
    scene.add(m)
    meshes.push(m)
    disposable.push(g)
    return m
  }
  const part = (f: (b: Bucket) => void): THREE.BufferGeometry => { const b = new Bucket(); f(b); return b.geometry()! }
  const torsoG = farTorso(), skirtG = farSkirt(), legG = farLeg(), headG = farHead(), hairG = farHair(), longG = farLong(), gearG = farGear()
  const FEAT = Object.fromEntries(Object.entries(FAR_FEATURES).map(([k, f]) => [k, f()])) as Record<Feat, THREE.BufferGeometry>
  const FEAT_NAMES = Object.keys(FEAT) as Feat[]
  // у рас с чешуёй, мехом или корой женщины без юбок: своя одежда не прячет ноги
  const skirted = (p: Person): boolean => p.kind === K.Woman && !p.race.feats?.some((f) => f === 'crab' || f === 'snout' || f === 'beak' || f === 'leaves')
  const guards = people.filter((p) => p.kind === K.Guard)
  const longHaired = people.filter((p) => p.kind === K.Woman && !p.race.bald && !p.race.feats?.includes('crab'))
  const col = new THREE.Color()

  // особые черты: только у тех, кому положены; бород нет у женщин и детей
  const featOf = (p: Person): Feat[] => p.look?.high ? ['wings'] : (p.race.feats ?? []).filter((f) => !((f === 'beard' || f === 'beardBig') && p.kind !== K.Man && p.kind !== K.Guard && p.kind !== K.Vendor))
  // Рост, народ и сословие не меняются при переключении детализации.
  people.forEach((p, i) => {
    const r = p.race
    const skin = pick(r.skin), hc = pick(r.hair)
    const role = p.kind === K.Woman ? 'woman' : p.kind === K.Child ? 'child' : p.kind === K.Guard ? 'guard' : p.kind === K.Vendor ? 'vendor' : 'man'
    const cl = pick(r.cloth ?? clothes)
    const legs = r.feats?.some(f => ['snout', 'beak', 'crab', 'leaves'].includes(f)) || r.id === 'tabaxi' ? skin : '#3a332c'
    p.look = dress({ race: r, role, skin, hair: hc, cloth: role === 'guard' ? GUARD[o.style] ?? GUARD.empire : cl, legs, skirt: null, seed: (i * 2654435761) >>> 0 })
    if (p.crier) { const c = stages.find((s) => s.man === p)?.news?.colors ?? ['#7a2a26', '#e0c070']; Object.assign(p.look, { calling: 'знать', cloth: c[0], trim: '#e0b84a', sash: c[1], high: false, skirt: null }) }
    if (p.lamplighter) Object.assign(p.look, { calling: 'фонарщик', cloth: '#bb7029', high: false, skirt: null })
  })
  for (const p of people) if (skirted(p)) {
    const color = pick(p.race.cloth ?? clothes)
    p.look!.skirt ??= color
  }
  const robes = people.filter(p => p.look!.skirt)
  // карта теней города неподвижна, поэтому тень идущего рисуется отдельно (см. shadeG), иначе она отстаёт от хозяина
  const torso = inst(torsoG, people.length), skirt = inst(skirtG, robes.length)
  const legs = inst(legG, (people.length - robes.length) * 2)
  const head = inst(headG, people.length), hair = inst(hairG, people.length)
  const gear = inst(gearG, guards.length), longM = inst(longG, longHaired.length)
  const featCount = new Map<Feat, number>()
  people.forEach((p) => featOf(p).forEach((f) => featCount.set(f, (featCount.get(f) ?? 0) + 1)))
  const featMeshes = new Map<Feat, THREE.InstancedMesh>()
  for (const f of FEAT_NAMES) {
    const n = featCount.get(f)
    if (n) featMeshes.set(f, inst(FEAT[f], n, f === 'wings' || f === 'crab'))
    else FEAT[f].dispose()
  }
  const featList = [...featMeshes.keys()]
  const featUsed = new Map<Feat, number>()
  const leg2 = new Map<Person, number>()
  let lIdx = 0
  people.forEach((p, i) => {
    const { skin, hair: hc, cloth, legs: legC, race: r } = p.look!
    torso.setColorAt(i, col.set(cloth))
    head.setColorAt(i, col.set(skin))
    hair.setColorAt(i, col.set(p.kind === K.Guard ? '#55555c' : r.bald ? skin : hc))
    if (!p.look!.skirt) { leg2.set(p, lIdx); legs.setColorAt(lIdx++, col.set(legC)); legs.setColorAt(lIdx++, col.set(legC)) }
    p.slots = featOf(p).map((f) => {
      const slot = featUsed.get(f) ?? 0
      featUsed.set(f, slot + 1)
      const m = featMeshes.get(f)!
      // цвет черты: борода и крылья как волосы, рога и бивни — свои белёсые, остальное как кожа
      if (f === 'beard' || f === 'beardBig' || f === 'wings') m.setColorAt(slot, col.set(hc))
      else if (f === 'horns' || f === 'hornsBig' || f === 'tusks' || f === 'leaves' || f === 'beak') m.setColorAt(slot, col.set('#ffffff'))
      else m.setColorAt(slot, col.set(skin))
      return [featList.indexOf(f), slot] as [number, number]
    })
  })
  robes.forEach((p, i) => skirt.setColorAt(i, col.set(p.look!.skirt!)))
  // самые близкие к камере жители — подробные модели с лицом, причёской и суставами
  const DETAIL = o.mobile ? 14 : 48
  const CLOSE = o.mobile ? 4 : 12
  const DETAIL_R = o.mobile ? 34 : 65 // до этого расстояния (м) житель — подробная модель, дальше — округлые фигурки
  const detailed = createCitizens(scene, DETAIL)
  const close = new Set<Person>()
  let near: Person[] = []
  let nearCheck = 0
  const lastFocus = new THREE.Vector3(Infinity, 0, Infinity)
  longHaired.forEach((p, i) => longM.setColorAt(i, col.set(p.look!.hair)))
  guards.forEach((_, i) => gear.setColorAt(i, col.set('#ffffff')))
  const skirtIdx = new Map(robes.map((p, i) => [p, i]))
  const longIdx = new Map(longHaired.map((p, i) => [p, i]))
  const gearIdx = new Map(guards.map((p, i) => [p, i]))

  // мягкая тень под каждым: вытянута от солнца и ходит вместе с хозяином
  const shadeG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5)
  const soft8 = new Uint8Array(32 * 32 * 4)
  for (let i = 0; i < 1024; i++) {
    // темнее всего у ступней, к голове тает
    const u = Math.abs(((i % 32) + .5) / 16 - 1), v = 1 - (Math.floor(i / 32) + .5) / 32, S = THREE.MathUtils.smoothstep
    soft8[i * 4 + 3] = 255 * (1 - S(u, .25, 1)) * S(v, 0, .22) * (1 - S(v, .3, 1))
  }
  const shadeT = new THREE.DataTexture(soft8, 32, 32)
  shadeT.magFilter = shadeT.minFilter = THREE.LinearFilter
  shadeT.needsUpdate = true
  const shadeMat = new THREE.MeshBasicMaterial({ color: '#0d0c14', map: shadeT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 })
  const shades = new THREE.InstancedMesh(shadeG, shadeMat, people.length + 90)
  shades.count = 0
  shades.frustumCulled = false
  shades.name = 'Тени прохожих'
  scene.add(shades)
  meshes.push(shades)
  disposable.push(shadeG, shadeMat, shadeT)
  const sunWay = { x: .7, z: -.7, long: .8 }
  const S0 = new THREE.Vector3(), SX = new THREE.Vector3(), SY = new THREE.Vector3(), SZ = new THREE.Vector3(), SM = new THREE.Matrix4()
  const shade = (x: number, y: number, z: number, w: number, h: number): void => {
    if (shades.count >= people.length + 90) return
    const long = Math.min(1.9, h * sunWay.long), fx = x + sunWay.x * long, fz = z + sunWay.z * long
    // тень ложится по склону; упёрлась в стену или обрыв, остаётся пятном под ногами
    let end = gridAt(fx, fz) === 0 ? groundY(fx, fz) : y, reach = long
    if (gridAt(fx, fz) !== 0 || Math.abs(end - y) > long * .7) { end = y; reach = .15 }
    const r = w * .5
    SZ.set(sunWay.x * (reach + r * 2), end - y, sunWay.z * (reach + r * 2))
    SX.set(sunWay.z * w, 0, -sunWay.x * w)
    SY.crossVectors(SZ, SX).normalize()
    S0.set(x - sunWay.x * r, y + .07, z - sunWay.z * r)
    shades.setMatrixAt(shades.count++, SM.makeBasis(SX, SY, SZ).setPosition(S0))
  }

  // метки рас: цветной круг под ногами в режиме «Расы»
  const discG = new THREE.CircleGeometry(0.62, 14)
  discG.rotateX(-Math.PI / 2)
  const discMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, fog: false })
  const discs = new THREE.InstancedMesh(discG, discMat, Math.max(1, people.length))
  discs.count = people.length
  discs.frustumCulled = false
  discs.visible = false
  discs.renderOrder = 5
  people.forEach((p, i) => discs.setColorAt(i, col.set(p.race.mark)))
  scene.add(discs)
  meshes.push(discs)
  disposable.push(discG, discMat)

  // ---- повозки ----
  interface Cart { path: Float32Array; seg: number; x: number; z: number; a: number; along: number; /** ось телеги едет за лошадью */ bx: number; bz: number; rest: number; side: number; load: number; hide: string; go: number }
  const carts: Cart[] = [], HITCH = 2.7, HIDES = ['#93674a', '#7a5540', '#b99a76', '#b5afa8', '#5d4b42', '#a2765a']
  if (streets && N > 60 && doors.length) {
    const from = gates.length ? gates : doors.slice(0, 6)
    const to = pois.length ? pois : doors
    const count = Math.min(o.mobile ? 2 : 7, Math.floor(N / 60) + 1)
    for (let i = 0; i < count; i++) {
      const path = trip(pick(from), pick(to))
      if (!path || path.length < 12) continue
      const seg = Math.floor(R() * (path.length / 2 - 1)) * 2
      const a = Math.atan2(path[seg + 2] - path[seg], path[seg + 3] - path[seg + 1])
      carts.push({ path, seg, x: path[seg], z: path[seg + 1], a, along: R() * 9, bx: path[seg] - Math.sin(a) * HITCH, bz: path[seg + 1] - Math.cos(a) * HITCH, rest: 0, side: 0, load: i % 3, hide: pick(HIDES), go: 0 })
    }
  }
  // лошадь и телега раздельно: на повороте телега идёт следом, а не вертится на месте вместе с лошадью
  const frames = [0, 1, 2].map((q) => inst(cartFrame(q), carts.filter((c) => c.load === q).length))
  const wheels = inst(cartWheel(), carts.length * 2)
  const horses = inst(horseBody(), carts.length), thighF = inst(horseThigh(false), carts.length * 2), thighH = inst(horseThigh(true), carts.length * 2), shins = inst(horseShin(), carts.length * 4)
  horses.name = 'Лошади'
  const cartMeshes = [...frames, wheels, horses, thighF, thighH, shins]

  // ---- животные ----
  interface Beast { x: number; z: number; a: number; v: number; rest: number; type: number; home: P2 }
  const beasts: Beast[] = []
  const small = Math.min(o.mobile ? 24 : 70, Math.round(N * 0.35) + 6)
  for (let i = 0; i < small && doors.length; i++) {
    const d = pick(doors)
    beasts.push({ x: d[0] + (R() - 0.5) * 5, z: d[1] + (R() - 0.5) * 5, a: R() * 6.28, v: 0, rest: R() * 3, type: R() < 0.8 ? 0 : 1, home: d })
  }
  // овцы и коровы пасутся за околицей
  for (let i = 0, g = 0; g < (o.mobile ? 2 : 5) && i < 400; i++) {
    const a = R() * 6.283, d = o.radius * (1.1 + R() * 0.9)
    const x = o.center[0] + Math.cos(a) * d, z = o.center[1] + Math.sin(a) * d
    if (x < 0 || z < 0 || x > o.size[0] || z > o.size[1] || gridAt(x, z) !== 0 || heightAt(x, z) < 0.5) continue
    const type = R() < 0.7 ? 2 : 3
    for (let k = 0; k < 7; k++) beasts.push({ x: x + (R() - 0.5) * 14, z: z + (R() - 0.5) * 14, a: R() * 6.28, v: 0, rest: R() * 8, type, home: [x, z] })
    g++
  }
  // Кошка у лотков и голуби на свободных участках площади.
  for (let i=0; i<(o.mobile ? 12 : 32); i++) {
    const [cx,cz] = hubs[Math.floor(i/8)%hubs.length]
    const a = i*2.4, r = 5+i%6, x = cx+Math.sin(a)*r, z = cz+Math.cos(a)*r
    if (free(x,z)) beasts.push({ x,z,a,v:0,rest:i%4,type:i%5 ? 5 : 4,home:[x,z] })
  }
  const GEO: THREE.BufferGeometry[] = [part(hen), part(b => quadruped(b, false)), part(sheep), part(cow), part(cat), part(pigeon)].map(soft)
  const paws = inst(part(b => b.cyl(0, -.31, 0, .027, .32, 6, '#eeeeee', .041)), beasts.filter(b => b.type === 1).length * 4)
  const TINT = [['#e8e0d0', '#c9843a', '#3a3a3a', '#a85a30'], ['#6e4a2c', '#3a3028', '#b8a888'], ['#e6e0d2', '#d8d2c4', '#c9c2b2'], ['#7a5a3c', '#d8cdbc', '#3a3028']]
  TINT.push(['#ffffff','#beb7b0'], ['#ffffff','#dfdfef'])
  const bm = GEO.map((g, t) => inst(g, beasts.filter((b) => b.type === t).length))
  bm[4].name = 'Кошки'
  bm[5].name = 'Голуби'
  const byType = GEO.map((_, t) => beasts.filter((b) => b.type === t))
  const tints = byType.map((list,t) => list.map(() => new THREE.Color(pick(TINT[t]))))


  const carriers = [...guards, ...people.filter(p => p.lamplighter)]
  const lit = new Set<Person>()
  const handles = inst(part(b => {
    b.cyl(0,-.96,0,.026,.91,6,'#593824',.042)
    b.cyl(0,-.14,0,.055,.14,7,'#342c27',.085)
  }),carriers.length)
  handles.name = 'Факелы'
  const fire = inst(part(b => b.cyl(0,0,0,.078,.26,6,'#ffb43a',0)),carriers.length)
  fire.material = new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false })
  disposable.push(fire.material)
  // факелы караула ночью
  const torchGeo = new THREE.BufferGeometry()
  const torchPos = new Float32Array(carriers.length * 3)
  torchGeo.setAttribute('position', new THREE.BufferAttribute(torchPos, 3))
  const torchMat = new THREE.PointsMaterial({ map: o.dot, color: '#ffa04a', size: 3.4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  const torchPts = new THREE.Points(torchGeo, torchMat)
  torchPts.frustumCulled = false
  scene.add(torchPts)
  disposable.push(torchGeo, torchMat)

  // помосты и утварь у мест работы
  const solid = (g: THREE.BufferGeometry, name: string): void => {
    const m = new THREE.Mesh(g, pMat)
    m.name = name; m.castShadow = m.receiveShadow = true
    scene.add(m)
    fixtures.push(m)
    disposable.push(g)
  }
  const fixtures: THREE.Mesh[] = []
  for (const s of stages) { const c = s.news?.colors ?? ['#7a2a26', '#e0c070']; solid(podium(c[0], c[1]).rotateY(s.a).translate(s.x, s.y, s.z), 'Помост глашатая') }
  for (const act of new Set(spots.map((q) => q.act))) {
    const g = placeProps(act), list = spots.filter((q) => q.act === act)
    if (!g) continue
    const m = inst(g, list.length, true), k = new THREE.Matrix4()
    m.receiveShadow = true
    m.name = 'Утварь: ' + TASKS[act].name
    list.forEach((q, i) => m.setMatrixAt(i, k.makeRotationY(q.a).setPosition(q.x, heightAt(q.x, q.z), q.z)))
    m.computeBoundingSphere()
    m.frustumCulled = true
  }

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Pos = new THREE.Vector3(), Sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), RX = new THREE.Vector3(1, 0, 0), L = new THREE.Vector3()
  const axle = new THREE.Matrix4()
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
  const ID = new THREE.Quaternion()
  const groundY = (x: number, z: number): number => heightAt(x, z)

  const hideProxy = (i: number, p: Person): void => {
    torso.setMatrixAt(i, ZERO); head.setMatrixAt(i, ZERO); hair.setMatrixAt(i, ZERO)
    const si = skirtIdx.get(p), li = longIdx.get(p), gi = gearIdx.get(p), l2 = leg2.get(p)
    if (si !== undefined) skirt.setMatrixAt(si, ZERO)
    if (li !== undefined) longM.setMatrixAt(li, ZERO)
    if (l2 !== undefined) { legs.setMatrixAt(l2, ZERO); legs.setMatrixAt(l2 + 1, ZERO) }
    if (gi !== undefined) gear.setMatrixAt(gi, ZERO)
    for (const [m, s] of p.slots) featMeshes.get(featList[m])!.setMatrixAt(s, ZERO)
  }
  const index = new Map(people.map((p, i) => [p, i]))
  let nightNow = 0

  /** Прохожие расходятся: каждый сдвигается вбок от соседа, стоящий за делом не двигается, повозку обходят все */
  const crowdCells = new Map<number, Person[]>()
  const spread = (dt: number, focus: THREE.Vector3, boost: number): void => {
    if (boost > 3) return
    crowdCells.clear()
    const R2 = (o.mobile ? 40 : 75) ** 2, near: Person[] = []
    for (const p of people) {
      if (!p.shown || p.high !== undefined || (p.dx - focus.x) ** 2 + (p.dz - focus.z) ** 2 > R2) { p.pushX *= 0.9; p.pushZ *= 0.9; continue }
      const k = Math.floor(p.dx) * 8191 + Math.floor(p.dz), c = crowdCells.get(k)
      c ? c.push(p) : crowdCells.set(k, [p])
      near.push(p)
    }
    for (const p of near) {
      const fixed = !p.moving && (!!p.job || !!p.hear || !!p.stop || !!p.crier || p.kind === K.Vendor), mine = 0.34 * p.race.w * p.scale
      let fx = 0, fz = 0
      const i = Math.floor(p.dx), j = Math.floor(p.dz)
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of crowdCells.get((i + a) * 8191 + j + b) ?? []) {
        if (q === p || (p.lead && (q === p.lead || q.lead === p.lead))) continue
        let dx = p.dx - q.dx, dz = p.dz - q.dz, l = Math.hypot(dx, dz)
        const need = mine + 0.34 * q.race.w * q.scale + 0.06
        if (l >= need) continue
        if (l < 0.02) { dx = Math.cos(p.ph + p.speed * 9); dz = Math.sin(p.ph + p.speed * 9); l = 1 }
        const k = (need - l) / l
        fx += dx * k; fz += dz * k
        // встречные обходят справа, а не упираются лбами
        if (p.moving) { const s = 0.5 * (need - l); fx += Math.cos(p.a) * s; fz -= Math.sin(p.a) * s }
      }
      for (const c of carts) {
        const ax = c.x - c.bx, az = c.z - c.bz, l = Math.hypot(ax, az) || 1, ux = ax / l, uz = az / l, ox = uz * c.side, oz = -ux * c.side, rx = p.dx - c.bx - ox, rz = p.dz - c.bz - oz, u = rx * ux + rz * uz, v = rx * uz - rz * ux
        if (u < -1.7 || u > 4.9 || Math.abs(v) > 1.35) continue
        const s = (v < 0 ? -1 : 1) * (1.35 - Math.abs(v))
        fx += uz * s * 1.6; fz -= ux * s * 1.6
      }
      if (fixed) { fx *= 0.12; fz *= 0.12 }
      const pull = fx || fz ? 0 : 0.7
      let nx = p.pushX + fx * Math.min(1, dt * 7) - p.pushX * Math.min(1, dt * pull), nz = p.pushZ + fz * Math.min(1, dt * 7) - p.pushZ * Math.min(1, dt * pull)
      const sx = nx - p.pushX, sz = nz - p.pushZ, sl = Math.hypot(sx, sz), max = 1.3 * dt
      if (sl > max) { nx = p.pushX + (sx / sl) * max; nz = p.pushZ + (sz / sl) * max }
      const far = Math.hypot(nx, nz)
      if (far > 1.8) { nx *= 1.8 / far; nz *= 1.8 / far }
      if (gridAt(p.x + p.laneX + nx, p.z + p.laneZ + nz) === 0 || Math.hypot(nx, nz) < Math.hypot(p.pushX, p.pushZ)) { p.pushX = nx; p.pushZ = nz }
    }
  }

  const tick = (dt: number, t: number, night: number, focus: THREE.Vector3, boost: number): void => {
    focusNow.copy(focus)
    nightNow = night
    // сверху фигуры лишь чуть крупнее настоящих, чтобы не вырастали выше домов; заметными издали их делают круги режима «Расы»
    const body = 1 + (boost - 1) * 0.1
    // жители стягиваются туда, куда смотрят: дальних незаметно переселяем ближе, и улицы вокруг камеры не пустеют
    nearR = Math.min(o.radius * 1.4, 70 + 16 * boost * boost + (boost > 1 ? 60 : 0))
    for (let c = 0; c < 14 && people.length; c++) {
      const i = Math.floor(R() * people.length), p = people[i]
      if ((!p.path && !p.wander) || p.trail || p.job || p.hear || i % 6 === 0) continue
      if (Math.hypot(p.x - focus.x, p.z - focus.z) < nearR * 1.8) continue
      if (p.wander) {
        const d = nearDoor()
        p.x = d[0]; p.z = d[1]; p.inside = true; p.rest = 0.5 + R() * 4
        continue
      }
      nextTrip(p, true)
      if (p.path) {
        const seg = Math.floor(R() * Math.max(0, p.path.length / 2 - 1)) * 2
        // вблизи люди выходят из дверей, а не возникают посреди улицы
        if (boost > 2 || Math.hypot(p.path[seg] - focus.x, p.path[seg + 1] - focus.z) > 60) {
          p.seg = seg; p.x = p.path[seg]; p.z = p.path[seg + 1]; p.inside = true; p.rest = 0.1
        } else { p.inside = true; p.rest = 0.5 + R() * 4 }
      }
    }
    spread(dt, focus, boost)
    const out = night > 0.55
    fire.count = handles.count = shades.count = 0
    shadeMat.opacity = .66 - .3 * night
    lit.clear()
    for (let i = 0; i < people.length; i++) {
      const p = people[i]
      let moving = false
      // ночью по домам: остаётся примерно четверть прохожих, торговцы закрываются; вампиры, наоборот, выходят только ночью
      const hiddenByNight = p.lamplighter ? night < .08 || night > .92 : p.race.id === 'vampires' ? !out : out && (p.stop || p.talking || p.job || p.crier || p.hear || p.kind === K.Vendor || p.kind === K.Child || (p.kind !== K.Guard && i % 4 !== 0))
      const stage = p.crier ? stages.find((s) => s.man === p) : undefined
      if (stage) moving = preach(stage, dt, !out)
      else if (p.hear?.there) { /* слушает */ }
      else if ((p.hear || p.job) && !p.path) {
        // последние шаги к своему месту, потом повернуться лицом к делу
        const to = p.hear ?? p.job!.spot
        if (!to) { p.job!.left -= dt; if (p.job!.left <= 0) nextJob(p) } else {
          const dx = to.x - p.x, dz = to.z - p.z, l = Math.hypot(dx, dz), st = p.speed * dt
          if (l > st && l > 0.02) { p.x += (dx / l) * st; p.z += (dz / l) * st; const da = Math.atan2(Math.sin(Math.atan2(dx, dz) - p.a), Math.cos(Math.atan2(dx, dz) - p.a)); p.a += turnBy(da, dt); moving = true; p.act = p.job?.load } else {
            const da = Math.atan2(Math.sin(to.a - p.a), Math.cos(to.a - p.a))
            p.a += Math.max(-dt * 3, Math.min(dt * 3, da))
            if (Math.abs(da) > 0.05) p.act = undefined
            else if (p.hear) { p.hear.there = true; p.act = 'listen' } else { p.act = p.job!.spot!.act; p.job!.left -= dt; if (p.job!.left <= 0) nextJob(p) }
          }
        }
      }
      else if (p.beat) {
        if (p.rest > 0) p.rest -= dt
        else if (p.beat.length > 1) {
          const to = p.beat[p.leg! + (p.dir === 1 ? 1 : 0)], dx = to[0] - p.x, dz = to[2] - p.z, l = Math.hypot(dx, dz), st = p.speed * dt
          if (l <= st) {
            p.x = to[0]; p.z = to[2]; p.high = to[1]
            const n = p.leg! + p.dir!
            if (n < 0 || n >= p.beat.length - 1) {
              // у башни постоял, посмотрел в поле и пошёл назад
              p.dir = p.dir === 1 ? -1 : 1
              p.rest = 3 + R() * 9
              p.a = Math.atan2(p.x - o.center[0], p.z - o.center[1])
            } else p.leg = n
          } else {
            p.x += (dx / l) * st; p.z += (dz / l) * st
            p.high! += ((to[1] - p.high!) * st) / l
            p.a = Math.atan2(dx, dz)
            moving = true
          }
        }
      } else if (p.lead) {
        // боец держит место в строю: идёт точно по следу старшего
        const tr = p.lead.trail!, k = Math.max(0, tr.length - 2 - Math.round(p.back! / 0.35) * 2)
        if (tr.length > 3) {
          const j = Math.min(k + 4, tr.length - 2), hx = tr[j] - tr[k], hz = tr[j + 1] - tr[k + 1], l = Math.hypot(hx, hz)
          if (l > 0.05) {
            let da = Math.atan2(hx, hz) - p.a
            while (da > Math.PI) da -= 6.283
            while (da < -Math.PI) da += 6.283
            p.a += turnBy(da, dt)
          }
          const gx = tr[k] + Math.cos(p.a) * p.side - p.x, gz = tr[k + 1] - Math.sin(p.a) * p.side - p.z, g = Math.hypot(gx, gz)
          const st = g > 9 ? g : Math.min(g, p.speed * 1.5 * dt)
          if (g > 0.02) { p.x += (gx / g) * st; p.z += (gz / g) * st }
          moving = p.lead.moving && g > 0.02
        }
      } else if (p.stop) moving = visit(p, p.stop, dt)
      else if (p.rest > 0) p.rest -= dt
      else if (p.wander) {
        p.inside = false
        p.aim ??= p.a
        const off = Math.atan2(Math.sin(p.aim - p.a), Math.cos(p.aim - p.a))
        p.a += Math.max(-dt * 3.4, Math.min(dt * 3.4, off))
        const st = p.speed * dt, ax = Math.sin(p.a), az = Math.cos(p.a)
        if (Math.abs(off) > 0.7) { /* сперва повернуться, потом идти */ } else
        if (gridAt(p.x + ax * 1.6, p.z + az * 1.6) !== 0 || groundY(p.x + ax * 1.6, p.z + az * 1.6) < 0.2) {
          // застрял внутри фонтана/площади/здания (клетка занята): вытолкнуть на ближайшую свободную
          if (gridAt(p.x, p.z) !== 0 && gridAt(p.x, p.z) !== -3) unstick(p)
          for (let k = 0; k < 8; k++) { p.aim = p.a + (R() < 0.5 ? -1 : 1) * (0.8 + R() * 2.3); if (gridAt(p.x + Math.sin(p.aim) * 3, p.z + Math.cos(p.aim) * 3) === 0) break }
          if (R() < 0.3) p.rest = 1 + R() * 4
        } else {
          p.x += ax * st; p.z += az * st
          moving = true
          if (R() < dt * 0.25) p.aim += (R() - 0.5) * 1.2
          if (R() < dt * 0.04) p.rest = 2 + R() * 7
        }
      } else if (p.path) {
        // на развороте сбавляет шаг, а не едет боком
        const tx = p.path[p.seg + 2], tz = p.path[p.seg + 3], turn = tx === undefined || Math.hypot(tx - p.x, tz - p.z) < 0.3 ? 1 : Math.max(0.12, Math.cos(Math.atan2(tx - p.x, tz - p.z) - p.a))
        let left = p.speed * dt * turn
        while (left > 0 && p.path) {
          const nx = p.path[p.seg + 2], nz = p.path[p.seg + 3]
          if (nx === undefined) {
            if (p.hear || p.job) { p.path = null; p.x += p.laneX; p.z += p.laneZ; p.laneX = p.laneZ = 0; break }
            // пришёл: зашёл в дом или постоял на площади
            p.inside = p.kind !== K.Guard && R() < 0.6
            p.rest = p.inside ? 3 + R() * 18 : 2 + R() * 8
            const keep = p.path
            nextTrip(p, p.inside)
            if (!p.path) p.path = keep
            break
          }
          const dx = nx - p.x, dz = nz - p.z, l = Math.hypot(dx, dz)
          if (l <= left || l < 1e-3) {
            p.x = nx; p.z = nz; p.seg += 2; left -= l
          } else {
            p.x += (dx / l) * left; p.z += (dz / l) * left; left = 0
            let da = Math.atan2(dx, dz) - p.a
            while (da > Math.PI) da -= 6.283
            while (da < -Math.PI) da += 6.283
            p.a += turnBy(da, dt)
            moving = true
          }
        }
        if (p.job && moving) p.act = p.job.load
        if (moving) p.inside = false
      }
      const gone = hiddenByNight || (p.inside && p.rest > 0)
      p.shown = !gone
      const si = skirtIdx.get(p), li = longIdx.get(p), gi = gearIdx.get(p), l2 = leg2.get(p)
      if (gone) {
        hideProxy(i, p)
        if (discs.visible) discs.setMatrixAt(i, ZERO)
        continue
      }
      // Поперечный сдвиг меняется постепенно, без скачка через улицу на повороте.
      if (p.path && moving) {
        // держится правой стороны, но не дальше стены
        let side = p.side
        for (let q = 0; q < 3 && side; q++) { if (gridAt(p.x + Math.cos(p.a) * side, p.z - Math.sin(p.a) * side) === 0) break; side = q < 2 ? side * 0.5 : 0 }
        const ox = Math.cos(p.a) * side - p.laneX, oz = -Math.sin(p.a) * side - p.laneZ
        const k = Math.min(1, dt * .7 / (Math.hypot(ox, oz) || 1))
        p.laneX += ox * k
        p.laneZ += oz * k
      }
      const x = p.x + p.laneX + p.pushX, z = p.z + p.laneZ + p.pushZ
      if (moving) {
        // Ограничение отсекает перенос на другую улицу за границей видимости.
        const metres = Math.min(Math.hypot(x - p.dx, z - p.dz), dt * (p.speed + .7))
        p.ph = (p.ph + 2 * Math.PI * metres / (strideFor(p.look!) * p.race.h * p.scale)) % (2 * Math.PI)
      }
      p.y = p.high ?? groundY(x, z)
      if (p.trail) {
        const n = p.trail.length
        if (!n || Math.hypot(x - p.trail[n - 2], z - p.trail[n - 1]) > 0.35) p.trail.push(x, z)
        if (p.trail.length > 160) p.trail.splice(0, 40)
      }
      const y = p.y + (moving ? Math.abs(Math.sin(p.ph)) * 0.04 : 0)
      p.dx = x
      p.dz = z
      if (boost < 4 && (x - focus.x) ** 2 + (z - focus.z) ** 2 < (o.mobile ? 70 : 170) ** 2) shade(x, p.y, z, .72 * p.race.w * p.scale, 1.7 * p.race.h * p.scale)
      p.moving = moving
      Q.setFromAxisAngle(UP, p.a)
      const sh = p.scale * p.race.h * body, sw = p.scale * p.race.w * body
      Sc.set(sw, sh, sw)
      Pos.set(x, y, z)
      M.compose(Pos, Q, Sc)
      torso.setMatrixAt(i, M); head.setMatrixAt(i, M); hair.setMatrixAt(i, M)
      if (si !== undefined) skirt.setMatrixAt(si, M)
      if (li !== undefined) longM.setMatrixAt(li, M)
      for (const [m, s] of p.slots) featMeshes.get(featList[m])!.setMatrixAt(s, M)
      if (gi !== undefined) gear.setMatrixAt(gi, M)
      if ((p.lamplighter || gi !== undefined) && night > .08 && boost < 4 &&
          (x-focus.x)**2+(z-focus.z)**2 < (o.mobile ? 75 : 125)**2) {
        const raise = p.lamplighter && !moving && p.stop?.back === 0 && p.stop.wait > .35
        p.lift = THREE.MathUtils.damp(p.lift ?? 0, raise ? 1 : 0, 7, dt)
        lit.add(p)
      }
      if (l2 !== undefined) {
        const swing = moving ? Math.cos(p.ph) * 0.34 : 0
        for (const sd of [-1, 1]) {
          Q2.setFromAxisAngle(RX, swing * sd)
          Q2.premultiply(Q)
          L.set(sd * 0.11 * sw, 0.82 * sh, 0).applyQuaternion(Q).add(Pos)
          M.compose(L, Q2, Sc)
          legs.setMatrixAt(l2 + (sd > 0 ? 1 : 0), M)
        }
      }
      if (discs.visible) {
        const dk = Math.max(boost, 1.2) * Math.max(0.8, p.race.w)
        Sc.set(dk, 1, dk)
        Pos.set(x, y + 0.12, z)
        M.compose(Pos, ID, Sc)
        discs.setMatrixAt(i, M)
      }
    }
    // подробные модели: только когда камера низко, для ближайших к ней видимых жителей
    nearCheck -= dt
    if (nearCheck <= 0 || lastFocus.distanceToSquared(focus) > 16 || (boost >= 2.2 && near.length)) {
      lastFocus.copy(focus)
      nearCheck = 0.14
      near = boost < 2.2
        ? people.filter((p) => p.shown && p.look && (p.dx - focus.x) ** 2 + (p.dz - focus.z) ** 2 < DETAIL_R * DETAIL_R).sort((a, b) => (a.dx - focus.x) ** 2 + (a.dz - focus.z) ** 2 - ((b.dx - focus.x) ** 2 + (b.dz - focus.z) ** 2)).slice(0, DETAIL)
        : []
      const previous = new Set(close)
      close.clear()
      for (const p of near) {
        if (close.size >= CLOSE) break
        const radius = (previous.has(p) ? 11 : 9) * Math.max(1, p.race.h)
        if ((p.dx - focus.x) ** 2 + (p.dz - focus.z) ** 2 < radius * radius) close.add(p)
      }
    }
    const live = near.filter((p) => p.shown)
    detailed.show(live.map((p) => ({ key: p, act: p.act === 'hoop' && !p.moving ? undefined : p.act, fine: close.has(p), talking: p.talking, torch: lit.has(p), lift: lit.has(p) ? p.lift : 0, look: p.look!, x: p.dx, y: p.y, z: p.dz, a: p.a, scale: p.scale, moving: p.moving, ph: p.ph })), t)
    for (const p of live) if (detailed.visible(p)) hideProxy(index.get(p)!, p)
    if (discs.visible) discs.instanceMatrix.needsUpdate = true
    longM.instanceMatrix.needsUpdate = true
    for (const m of featMeshes.values()) m.instanceMatrix.needsUpdate = true
    for (const m of [torso, head, hair, skirt, legs, gear]) m.instanceMatrix.needsUpdate = true
    // У подробной модели опора следует за кистью. При смене LOD остаётся
    // общая матрица жителя. Верхушка тянется к светильнику только во время остановки.
    for (const p of lit) {
      const scale = p.scale * body
      if (!detailed.hand(p,L)) {
        Q.setFromAxisAngle(UP,p.a)
        L.set(-.26*p.race.w,.99*p.race.h,.28*p.race.h).multiplyScalar(scale).applyQuaternion(Q)
        L.x += p.dx; L.y += p.y; L.z += p.dz
      }
      const lift = p.lift ?? 0
      Pos.set(0,.84*scale,0)
      if (p.lamplighter && lift > 0) {
        Pos.lerp(Sc.set(p.dx+Math.sin(p.a)*.99-L.x, p.y+2.73-L.y, p.dz+Math.cos(p.a)*.99-L.z),lift)
      }
      Sc.set(scale,Pos.length()/.84,scale)
      L.add(Pos)
      Q.setFromUnitVectors(UP,Pos.normalize())
      handles.setMatrixAt(handles.count++,axle.compose(L,Q,Sc))
      L.toArray(torchPos,fire.count*3)
      Sc.y = scale*(1 + Math.sin(t*16+fire.count)*.24)
      fire.setMatrixAt(fire.count++,axle.compose(L,ID,Sc))
    }
    torchGeo.setDrawRange(0,fire.count)
    fire.instanceMatrix.needsUpdate = handles.instanceMatrix.needsUpdate = true
    torchPts.visible = fire.count > 0
    torchMat.opacity = night * 0.85
    torchGeo.attributes.position.needsUpdate = true

    for (const m of cartMeshes) m.count = 0
    carts.forEach((c, me) => {
      const seen = boost <= 4 && (c.x-focus.x)**2 + (c.z-focus.z)**2 <= (o.mobile ? 115 : 210)**2
      if (c.rest > 0) {
        c.rest -= dt
        c.go = Math.max(0, c.go - dt * 1.6)
        // разгрузился: новый груз и новая дорога от этого же места
        if (c.rest <= 0) { const next = trip([c.x, c.z], pick(R() < 0.5 && gates.length ? gates : pois.length ? pois : doors)); if (next && next.length > 11) { c.path = next; c.seg = 0 } else c.rest = 4 }
      } else {
        const nx = c.path[c.seg + 2], nz = c.path[c.seg + 3]
        if (nx === undefined) c.rest = 6 + R() * 10
        else {
          const want = Math.atan2(nx - c.x, nz - c.z), off = Math.atan2(Math.sin(want - c.a), Math.cos(want - c.a)), ax = Math.sin(c.a), az = Math.cos(c.a)
          // впереди чужая повозка или человек: придерживает лошадь
          const blocked = carts.some((q, j) => j !== me && [[q.x, q.z], [q.bx, q.bz]].some(([x, z]) => { const d = (x - c.x) * ax + (z - c.z) * az; return d > 0.5 && d < 5.4 && Math.abs((x - c.x) * az - (z - c.z) * ax) < 1.5 }) && (Math.cos(q.a - c.a) > 0.2 || j < me))
          c.go += ((blocked ? 0 : 1) - c.go) * Math.min(1, dt * 2)
          const st = 1.45 * c.go * Math.max(0.25, Math.cos(off)) * dt
          c.a += Math.max(-dt * 0.9, Math.min(dt * 0.9, off * Math.min(1, dt * 3))) * (0.3 + 0.7 * c.go)
          const l = Math.hypot(nx - c.x, nz - c.z)
          if (l <= Math.max(st, 0.5)) c.seg += 2
          else { const k = Math.abs(off) > 1.2 ? 0.35 : 1; c.x += (Math.sin(c.a) * (1 - k * 0.6) + ((nx - c.x) / l) * k * 0.6) * st; c.z += (Math.cos(c.a) * (1 - k * 0.6) + ((nz - c.z) / l) * k * 0.6) * st }
          c.along += st
          // тяга: ось телеги держится на длине оглобель
          const hx = c.x - c.bx, hz = c.z - c.bz, h = Math.hypot(hx, hz) || 1
          c.bx = c.x - (hx / h) * HITCH; c.bz = c.z - (hz / h) * HITCH
        }
      }
      if (!seen) return
      const yaw = Math.atan2(c.x - c.bx, c.z - c.bz), yH = groundY(c.x, c.z), yC = groundY(c.bx, c.bz), step = c.along * 2.05
      // держатся правой стороны, если улица позволяет
      const rx = Math.cos(yaw), rz = -Math.sin(yaw), clear = gridAt(c.x + rx * 2.2, c.z + rz * 2.2) === 0 && gridAt(c.bx + rx * 2.2, c.bz + rz * 2.2) === 0
      c.side += ((clear ? 0.9 : 0) - c.side) * Math.min(1, dt * 0.8)
      const sx = rx * c.side, sz = rz * c.side
      Sc.setScalar(body)
      Q.setFromAxisAngle(UP, yaw).multiply(Q2.setFromAxisAngle(RX, -Math.atan2(yH - yC, HITCH)))
      M.compose(Pos.set(c.bx + sx, yC, c.bz + sz), Q, Sc)
      const f = frames[c.load]
      f.setMatrixAt(f.count++, M)
      for (const d of [-1, 1]) { L.set(d * 0.78, 0.62, 0).applyMatrix4(M); Q2.setFromAxisAngle(RX, c.along / 0.62).premultiply(Q); wheels.setMatrixAt(wheels.count++, axle.compose(L, Q2, Sc)) }
      const i = horses.count, bob = Math.sin(step * 2) * 0.018 * c.go
      Q.setFromAxisAngle(UP, c.a * 0.5 + (c.a + Math.atan2(Math.sin(yaw - c.a), Math.cos(yaw - c.a))) * 0.5)
      M.compose(Pos.set(c.x + sx, yH + bob, c.z + sz), Q, Sc)
      horses.setMatrixAt(i, M); horses.setColorAt(i, col.set(c.hide)); horses.count++
      shade(c.bx + sx, yC, c.bz + sz, 2.2, 1.5); shade(c.x + sx, yH, c.z + sz, 1.3, 1.7)
      // шаг в четыре такта: задняя левая, передняя левая, задняя правая, передняя правая
      for (let j = 0; j < 4; j++) {
        const side = j % 2 ? 1 : -1, hind = j > 1, ph = step + (hind ? 0 : Math.PI / 2) + (side > 0 ? Math.PI : 0), swing = Math.sin(ph) * 0.36 * c.go, lift = Math.max(0, Math.cos(ph)) * c.go, m = hind ? thighH : thighF
        L.set(side * 0.17, 1.03, hind ? -0.56 : 0.55).applyMatrix4(M)
        Q2.setFromAxisAngle(RX, -swing - (hind ? 0 : lift * 0.22)).premultiply(Q)
        m.setMatrixAt(m.count, axle.compose(L, Q2, Sc)); m.setColorAt(m.count++, col)
        L.set(0, -0.5, hind ? -0.08 : 0).applyMatrix4(axle)
        Q2.setFromAxisAngle(RX, -swing * 0.55 + lift * (hind ? 0.55 : 0.8)).premultiply(Q)
        shins.setMatrixAt(shins.count, axle.compose(L, Q2, Sc)); shins.setColorAt(shins.count++, col)
      }
    })
    for (const m of cartMeshes) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }

    byType.forEach((list, t) => {
      bm[t].count = 0
      list.forEach((b, original) => {
        if (b.rest > 0) b.rest -= dt
        else {
          const step = (t === 0 || t === 4 ? 0.5 : t === 1 ? 1.5 : 0.28) * dt
          const nx = b.x + Math.sin(b.a) * step, nz = b.z + Math.cos(b.a) * step
          const far = Math.hypot(nx - b.home[0], nz - b.home[1]) > (t === 2 || t === 3 ? 22 : 9)
          if (far || gridAt(nx + Math.sin(b.a) * 0.6, nz + Math.cos(b.a) * 0.6) !== 0) b.a += 1 + R() * 2.5
          else { b.x = nx; b.z = nz; b.v += step }
          if (R() < dt * 0.5) { b.rest = 1 + R() * (t > 1 ? 14 : 5); b.a += (R() - 0.5) * 2.5 }
        }
        const range = (t >= 4 ? 54 : t < 2 ? 110 : 290) * (o.mobile ? .53 : 1)
        if ((out && (t < 2 || t === 5)) || boost >= (t >= 4 ? 2 : 4) || (b.x-focus.x)**2+(b.z-focus.z)**2 > range**2) return
        const i = bm[t].count++
        bm[t].setColorAt(i,tints[t][original])
        Q.setFromAxisAngle(UP, b.a)
        Pos.set(b.x, groundY(b.x, b.z), b.z)
        Sc.setScalar(body)
        M.compose(Pos, Q, Sc)
        bm[t].setMatrixAt(i, M)
        if (t > 1) shade(b.x, Pos.y, b.z, t === 2 || t === 3 ? 1.1 : .4, t === 2 || t === 3 ? .8 : .25)
        if (t === 1) for (let j = 0; j < 4; j++) {
          const side = j % 2 ? 1 : -1, front = j < 2 ? 1 : -1
          paws.setColorAt(4*i+j,tints[t][original])
          L.set(side * .076, .31, front * .21).applyMatrix4(M)
          Q2.setFromAxisAngle(RX, b.rest > 0 ? 0 : side * front * .38 * Math.sin(b.v * 12)).premultiply(Q)
          paws.setMatrixAt(4 * i + j, axle.compose(L, Q2, Sc))
        }
      })
      bm[t].instanceMatrix.needsUpdate = true
      if (bm[t].instanceColor) bm[t].instanceColor!.needsUpdate = true
      if (t === 1) {
        paws.count = bm[t].count*4
        paws.instanceMatrix.needsUpdate = true
        if (paws.instanceColor) paws.instanceColor.needsUpdate = true
      }
    })
    shades.instanceMatrix.needsUpdate = true
  }

  // первая расстановка, чтобы не мелькало в нуле
  tick(0.001, 0, 0, focusNow, 1)

  const census = o.population.map((q) => ({ race: q.race, count: people.filter((p) => p.race === q.race).length })).filter((q) => q.count > 0).sort((a, b) => b.count - a.count)
  const ROLE: Record<number, string> = { [K.Man]: 'горожанин', [K.Woman]: 'горожанка', [K.Child]: 'ребёнок', [K.Guard]: 'стражник', [K.Vendor]: 'торговец' }
  const SROLE: Record<number, Role> = { [K.Man]: 'man', [K.Woman]: 'woman', [K.Child]: 'child', [K.Guard]: 'guard', [K.Vendor]: 'vendor' }
  // реплики: у каждого жителя своя (по номеру), меняются со временем суток; свой генератор — не трогает случайность города
  const cool = new Map<Person, number>()
  let nextAny = -99 // общая пауза между репликами: на людной площади пузыри не сыплются подряд
  const said = new Map<Person, { text: string; dusk: boolean }>()
  const sayOf = (p: Person, fresh: boolean): string => {
    const dusk = nightNow > 0.35
    const had = said.get(p)
    if (had && had.dusk === dusk && !fresh) return had.text
    let s = ((index.get(p) ?? 0) * 2654435761 + (fresh ? Math.floor(Math.random() * 1e6) : 0)) >>> 0
    const rnd = (): number => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
    const own = p.act && rnd() < 0.7 ? TASKS[p.act].say : null
    const text = own ? own[Math.floor(rnd() * own.length)] : phrase({ style: o.style, culture: o.culture ?? '', state: o.state ?? '', gov: o.gov ?? '', role: SROLE[p.kind] ?? 'man', night: nightNow, rnd })
    said.set(p, { text, dusk })
    return text
  }

  return {
    tick,
    setSun: (dir) => { const h = Math.hypot(dir.x, dir.z) || 1; sunWay.x = -dir.x / h; sunWay.z = -dir.z / h; sunWay.long = Math.min(1.2, h / Math.max(.1, dir.y)) },
    census,
    stages: boards,
    setNews: (list) => stages.forEach((s, i) => { const next = list[i] ?? list[0] ?? null; if (next === s.news) return; s.news = next; s.line = 0; s.clock = 0 }),
    crying: (at) => {
      let best: Stage | null = null, bd = 70
      for (const s of stages) { const d = Math.hypot(s.x - at.x, s.y - at.y, s.z - at.z); if (s.phase === 'cry' && s.man.shown && s.news && d < bd) { bd = d; best = s } }
      return best && best.news!.lines[best.line] ? { id: best.line, who: best.news!.who, text: best.news!.lines[best.line], x: best.man.dx, y: best.man.y + best.man.scale * best.man.race.h * 1.78 + 0.25, z: best.man.dz } : null
    },
    setMarks: (on) => { discs.visible = on },
    pick: (ro, rd, maxT) => {
      let best: Person | null = null, bt = maxT
      for (let i = 0; i < people.length; i++) {
        const p = people[i]
        if (!p.shown) continue
        torso.getMatrixAt(i, M)
        Sc.setFromMatrixScale(M)
        // подробная модель рядом с камерой: её фигурка спрятана, рост берём у самого жителя
        const h = (Sc.y || p.scale * p.race.h) * 1.7, cx = p.dx, cy = p.y + h / 2, cz = p.dz
        const dx = cx - ro.x, dy = cy - ro.y, dz = cz - ro.z
        const t = dx * rd.x + dy * rd.y + dz * rd.z
        if (t < 0 || t > bt) continue
        const px = ro.x + rd.x * t - cx, py = ro.y + rd.y * t - cy, pz = ro.z + rd.z * t - cz
        const tol = Math.max(0.55, h * 0.55)
        if (px * px + py * py + pz * pz < tol * tol) { bt = t; best = p }
      }
      return best ? { race: best.race, role: best.crier ? stages.find((s) => s.man === best)?.news?.who.toLowerCase() ?? 'глашатай' : best.act ? TASKS[best.act].name : best.look?.calling ?? ROLE[best.kind], say: sayOf(best, true) } : null
    },
    speak: (ro, rd, range, t) => {
      if (t < nextAny) return null
      let best: Person | null = null, bd = range, near = 0
      for (let i = 0; i < people.length; i++) {
        const p = people[i]
        if (!p.shown || p.crier) continue
        const dx = p.dx - ro.x, dz = p.dz - ro.z, d = Math.hypot(dx, dz)
        if (d < range * 2) near++
        if (d > bd || d < 0.01) continue
        if ((dx * rd.x + dz * rd.z) / (d * Math.hypot(rd.x, rd.z) || 1) < 0.55) continue
        if ((cool.get(p) ?? -99) > t) continue
        bd = d; best = p
      }
      if (!best) return null
      cool.set(best, t + 30)
      nextAny = t + Math.min(16, 6 + near * 0.6) // чем люднее вокруг, тем реже
      const h = best.scale * best.race.h * 1.7
      return { id: index.get(best) ?? 0, text: sayOf(best, true), x: best.dx, y: best.y + h + 0.12, z: best.dz }
    },
    dispose: () => {
      detailed.dispose()
      scene.remove(...meshes, ...fixtures, torchPts)
      meshes.forEach((m) => m.dispose())
      disposable.forEach((d) => d.dispose())
    }
  }
}

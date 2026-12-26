import * as THREE from 'three'
import type { Bucket, PlanScene } from '../city3d'
import type { P2, V3 } from './customCtx'
import { monumentKind, type MonKind, type MonStyle } from '../city3dMonuments'
import type { WonderKind } from './wonders'
import { WALL, ROOF } from './atlas'
import analogues from '../../../../docs/города/аналоги-13.json'
import countries from '../../../../docs/города/стили-стран.json'
import { resolveArchProfile } from './styles'

export type LandmarkKind = 'cathedral' | 'hall' | 'castle' | 'market' | 'belltower'
export type CityMonumentKind = MonKind | LandmarkKind | WonderKind

interface Landmark {
  kind: CityMonumentKind
  x: number
  z: number
  rot: number
  L: number
  W: number
}

interface LandmarkRenderer {
  style: string
  palette: MonStyle
  scene: THREE.Scene
  solidMat: THREE.Material
  roofMat: THREE.Material
  mobile: boolean
  heightAt: (x: number, z: number) => number
  newBucket: () => Bucket
  disposable: { dispose: () => void }[]
}

interface Profile { мощение?: string; городская_стена?: string; доминанты?: string[] }
const profiles = new Map(Object.values(countries).map(entry => [entry.страна.toLowerCase(), entry]))
const fallback: Record<string, string> = { empire: 'Империя', veka: 'Горы Века', dzan: 'Дзань Цинь', jaka: 'Джака', garef: 'Княжества Гарефорда' }
export function cityProfile(style: string, state = ''): Profile {
  const analogue = (analogues as Record<string, string>)[state.trim()]
  return profiles.get(state.trim().toLowerCase()) ?? profiles.get(analogue?.toLowerCase()) ?? profiles.get(fallback[style]?.toLowerCase()) ?? {}
}

interface Site {
  kind: 'cathedral' | 'townhall' | 'castle' | 'landmark'
  b: number
  name?: string
  x: number
  y: number
  fx: number
  fy: number
  L: number
  W: number
}

// Роль участка в плане может отличаться от вида постройки на нём.
// Например, верхний двор Эрбаха занят маяком, а вход в погреб скрыт под замком.
const localModels: Record<string, CityMonumentKind> = {
  'Свеча Оттавио': 'lighthouse', 'Стрелочная галерея': 'lighthouse',
  'Первая шахта «Йота»': 'adit', 'Столп Симиона': 'pillar',
  'Колодец присяги': 'brinewell', 'Колодец Муниры': 'brinewell',
  'Смоляная яма Седьмого легиона': 'tarworks', 'Помост весов': 'market',
  'Ратуша Весланд': 'longhouse', 'Дом вёсел': 'longhouse', 'Очаг Ингвара': 'longhouse',
  'Длинный дом певцов': 'longhouse', 'Корабельные сараи Весланда': 'shipyard',
  'Корабельные сараи Хальвхауга': 'shipyard', 'Монетный двор марки': 'bank',
}

// Ось +v у всех моделей направлена от центра к двери. На новых планах
// ширина фасада задана явно и может быть меньше глубины.
export function planLandmarks(scene: PlanScene & { sites?: Site[] }, k: number, marks: Map<number, string>, count: number) {
  const result: (Landmark & { i: number })[] = []
  for (const site of scene.sites ?? []) {
    if (site.b < 0 || site.b >= count || !(site.L > 0 && site.W > 0)) continue
    const name = site.name || marks.get(site.b) || ''
    const kind = site.kind === 'townhall' ? 'hall' : site.kind === 'landmark' ? namedLandmark(name, true) : site.kind
    if (!kind && !name) continue
    marks.set(site.b, name)
    const role = (site.name && Object.hasOwn(localModels, site.name) ? localModels[site.name] : undefined) ?? kind ?? monumentKind(name, count) ?? 'hall'
    result.push({ i: site.b, kind: role, x: site.x / k, z: site.y / k, L: site.L / k, W: site.W / k, rot: Math.atan2(-site.fx, site.fy) })
  }
  return result
}

export function namedLandmark(name: string, urban: boolean): LandmarkKind | null {
  if (/собор|великий храм|главный храм|^храм /i.test(name) && urban) return 'cathedral'
  if (/ратуш|магистрат/i.test(name)) return 'hall'
  if (/замок|цитадел/i.test(name)) return 'castle'
  if (/крытый рынок|рынок под крышей|торговый зал|рынок .* и шёлка/i.test(name)) return 'market'
  if (/колокольн|звонниц|дозорная башня|башня .*/i.test(name)) return 'belltower'
  return null
}

export const LANDMARK_SIZE: Record<LandmarkKind, [number, number]> = {
  cathedral: [52, 28], hall: [34, 20], castle: [48, 36], market: [24, 13], belltower: [9, 9],
}

export function plazaFeature(
  profile: Profile, squares: P2[][], style: string, enabled: boolean, existing: Landmark[],
  gridAt: (x: number, z: number) => number, roadAt: (x: number, z: number) => number,
  heightAt: (x: number, z: number) => number, inside: (p: P2, ring: P2[]) => boolean,
  fillPoly: (ring: P2[], value: number) => void,
): Landmark | null {
  if (!enabled || !squares.length) return null
  const list = profile.доминанты?.join(' ') ?? ''
  const market = /рынок под крышей|крытый рынок|базар|торговые ряды/i.test(list)
  const kind = market ? 'market' : /башн|звонниц|пагод/i.test(list) || style === 'dzan' ? 'belltower' : null
  if (!kind || existing.some(m => m.kind === kind)) return null
  const free = (x: number, z: number) => gridAt(x, z) === 0 && roadAt(x, z) < 0.1 && heightAt(x, z) >= 0
  const place = squareLandmark(squares, kind, free, heightAt, inside)
  if (place) fillPoly(landmarkFootprint(place), -1)
  return place
}

function squareLandmark(
  squares: P2[][],
  kind: LandmarkKind,
  free: (x: number, z: number) => boolean,
  heightAt: (x: number, z: number) => number,
  inside: (p: P2, ring: P2[]) => boolean,
): Landmark | null {
  const sizes = kind === 'belltower' ? [[8, 8], [6, 6]] : [[16, 9], [12, 7]]
  for (const [L, W] of sizes) for (const ring of squares) {
    for (const sideDistance of [0, -2, -5, -9, -14, -20]) for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length]
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz)
      if (length < 0.1) continue
      const ux = dx / length, uz = dz / length
      const offset = sideDistance === 0 ? W / 2 + 0.5 : sideDistance - W / 2
      for (const along of [0.5, 0.28, 0.72]) {
        const mx = a[0] + dx * along, mz = a[1] + dz * along
        const direction = inside([mx - uz * 0.2, mz + ux * 0.2], ring) ? 1 : -1
        const x = mx - uz * offset * direction, z = mz + ux * offset * direction
        const base = heightAt(x, z)
        let available = true
        for (const u of [-L / 2 - 0.4, -L / 4, 0, L / 4, L / 2 + 0.4]) {
          for (const v of [-W / 2 - 0.4, 0, W / 2 + 0.4]) {
            const px = x + ux * u - uz * v, pz = z + uz * u + ux * v
            if (!free(px, pz) || Math.abs(heightAt(px, pz) - base) > 1.3) available = false
          }
        }
        if (available) return { kind, x, z, rot: Math.atan2(uz, ux) + (direction * offset < 0 ? 0 : Math.PI), L, W }
      }
    }
  }
  return null
}

// Координаты атласа в метрах вдоль грани, включая косые скаты и
// барабаны. Мелкие накладки не требуют отдельных материалов и мешей.
function masonry(bucket: Bucket, layer: number) {
  const { p, f, t } = bucket
  const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3()
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i)
    b.fromArray(p, i + 3).sub(a)
    n.fromArray(p, i + 6).sub(a).cross(b).normalize()
    const side = Math.abs(n.x) > Math.abs(n.z)
    const flat = Math.abs(n.y) > 0.78
    for (let j = i; j < i + 9; j += 3) {
      f.push(p[j + (side && !flat ? 2 : 0)] / 3, p[j + (flat ? 2 : 1)] / 3, layer, 1)
      t.push(0, 0, 0)
    }
  }
}

export function buildLandmark(m: Landmark, env: LandmarkRenderer): number | null {
  if (!Object.hasOwn(LANDMARK_SIZE, m.kind)) return null
  const transverse = m.kind === 'cathedral' && m.L > m.W * 1.18
  const L = transverse ? m.W : m.L, W = transverse ? m.L : m.W
  const { palette: st } = env
  const era = resolveArchProfile(env.style, 0).era
  const gothic = era === 'gothic' || env.style === 'empire'
  const romanesque = era === 'medieval' && !gothic
  const wood = era === 'nordic' && env.style !== 'exile'
  const alpine = era === 'alpine'
  const pagoda = env.style === 'dzan' || env.style === 'odzukava'
  const domes = era === 'renaissance' || era === 'eastern' && !pagoda
  const dark = wood ? '#29221d' : '#312a2b'
  const wall = alpine ? '#e5d6be' : st.wall // у деревянных стиль стен уже осветлён, балочный цвет давал черноту
  const lodge = new THREE.LOD()
  lodge.name = 'city-landmark-' + m.kind
  const base = env.heightAt(m.x, m.z)
  lodge.position.set(m.x, base, m.z)
  lodge.rotation.y = -m.rot + (transverse ? Math.PI / 2 : 0)
  let top = 0

  for (const close of [true, false]) {
    const solid = env.newBucket(), roof = env.newBucket()
    const box = (u: number, y: number, v: number, l: number, h: number, w: number, color = wall) => {
      solid.box(u, y, v, l, h, w, color)
    }
    const roofColor = gothic && m.kind === 'cathedral' ? '#434859' : st.roof
    const hip = (u: number, y: number, v: number, l: number, w: number, rise: number, ridge = 0.64, swept = false) => {
      const A: V3 = [u - l / 2, y, v - w / 2], B: V3 = [u + l / 2, y, v - w / 2]
      const C: V3 = [u + l / 2, y, v + w / 2], D: V3 = [u - l / 2, y, v + w / 2]
      const E: V3 = [u - l * ridge / 2, y + rise, v], F: V3 = [u + l * ridge / 2, y + rise, v]
      if (swept) {
        const G: V3 = [u - l * 0.4, y + rise * 0.19, v - w * 0.38]
        const H: V3 = [u + l * 0.4, y + rise * 0.19, v - w * 0.38]
        const I: V3 = [u + l * 0.4, y + rise * 0.19, v + w * 0.38]
        const J: V3 = [u - l * 0.4, y + rise * 0.19, v + w * 0.38]
        roof.quad(A, B, H, G, roofColor, 0.83)
        roof.quad(D, C, I, J, roofColor, 0.83)
        roof.quad(B, C, I, H, roofColor, 0.83)
        roof.quad(A, D, J, G, roofColor, 0.83)
        roof.quad(G, H, F, E, roofColor)
        roof.quad(J, I, F, E, roofColor)
        roof.tri(H, I, F, roofColor)
        roof.tri(G, J, E, roofColor)
      } else {
        roof.quad(A, B, F, E, roofColor)
        roof.quad(D, C, F, E, roofColor)
        roof.tri(B, C, F, roofColor)
        roof.tri(A, D, E, roofColor)
      }
    }
    const dome = (u: number, y: number, v: number, r: number) => {
      const bands = close ? 6 : 3
      for (let i = 0; i < bands; i++) {
        const a = i * Math.PI / (2 * bands), b = (i + 1) * Math.PI / (2 * bands)
        roof.cyl(u, y + r * Math.sin(a), v, r * Math.cos(a), r * (Math.sin(b) - Math.sin(a)),
          close ? 16 : 8, era === 'eastern' ? '#599188' : st.roof, r * Math.cos(b), false)
      }
      return y + r
    }
    const glass = '#223b50', brass = '#daae5c'
    const roundel = (x: number, y: number, z: number, radius: number, clock: boolean) => {
      const pt = (j: number, r: number, depth = 0): V3 => [x + Math.sin(j * Math.PI / 12)*radius*r, y + Math.cos(j * Math.PI / 12)*radius*r, z+depth]
      for (let j = 0; j < 24; j++) {
        solid.tri([x,y,z], pt(j,0.87), pt(j+1,0.87), clock ? '#eed8a0' : j % 4 < 2 ? glass : '#4b6578')
        solid.quad(pt(j,0.87), pt(j+1,0.87), pt(j+1,1.08), pt(j,1.08), clock ? brass : st.stone)
        if (j % 2 === 0) solid.quad(pt(j-0.1,0.86,0.024),pt(j+0.1,0.86,0.024),pt(j+0.15,clock ? 0.7 : 0.15,0.024),pt(j-0.15,clock ? 0.7 : 0.15,0.024),clock ? dark : st.pillar)
      }
      if (clock) for (const j of [3,20]) solid.tri(pt(j,0.76,0.045), pt(j+6,0.07,0.045), pt(j-6,0.07,0.045), dark)
    }
    const opening = (u: number, y: number, v: number, w: number, h: number, pointed: boolean, color = dark) => {
      solid.quad([u - w / 2, y, v], [u + w / 2, y, v], [u + w / 2, y + h * 0.64, v], [u - w / 2, y + h * 0.64, v], color)
      if (pointed) solid.tri([u - w / 2, y + h * 0.64, v], [u + w / 2, y + h * 0.64, v], [u, y + h, v], color)
      else for (let j = 0; j < 5; j++) {
        const a = Math.PI * j / 5, b = Math.PI * (j + 1) / 5
        solid.tri([u, y + h * 0.64, v], [u + Math.cos(a) * w / 2, y + h * (0.64 + 0.36 * Math.sin(a)), v],
          [u + Math.cos(b) * w / 2, y + h * (0.64 + 0.36 * Math.sin(b)), v], color)
      }
    }
    const tower = (u: number, v: number, w: number, h: number, spire: number) => {
      if (romanesque) solid.cyl(u, -2.8, v, w * 0.62, h + 2.8, close ? 12 : 7, wall)
      else box(u, -2.8, v, w, h + 2.8, w)
      box(u, h - 0.8, v, w * 1.12, 0.65, w * 1.12, wood ? st.stone : st.pillar)
      if (close) {
        const end = w * (romanesque ? 0.623 : 0.5)
        for (const side of [-1, 1]) {
          for (const dx of [-0.135, 0.135]) opening(u+w*dx, h-4.1, v+side*(end+0.03), w*0.17, 2.85, gothic)
          if (!romanesque) {
            for (const s of [-1, 1]) box(u+side*w*0.454,-1,v+s*w*0.454,w*0.136,h+0.7,w*0.136,st.stone)
            if (m.kind !== 'hall' && !pagoda) for (const level of [0.19, 0.58]) {
              const y = h * level
              const height = Math.min(3.6, h * 0.16)
              const face = v + side * (end + 0.042)
              opening(u, y, face, w * 0.32, height, gothic, st.stone)
              opening(u, y + 0.1, face + side * 0.04, w * 0.21, height - 0.32, gothic, glass)
              box(u, y - 0.12, face, w * 0.4, 0.22, 0.32, st.pillar)
              box(u, y, face + side * 0.06, 0.084, height * 0.72, 0.08, st.pillar)
              box(u + side * end, y, v, 0.12, height * 0.74, w * 0.14, glass)
            }
            box(u+side*w*0.503,h-4,v,0.09,2.38,w*0.22,glass)
          }
        }
        for (const y of [h-4.65,h*0.51]) box(u,y,v,w*1.13,0.29,w*1.13,wood ? st.timber : st.stone)
        if (m.kind === 'hall') roundel(u,h-6.55,v+end+0.07,Math.min(w*0.345,1.48),true)
        if (!romanesque && !pagoda && !domes) {
          solid.cyl(u,h+spire-0.12,v,0.13,1.18,6,brass,0.03)
          if (gothic) for (const a of [-1,1]) for (const b of [-1,1]) {
            solid.cyl(u+a*w*0.48,h-0.4,v+b*w*0.48,w*0.115,spire*0.31,5,st.stone,0)
          }
        }
      }
      if (pagoda) {
        hip(u, h * 0.44, v, w * 1.58, w * 1.58, 1.6, 0.65, true)
        box(u, h, v, w * 0.69, h * 0.2, w * 0.69, wall)
        hip(u, h, v, w * 1.42, w * 1.42, 2.1, 0.54, true)
        hip(u, h * 1.2, v, w * 1.1, w * 1.1, spire * 0.42, 0.45, true)
        return h * 1.2 + spire * 0.42
      }
      if (domes) return dome(u, h, v, w * 0.58)
      const cap = gothic ? '#404556' : alpine ? m.kind === 'castle' ? '#514248' : '#8a3026' : st.roof
      const sides = romanesque ? (close ? 12 : 8) : 4
      roof.cyl(u, h, v, w * 0.82, spire * 0.14, sides, cap, w * 0.58, false, Math.PI / 4)
      roof.cyl(u, h + spire * 0.14, v, w * 0.58, spire * 0.86, sides, cap, 0, false, Math.PI / 4)
      return h + spire
    }

    if (m.kind === 'cathedral') {
      // Продольный неф, боковые приделы и более низкая апсида. Ширина
      // средокрестия определяет размер барабана и ярусов западных башен.
      const h = THREE.MathUtils.clamp(0.65 * L + 0.25 * W, 12, 24)
      const nave = L * 0.49, front = W * 0.438, aisle = h * 0.55
      const pitch = h * (gothic || wood ? 0.42 : alpine ? 0.34 : 0.23)
      const width = Math.min(L * 0.258, W * 0.28)
      // поперечный объём сдвинут к алтарю: сверху храм — ковчег с широкой головой, а не крест
      const transept = -W * 0.27
      const skin = alpine ? '#963f32' : gothic ? '#434859' : st.roof
      const crown = wood ? st.timber : st.pillar
      box(0, -3, 0, L * 0.89, 3.55, W * 0.91, st.stone)
      box(0, 0.53, W * 0.05, nave, h - 0.53, front * 2 - W * 0.10)
      box(0, 0.5, W * 0.05, L * 0.82, aisle, W * 0.71)
      box(0, 0.48, transept, L * 0.93, h * 0.85, W * 0.22)
      hip(0, h * 0.85 + 0.45, transept, L * 0.985, W * 0.245, pitch * 0.85, 0.82, pagoda)
      const apse = Math.min(nave / 2, W * 0.165)
      solid.cyl(0, 0.52, -W * 0.296, apse, h * 0.8, close ? 14 : 8, wall)
      roof.cyl(0, h * 0.8 + 0.52, -W * 0.296, apse * 1.09, pitch, close ? 14 : 8, skin, 0, false)
      // Конёк направлен от портала в глубину участка.
      for (const sign of [-1, 1]) {
        const edge = sign * nave * 0.56
        roof.quad([edge,h,-W*0.36], [edge,h,front+0.25], [0,h+pitch,front+0.25], [0,h+pitch,-W*0.36], skin)
        roof.quad([sign*L*0.435,aisle+0.5,-W*0.32], [sign*L*0.435,aisle+0.5,W*0.41],
          [sign*nave/2,h*0.76,W*0.41], [sign*nave/2,h*0.76,-W*0.32], skin)
        const x = sign * L * 0.325
        const height = h * (gothic ? 1.62 : alpine ? 1.53 : 1.38)
        top = tower(x, front - width * 0.47, width, height, h * (gothic ? 0.94 : wood || alpine ? 0.78 : 0.56))
        if (!close) continue
        for (const t of [-0.29, -0.035, 0.095, 0.225]) {
          const z = W * t
          box(sign * L * 0.409, 0.45, z, 0.79, aisle + 0.44, 0.63, st.stone)
          box(sign * L * 0.409, aisle + 0.8, z, 0.9, 0.25, 0.83, crown)
          if (t < -0.1) continue
          const bay = z + W * 0.055
          for (const upper of [false, true]) {
            const x = sign * (upper ? nave / 2 : L * 0.41)
            const a = upper ? h * 0.775 : 1.95, b = upper ? h * 0.953 : aisle - 0.36
            const d = W * 0.029
            const p = (v: number, y: number): V3 => [x + sign * 0.035, y, bay + v]
            solid.quad(p(-d,a), p(d,a), p(d,b-0.65), p(-d,b-0.65), glass)
            solid.tri(p(-d,b-0.65), p(d,b-0.65), p(0,b), glass)
            box(x, a, bay, 0.19, b-a, 0.095, crown)
          }
          if (gothic) {
            const x1 = sign * L * 0.41, x2 = sign * nave / 2
            solid.quad([x1,aisle,z], [x1,aisle+1,z], [x2,h*0.92,z], [x2,h*0.85,z], crown)
            solid.cyl(x1, aisle+1, z, 0.52, 1.9, 4, st.stone, 0)
          }
        }
      }
      for (const z of [front, -W*0.338]) solid.tri([-nave/2,h,z], [nave/2,h,z], [0,h+pitch,z], wall)
      if (domes) {
        const r = Math.min(L * 0.315, W * 0.23)
        solid.cyl(0, h, transept, r, pitch + 1.1, 12, wall)
        solid.cyl(0, h+pitch+0.7, transept, r*1.08, 0.45, 12, crown)
        top = Math.max(top, dome(0, h+pitch+1.1, transept, r*1.06))
      } else if (wood || pagoda) {
        top = Math.max(top, tower(0, transept, width * 1.1, h*1.45, pitch*1.4))
      }
      if (close) {
        for (let i=0; i<3; i++) box(0, -0.4, front + W * 0.01 * i, nave * 0.73, 0.96 - i * 0.17, W * 0.078, st.stone)
        const door = Math.min(3.35, nave * 0.39)
        opening(0, 0.54, front+0.04, door*1.34, 6, gothic, st.stone)
        opening(0, 0.54, front+0.09, door*1.15, 5.55, gothic, crown)
        opening(0, 0.54, front+0.14, door, 5, gothic)
        for (const q of [-0.5, 0, 0.5]) box(q * door * 0.5, 0.52, front+0.18, 0.1, 4.3, 0.11, st.timber)
        for (const side of [-1,1]) {
          box(side * door * 0.65, 0.53, front+0.16, 0.32, 4.2, 0.38, crown)
          box(side * door * 0.65, 4.59, front+0.16, 0.59, 0.28, 0.6, st.stone)
        }
        box(0, h-0.38, front, nave, 0.34, 0.4, crown)
        for (const i of [-1, 0, 1]) opening(i*nave*0.125,h+0.21,front+0.04,nave*0.07,pitch*(i ? 0.29 : 0.47),gothic,glass)
        for (const i of [-1,1]) {
          box(i*door*0.22,1.9,front+0.19,0.48,0.08,0.1,brass)
          box(i*door*0.22,3.2,front+0.19,0.48,0.08,0.1,brass)
        }
        roundel(0, h * 0.686, front + 0.075, Math.min(h*0.163, nave*0.254), false)
      }
    } else if (m.kind === 'castle') {
      const h = Math.max(10, Math.min(18, W * 0.56))
      box(0, -3, 0, L * 0.53, h + 3, W * 0.62)
      for (const side of [-1,1]) {
        box(side * L * 0.36, -3, 0, W * 0.09, h * 0.54 + 3, W * 0.65, st.stone)
        if (close) for (let j=-3;j<=3;j++) {
          box(side*L*0.266, h*0.65, j*W*0.075, 0.12, h*0.19, W*0.04, glass)
          box(side*L*0.36,h*0.54,j*W*0.075,0.79,1.05,W*0.043,st.stone)
          opening(j*L*0.07,h*0.65,side*(W*0.31+0.04),L*0.033,h*0.19,gothic)
        }
      }
      if (close) {
        box(0,-2,W*0.38,6.1,h*0.65+2, W*0.13,wall)
        opening(0,-0.05,W*0.445+0.05,4.6,6,gothic,st.pillar)
        opening(0,-0.05,W*0.445+0.1,3.8,5.6,gothic)
        for (let j=-2;j<=2;j++) box(j*1.25,h*0.65,W*0.43,0.7,1.1,0.8,st.stone)
      }
      hip(0, h, 0, L * 0.56, W * 0.67, h * 0.45)
      for (const side of [-1, 1]) {
        box(0, -3, side * W * 0.34, L * 0.76, h * 0.54 + 3, W * 0.1, st.stone)
        top = tower(side * L * 0.36, W * 0.32, W * 0.24, h * 0.92, h * 0.47)
        tower(side * L * 0.36, -W * 0.32, W * 0.23, h * 0.92, h * 0.47)
        if (close) for (let j = -4; j <= 4; j++) box(j * L * 0.078, h * 0.54, side * W * 0.37, L * 0.045, 1.05, 0.68, st.stone)
      }
      top = Math.max(top, h * 1.45, tower(-L * 0.12, -W * 0.105, W * 0.245, h * 1.45, h * 0.61))
    } else if (m.kind === 'hall') {
      const h = Math.max(9, Math.min(14, W * 0.74))
      box(0, -2.8, 0, L * 0.92, h + 2.8, W * 0.79)
      box(0, h * 0.53, 0, L * 0.94, 0.36, W * 0.82, st.pillar)
      hip(0, h, 0, L * 0.97, W * 0.84, W * (gothic ? 0.43 : 0.23), 0.92)
      top = tower(L * 0.28, W * 0.24, W * 0.32, h * 1.92, h * 0.81)
      for (let i = -3; i <= 3; i++) {
        if (!close) {
          opening(i*L*0.12,0.3,W*0.4,L*0.076,h*0.43,true)
          opening(i*L*0.12,h*0.6,W*0.4,L*0.046,h*0.25,true)
          continue
        }
        if (Math.abs(i * L * 0.12 - L * 0.28) < W * 0.16) continue
        box((i-0.5) * L * 0.12, -0.5, W * 0.392, 0.34, h+0.52, 0.41, st.stone)
        box(i * L * 0.12, h * 0.59, W * 0.4, L * 0.07, 0.16, 0.36, st.pillar)
        opening(i * L * 0.12, 0.3, W * 0.396, L * 0.077, h * 0.45, gothic)
        opening(i * L * 0.12, h * 0.6, W * 0.396, L * 0.045, h * 0.25, gothic)
      }
    } else if (m.kind === 'market') {
      const bazaar = era === 'eastern' && !pagoda
      const h = Math.max(bazaar ? 4.65 : 3.5, Math.min(6, W * 0.41))
      box(0, -1.6, 0, L * 0.94, 1.87, W * 0.86, st.stone)
      for (const side of [-1, 1]) {
        const z = side * W * 0.34
        for (let i = -2; i <= 2; i++) {
          const u = L * i * 0.215, post = W * 0.075
          box(u, 0.27, z, post, h, post, bazaar ? st.pillar : st.timber)
          if (close) {
            box(u, h-0.44, z, post * 1.58, 0.42, post * 1.58, st.stone)
            box(u, 0.25, z, post * 1.33, 0.52, post * 1.33, st.stone)
          }
          if (i === 2 || !close) continue
          const x = u + L * 0.1075
          box(x, 0.27, side * W * 0.235, L * 0.16, 0.92, W * 0.18, st.timber)
          for (let j = -1; j <= 1; j++) {
            const colors = ['#b14734', '#d2a545', '#497e77', '#dfcda0']
            box(x + j * L * 0.05, 1.2, side * W * 0.235, L * 0.047, 0.28, W * 0.175, colors[(j + i + 4) % 4])
          }
          if (bazaar) {
            // Полукруглая аркада с чередующимися камнями над лавками.
            const arc = (j: number, r: number): V3 => [x + r * Math.cos(j * Math.PI / 8), h - 1.42 + Math.sin(j * Math.PI / 8) * 1.32 * r / (L * 0.108), z + side * 0.085]
            for (let j = 0; j < 8; j++) {
              const a = arc(j,L*0.108), b = arc(j+1,L*0.108)
              solid.quad(a,b,[b[0],h+0.25,b[2]],[a[0],h+0.25,a[2]],wall)
              solid.quad(a,b,arc(j+1,L*0.089),arc(j,L*0.089),j%2 ? st.stone : st.pillar)
            }
          }
        }
        box(0, h-0.13, z, L*0.94, 0.4, W*0.105, bazaar ? st.stone : st.timber)
      }
      if (bazaar) {
        box(0,h+0.25,0,L,0.52,W,wall)
        const r = Math.min(L*0.155,W*0.38)
        for (const i of [-1,0,1]) {
          solid.cyl(i*L*0.32,h+0.74,0,r,0.68,8,st.pillar)
          top = dome(i*L*0.32,h+1.4,0,r)
        }
      } else {
        hip(0, h + 0.27, 0, L, W, W * 0.36, 0.87, pagoda)
        top = h + 0.27 + W * 0.36
      }
    } else {
      const w = Math.min(L, W) * 0.74, h = Math.max(9, Math.min(19, w * 2.14))
      box(0, -2.6, 0, w * 1.23, 3.9, w * 1.23, st.stone)
      if (pagoda && m.kind === 'belltower') {
        // Четыре убывающих яруса. Вынесенные углы карнизов поднимаются
        // выше середины ската, а красные стойки продолжаются под свесом.
        const red = '#87382b', tile = '#334747'
        let floor = 1.28
        for (let tier = 0; tier < 4; tier++) {
          const r = w * (0.445 - tier * 0.058), e = r + w * 0.19
          const height = tier === 0 ? 4.7 : 3.42
          const y = floor + height, rise = tier === 3 ? 3.25 : 1.94
          box(0, floor, 0, 2*r, height, 2*r, tier ? '#e5c597' : wall)
          box(0, y-0.42, 0, 2*r+0.74, 0.49, 2*r+0.74, red)
          for (let j = 0; j < 4; j++) {
            const a = j * Math.PI / 2, c = Math.cos(a), s = Math.sin(a)
            const p = (u: number, v: number, h: number): V3 => [u*c-v*s, h, v*c+u*s]
            const at = (u: number, v: number, h: number, dx: number, dy: number, dz: number, col: string) =>
              solid.box(u*c-v*s, h, v*c+u*s, dx, dy, dz, col, a)
            const n = close ? 6 : 2
            for (let i = 0; i < n; i++) {
              const u = 2*i/n-1, v = 2*(i+1)/n-1
              const tip = (t: number) => y+0.68*t**4
              const corner = (t: number) => p(t*e,e,tip(t))
              const bend = (t: number) => p(t*e*0.68,e*0.68,y+rise*0.23+t*t*0.22)
              roof.quad(corner(u),corner(v),bend(v),bend(u),tile)
              roof.tri(bend(u),bend(v),[0,y+rise,0],tile)
              if (close) solid.quad(corner(u),corner(v),p(v*e,e,tip(v)-0.115),p(u*e,e,tip(u)-0.115),brass)
            }
            if (!close) continue
            at(r,r,floor,0.27,height,0.27,red)
            at(0,r+0.04,floor+0.62,1.26*r,height-1.42,0.09,glass)
            for (const d of [-0.62,-0.31,0,0.31,0.62]) at(d*r,r+0.115,floor+0.57,0.087,height-1.32,0.12,red)
            at(0,r+0.13,y-1.36,r*1.35,0.09,0.1,red)
            if (tier) {
              at(0,r+0.43,floor,2*r+1,0.19,0.85,red)
              at(0,r+0.78,floor+0.76,2*r+1.6,0.11,0.12,brass)
              for (const i of [-1,0,1]) at(i*(r+0.76),r+0.78,floor,0.095,0.83,0.095,red)
            }
          }
          floor = y + (tier === 3 ? rise : 0.57)
        }
        solid.cyl(0,floor-0.22,0,0.19,2.1,6,brass,0.015)
        top = floor + 1.88
      } else if (alpine && !close) {
        box(0, 1.24, 0, w, h*0.53, w)
        box(0, h*0.53+1.24, 0, w*0.88, 3.85, w*0.88, st.timber)
        hip(0,h*0.53+5.09,0,w*1.32,w*1.32,3.9,0.11)
        top = h*0.53+8.99
      } else if (alpine) {
        const beam = '#623b2b'
        box(0, 1.24, 0, w, h*0.53, w)
        const floor = 1.24 + h*0.53
        box(0, floor-0.2, 0, w*1.22, 0.4, w*1.22, beam)
        for (const a of [-1,1]) for (const b of [-1,1]) box(a*w*0.41,floor,b*w*0.41,0.43,3.8,0.43,beam)
        solid.cyl(0,floor+1.05,0,1.07,1.55,10,'#947044',0.61)
        solid.cyl(0,floor+0.99,0,1.2,0.16,10,brass)
        box(0, floor+2.6, 0, 0.27, 1.2, 0.27, beam)
        box(0, floor+3.46, 0, w*1.18, 0.42, w*1.18, beam)
        hip(0,floor+3.85,0,w*1.32,w*1.32,3.9,0.11)
        top = floor+7.75
      } else top = tower(0, 0, w, h, w * (wood ? 1.18 : 1.35))
      if (close) opening(0, 1.31, w * (pagoda ? 0.47 : 0.51), w * 0.25, 2.25, gothic)
    }

    if (close) {
      masonry(solid, wood ? WALL.logs : alpine ? WALL.plaster : WALL.ashlar)
      masonry(roof, wood ? ROOF.shingle : gothic ? ROOF.slate : pagoda ? ROOF.pantile : ROOF.tile)
    }
    const level = new THREE.Group()
    for (const [bucket, material] of [[solid, env.solidMat], [roof, env.roofMat]] as const) {
      const geometry = bucket.geometry()
      if (!geometry) continue
      env.disposable.push(geometry)
      const mesh = new THREE.Mesh(geometry, material)
      mesh.castShadow = close || !env.mobile
      mesh.receiveShadow = true
      level.add(mesh)
    }
    lodge.addLevel(level, close ? 0 : env.mobile ? 65 : 155, close ? 0 : 0.12)
  }
  env.scene.add(lodge)
  return base + top
}

export function landmarkFootprint({ x, z, rot, L, W }: Landmark): P2[] {
  const c = Math.cos(rot), s = Math.sin(rot)
  return [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2]]
    .map(([u, v]) => [x + u * c - v * s, z + u * s + v * c])
}

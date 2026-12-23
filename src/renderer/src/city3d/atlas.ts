import * as THREE from 'three'

/**
 * Атлас фасадов и кровель: массив повторяющихся плиток, нарисованных кодом (без картинок в сборке).
 * Одна плитка — один оконный пролёт одного этажа (≈2,7 × 3 м) или кусок кровли ≈1,6 × 1,6 м.
 * Каналы: R — светотень (128 = цвет вершины без изменений), G — дерево и наличники (цвет trim),
 * B — стекло (ночью светится), A — ставни (цвет shutter).
 */
export const WALL = { flat: 0, plaster: 1, ashlar: 2, rubble: 3, brick: 4, planks: 5, logs: 6, adobe: 7 } as const
export const ROOF = { tile: 8, slate: 9, shingle: 10, thatch: 11, turf: 12, metal: 13, pantile: 14, slab: 15 } as const
export const OVER = {
  none: 0, window: 16, shutters: 17, arched: 18, small: 19, tibet: 20, lattice: 21,
  frameWindow: 22, frame: 23, frameShutters: 24, door: 25, archDoor: 26, shop: 27
} as const
export type WallMat = keyof typeof WALL
export type RoofMat = keyof typeof ROOF
export type WinKind = 'window' | 'shutters' | 'arched' | 'small' | 'tibet' | 'lattice'
const LAYERS = 28

/** Прямоугольник проёма в долях плитки [x0, x1, y0, y1] — по нему ставятся объёмные подоконники и ставни вблизи */
export const WIN_RECT: Record<WinKind, [number, number, number, number]> = {
  window: [0.32, 0.68, 0.3, 0.76],
  shutters: [0.34, 0.66, 0.3, 0.76],
  arched: [0.33, 0.67, 0.24, 0.82],
  small: [0.39, 0.61, 0.38, 0.7],
  tibet: [0.35, 0.65, 0.28, 0.72],
  lattice: [0.27, 0.73, 0.28, 0.76]
}

type Paint = { r?: number; g?: number; b?: number; a?: number }

function draw(size: number): Uint8Array {
  const data = new Uint8Array(size * size * 4 * LAYERS)
  let seed = 7
  const rnd = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < data.length; i += 4) data[i] = 128

  let L = 0
  const at = (x: number, y: number): number => (L * size * size + (((y % size) + size) % size) * size + (((x % size) + size) % size)) * 4
  const put = (i: number, p: Paint): void => {
    if (p.r !== undefined) data[i] = Math.max(0, Math.min(255, p.r))
    // дерево, стекло и ставни не смешиваются: новая деталь закрывает прежнюю
    if (p.g !== undefined || p.b !== undefined || p.a !== undefined) {
      data[i + 1] = p.g ?? 0
      data[i + 2] = p.b ?? 0
      data[i + 3] = p.a ?? 0
    }
  }
  /** Прямоугольник в долях плитки; y растёт вверх. jit — зернистость светотени */
  const rect = (x0: number, y0: number, x1: number, y1: number, p: Paint, jit = 0): void => {
    for (let y = Math.round(y0 * size); y < Math.round(y1 * size); y++)
      for (let x = Math.round(x0 * size); x < Math.round(x1 * size); x++) put(at(x, y), jit && p.r !== undefined ? { ...p, r: p.r + (rnd() - 0.5) * jit } : p)
  }
  /** Любая форма: f(x, y) в долях плитки */
  const shape = (f: (x: number, y: number) => boolean, p: Paint, jit = 0): void => {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) if (f((x + 0.5) / size, (y + 0.5) / size)) put(at(x, y), jit && p.r !== undefined ? { ...p, r: p.r + (rnd() - 0.5) * jit } : p)
  }
  /** Плавные пятна: значения на крупной сетке, зацикленной по краям плитки */
  const blotch = (cells: number, amp: number): void => {
    const v = Array.from({ length: cells * cells }, () => (rnd() - 0.5) * amp)
    const get = (i: number, j: number): number => v[(j % cells) * cells + (i % cells)]
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells, fy = (y / size) * cells, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, w = fy - j
        const q = at(x, y)
        data[q] = Math.max(0, Math.min(255, data[q] + (get(i, j) * (1 - u) + get(i + 1, j) * u) * (1 - w) + (get(i, j + 1) * (1 - u) + get(i + 1, j + 1) * u) * w))
      }
  }
  const grain = (amp: number): void => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const q = at(x, y); data[q] = Math.max(0, Math.min(255, data[q] + (rnd() - 0.5) * amp)) }
  }
  const px = 1.2 / size
  /** Ряды камней или кирпича с перевязкой и тёмными швами */
  const courses = (rows: number, cols: number, tone: number, joint: number, vary: number): void => {
    rect(0, 0, 1, 1, { r: joint })
    for (let j = 0; j < rows; j++) {
      const shift = (j % 2 ? 0.5 : 0) / cols + (rnd() * 0.2) / cols
      for (let i = 0; i < cols; i++) {
        const x0 = i / cols + shift, x1 = (i + 1) / cols + shift - px * 1.6
        const t = tone + (rnd() - 0.5) * vary
        rect(x0, j / rows + px * 1.6, x1, (j + 1) / rows, { r: t }, 14)
        rect(x0, (j + 1) / rows - px, x1, (j + 1) / rows, { r: t + 18 })
      }
    }
  }

  // ---------- стены ----------
  L = WALL.plaster
  blotch(5, 22); blotch(17, 14); grain(10)
  L = WALL.ashlar
  courses(6, 3, 132, 88, 34); blotch(7, 18)
  L = WALL.rubble
  {
    rect(0, 0, 1, 1, { r: 82 })
    const rows = 9
    for (let j = 0; j < rows; j++) {
      let x = rnd() * 0.1
      const start = x
      while (x < start + 1) {
        const w = Math.min(0.1 + rnd() * 0.16, start + 1 - x), t = 132 + (rnd() - 0.5) * 56
        const y0 = j / rows + rnd() * 0.012, y1 = (j + 1) / rows - rnd() * 0.012
        shape((u, v) => {
          const du = (((u - x) % 1) + 1) % 1
          if (du > w - px || v < y0 + px || v > y1) return false
          const a = Math.abs(du / w - 0.5) * 2, b = Math.abs((v - y0) / (y1 - y0) - 0.5) * 2
          return a * a * a + b * b * b < 1.25
        }, { r: t }, 18)
        x += w
      }
    }
    blotch(7, 20)
  }
  L = WALL.brick
  courses(18, 7, 130, 168, 44); blotch(5, 20)
  L = WALL.planks
  for (let i = 0; i < 11; i++) {
    const t = 128 + (rnd() - 0.5) * 34
    rect(i / 11, 0, (i + 1) / 11, 1, { r: t }, 12)
    rect(i / 11, 0, i / 11 + px * 1.4, 1, { r: t - 52 })
  }
  blotch(11, 14)
  L = WALL.logs
  for (let j = 0; j < 8; j++) {
    const t = 128 + (rnd() - 0.5) * 22
    for (let y = Math.floor((j / 8) * size); y < Math.floor(((j + 1) / 8) * size); y++) {
      const f = (y / size) * 8 - j, round = Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, f)))
      rect(0, y / size, 1, (y + 1) / size, { r: t * (0.48 + 0.66 * round) }, 14)
    }
  }
  L = WALL.adobe
  blotch(4, 30); blotch(13, 22); grain(18)

  // ---------- кровли (v растёт вниз по скату — «нижний край ряда» там, где ряд начинается) ----------
  const tiles = (rows: number, cols: number, round: number, tone: number, vary: number): void => {
    for (let j = 0; j < rows; j++) {
      const shift = (j % 2 ? 0.5 : 0) / cols
      for (let i = 0; i < cols; i++) {
        const t = tone + (rnd() - 0.5) * vary
        for (let y = Math.floor((j / rows) * size); y < Math.floor(((j + 1) / rows) * size); y++) {
          const f = (y / size) * rows - j
          for (let x = 0; x < Math.ceil(size / cols); x++) {
            const g = (x + 0.5) / (size / cols), side = Math.abs(g - 0.5) * 2
            const edge = f > 1 - round * side * side - 0.17 ? -62 : 0
            put(at(Math.round((i / cols + shift) * size) + x, y), { r: t + edge + (0.5 - f) * 44 - (x < size / 128 ? 38 : 0) + (rnd() - 0.5) * 10 })
          }
        }
      }
    }
  }
  L = ROOF.tile
  tiles(5, 6, 0.45, 136, 40)
  L = ROOF.slate
  tiles(7, 5, 0.08, 130, 48); blotch(5, 22)
  L = ROOF.shingle
  tiles(5, 8, 0.12, 132, 60); blotch(6, 24)
  L = ROOF.thatch
  for (let x = 0; x < size; x++) {
    const t = 128 + (rnd() - 0.5) * 60
    for (let y = 0; y < size; y++) put(at(x, y), { r: t + (rnd() - 0.5) * 34 - (((y / size) * 4) % 1 > 0.86 ? 34 : 0) })
  }
  L = ROOF.turf
  blotch(6, 54); blotch(19, 40); grain(46)
  L = ROOF.metal
  blotch(4, 18); grain(8)
  for (let i = 0; i < 4; i++) { rect(i / 4, 0, i / 4 + px * 2, 1, { r: 172 }); rect(i / 4 + px * 2, 0, i / 4 + px * 4, 1, { r: 92 }) }
  L = ROOF.pantile
  for (let x = 0; x < size; x++) {
    const f = ((x / size) * 7) % 1, r = 84 + 78 * Math.sin(Math.PI * f)
    for (let y = 0; y < size; y++) put(at(x, y), { r: r - (((y / size) * 6) % 1 > 0.9 ? 30 : 0) + (rnd() - 0.5) * 10 })
  }
  L = ROOF.slab
  courses(4, 3, 126, 96, 26); grain(20)

  // ---------- проёмы поверх стены ----------
  const glass = (x0: number, y0: number, x1: number, y1: number): void => {
    rect(x0, y0, x1, y1, { r: 134, b: 255 }, 18)
    rect(x0, y1 - (y1 - y0) * 0.18, x1, y1, { r: 70, b: 255 }) // тень от перемычки: окно сидит в нише
    rect(x0, y0, x0 + (x1 - x0) * 0.14, y1, { r: 88, b: 255 })
  }
  /** Рама с частым переплётом (шесть стёкол — не крест), подоконник и тень под ним */
  const frame = (x0: number, y0: number, x1: number, y1: number, cross = true): void => {
    const t = 0.032
    rect(x0 - t, y0 - t, x1 + t, y1 + t, { r: 128, g: 255 }, 12)
    glass(x0, y0, x1, y1)
    if (cross) {
      rect((x0 + x1) / 2 - 0.012, y0, (x0 + x1) / 2 + 0.012, y1, { r: 138, g: 255 })
      for (const q of [0.33, 0.66]) rect(x0, y0 + (y1 - y0) * q, x1, y0 + (y1 - y0) * q + 0.018, { r: 138, g: 255 })
    }
    rect(x0 - 0.07, y0 - t - 0.035, x1 + 0.07, y0 - t, { r: 176, g: 0 })
    rect(x0 - 0.06, y0 - t - 0.07, x1 + 0.06, y0 - t - 0.035, { r: 92 })
  }
  const shutterPair = (x0: number, y0: number, x1: number, y1: number): void => {
    const w = (x1 - x0) * 0.5
    for (const sx of [x0 - w - 0.04, x1 + 0.04]) {
      rect(sx, y0 - 0.01, sx + w, y1 + 0.01, { r: 130, a: 255 })
      for (let y = y0 + 0.03; y < y1 - 0.02; y += 0.055) rect(sx + 0.012, y, sx + w - 0.012, y + 0.018, { r: 88, a: 255 })
    }
  }
  const win = (k: WinKind): [number, number, number, number] => {
    const [x0, x1, y0, y1] = WIN_RECT[k]
    return [x0, y0, x1, y1]
  }
  L = OVER.window
  frame(...win('window'))
  L = OVER.shutters
  frame(...win('shutters')); shutterPair(...win('shutters'))
  L = OVER.arched
  {
    const [x0, y0, x1, y1] = win('arched'), cx = (x0 + x1) / 2, rr = (x1 - x0) / 2, spring = y1 - rr * 0.9
    const inArch = (u: number, v: number, g: number): boolean => u > x0 - g && u < x1 + g && v > y0 - g && (v < spring || ((u - cx) / (rr + g)) ** 2 + ((v - spring) / (rr * 0.9 + g)) ** 2 < 1)
    shape((u, v) => inArch(u, v, 0.075), { r: 164 }, 22)
    shape((u, v) => inArch(u, v, 0.028), { r: 112, g: 255 })
    shape((u, v) => inArch(u, v, 0), { r: 130, b: 255 }, 18)
    shape((u, v) => inArch(u, v, 0) && v > spring, { r: 78, b: 255 })
    for (const q of [-0.34, 0.34]) rect(cx + rr * q - 0.01, y0, cx + rr * q + 0.01, y1 - rr * 0.12, { r: 134, g: 255 })
    rect(x0, y0 + (spring - y0) * 0.5 - 0.01, x1, y0 + (spring - y0) * 0.5 + 0.01, { r: 134, g: 255 })
    rect(x0, spring - 0.012, x1, spring + 0.012, { r: 134, g: 255 })
    rect(x0 - 0.09, y0 - 0.07, x1 + 0.09, y0 - 0.025, { r: 172, g: 0 })
    rect(x0 - 0.08, y0 - 0.11, x1 + 0.08, y0 - 0.07, { r: 94 })
  }
  L = OVER.small
  frame(...win('small'))
  L = OVER.tibet
  {
    const [x0, y0, x1, y1] = win('tibet')
    // широкий чёрный наличник трапецией и козырёк над окном
    shape((u, v) => { if (v < y0 - 0.06 || v > y1 + 0.03) return false; const g = 0.11 - ((v - y0) / (y1 - y0)) * 0.065; return u > x0 - g && u < x1 + g }, { r: 62, g: 255 }, 8)
    glass(x0, y0, x1, y1)
    rect((x0 + x1) / 2 - 0.012, y0, (x0 + x1) / 2 + 0.012, y1, { r: 150, g: 255 })
    rect(x0, y0 + (y1 - y0) * 0.55, x1, y0 + (y1 - y0) * 0.55 + 0.022, { r: 150, g: 255 })
    rect(x0 - 0.07, y1 + 0.03, x1 + 0.07, y1 + 0.1, { r: 140, a: 255 })
    for (let u = x0 - 0.06; u < x1 + 0.05; u += 0.06) rect(u, y1 + 0.035, u + 0.025, y1 + 0.075, { r: 190, g: 0 })
    rect(x0 - 0.07, y1 + 0.1, x1 + 0.07, y1 + 0.13, { r: 80, g: 255 })
  }
  L = OVER.lattice
  {
    const [x0, y0, x1, y1] = win('lattice')
    frame(x0, y0, x1, y1, false)
    for (let u = x0 + 0.075; u < x1 - 0.03; u += 0.092) rect(u, y0, u + 0.016, y1, { r: 140, g: 255 })
    for (let v = y0 + 0.09; v < y1 - 0.03; v += 0.11) rect(x0, v, x1, v + 0.016, { r: 140, g: 255 })
  }
  // фахверк: стойки на краях пролёта (соседние складываются в одну балку), обвязка и раскосы
  const timberFrame = (): void => {
    const beam = { r: 126, g: 255 }
    rect(0, 0, 0.045, 1, beam, 22); rect(0.955, 0, 1, 1, beam, 22)
    rect(0, 0, 1, 0.05, beam, 22); rect(0, 0.95, 1, 1, beam, 22)
    rect(0, 0.915, 1, 0.95, { r: 96 })
  }
  const brace = (x0: number, y0: number, x1: number, y1: number): void => {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy
    shape((u, v) => {
      const t = ((u - x0) * dx + (v - y0) * dy) / l2
      return t >= 0 && t <= 1 && Math.hypot(u - x0 - dx * t, v - y0 - dy * t) < 0.028
    }, { r: 120, g: 255 }, 20)
  }
  L = OVER.frameWindow
  timberFrame()
  rect(0, 0.22, 1, 0.26, { r: 122, g: 255 }, 20)
  brace(0.06, 0.05, 0.3, 0.22); brace(0.94, 0.05, 0.7, 0.22); brace(0.06, 0.62, 0.22, 0.95); brace(0.94, 0.62, 0.78, 0.95)
  frame(...win('window'))
  L = OVER.frame
  timberFrame()
  rect(0.48, 0, 0.52, 1, { r: 126, g: 255 }, 20)
  brace(0.06, 0.05, 0.48, 0.95); brace(0.94, 0.05, 0.52, 0.95)
  L = OVER.frameShutters
  timberFrame()
  rect(0, 0.22, 1, 0.26, { r: 122, g: 255 }, 20)
  brace(0.06, 0.05, 0.28, 0.22); brace(0.94, 0.05, 0.72, 0.22)
  frame(...win('shutters')); shutterPair(...win('shutters'))
  const doorLeaf = (arch: boolean): void => {
    const x0 = 0.3, x1 = 0.7, top = arch ? 0.78 : 0.72, cx = 0.5, rr = 0.2, spring = top - 0.17
    const inside = (u: number, v: number, g: number): boolean => u > x0 - g && u < x1 + g && (arch ? v < spring || ((u - cx) / (rr + g)) ** 2 + ((v - spring) / (0.17 + g)) ** 2 < 1 : v < top + g)
    shape((u, v) => inside(u, v, 0.075), { r: arch ? 168 : 104, g: arch ? 0 : 255 }, 24)
    shape((u, v) => inside(u, v, 0), { r: 92, g: 255 }, 16)
    for (let u = x0 + 0.08; u < x1 - 0.02; u += 0.08) shape((a, v) => inside(a, v, 0) && a > u && a < u + 0.012, { r: 52, g: 255 })
    rect(x0, top - (arch ? 0.14 : 0.09), x1, top - (arch ? 0.11 : 0.06), { r: 54, g: 255 })
    for (const v of [0.18, 0.46]) rect(x0 + 0.02, v, x1 - 0.1, v + 0.025, { r: 46, g: 255 })
    rect(x1 - 0.09, 0.32, x1 - 0.055, 0.37, { r: 210, g: 0 })
    rect(x0 - 0.08, 0, x1 + 0.08, 0.035, { r: 160, g: 0 })
  }
  L = OVER.door
  doorLeaf(false)
  L = OVER.archDoor
  doorLeaf(true)
  L = OVER.shop
  rect(0.07, 0.2, 0.93, 0.8, { r: 122, g: 255 }, 18)
  rect(0.11, 0.27, 0.89, 0.74, { r: 62, b: 255 }, 22)
  rect(0.11, 0.66, 0.89, 0.74, { r: 38, b: 255 })
  for (const u of [0.36, 0.62]) rect(u, 0.27, u + 0.03, 0.74, { r: 118, g: 255 })
  rect(0.05, 0.2, 0.95, 0.28, { r: 158, g: 255 }, 18)
  rect(0.09, 0.16, 0.91, 0.2, { r: 90 })

  return data
}

/** Пиксели рисуются один раз за запуск: следующий город берёт готовые */
const drawn = new Map<number, Uint8Array>()

export function facadeTexture(size: number): THREE.DataArrayTexture {
  let data = drawn.get(size)
  if (!data) drawn.set(size, (data = draw(size)))
  const t = new THREE.DataArrayTexture(data, size, size, LAYERS)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

export interface FacadeUniforms { uFac: { value: THREE.DataArrayTexture }; uNight: { value: number }; uLit: { value: number } }

/**
 * Материалу стен и крыш добавляет чтение атласа. Атрибуты вершины: aFac = (u, v, слой стены, слой проёма + 1),
 * aTint = (цвет дерева, цвет ставен, зерно дома). Геометрия без этих атрибутов рисуется гладким цветом вершины.
 */
export function useFacadeAtlas(mat: THREE.MeshStandardMaterial, uni: FacadeUniforms): void {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni)
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aFac; attribute vec3 aTint;
varying vec2 vFacUv; flat varying vec2 vFacLayer; flat varying vec3 vTrim; flat varying vec3 vShut; flat varying float vSeed;
vec3 facUnpack(float f) { return pow(vec3(floor(f / 65536.0), mod(floor(f / 256.0), 256.0), mod(f, 256.0)) / 255.0, vec3(2.2)); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vFacUv = aFac.xy; vFacLayer = vec2(aFac.z, max(aFac.w - 1.0, 0.0));
vTrim = facUnpack(aTint.x); vShut = facUnpack(aTint.y); vSeed = aTint.z;`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray uFac; uniform float uNight; uniform float uLit;
varying vec2 vFacUv; flat varying vec2 vFacLayer; flat varying vec3 vTrim; flat varying vec3 vShut; flat varying float vSeed;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float facGlass = 0.0;
if (vFacLayer.x + vFacLayer.y > 0.5) {
  vec4 wt = texture(uFac, vec3(vFacUv, floor(vFacLayer.x + 0.5)));
  vec3 col = diffuseColor.rgb * (wt.r * 1.99);
  if (vFacLayer.y > 0.5) {
    vec4 ov = texture(uFac, vec3(vFacUv, floor(vFacLayer.y + 0.5)));
    float shade = ov.r * 1.99;
    col *= shade;
    col = mix(col, vTrim * shade, ov.g);
    col = mix(col, vShut * shade, ov.a);
    col = mix(col, vec3(0.035, 0.06, 0.09) * shade, ov.b);
    facGlass = ov.b;
  }
  diffuseColor.rgb = col;
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (facGlass > 0.01) {
  vec2 cell = floor(vFacUv);
  float h = fract(sin(dot(vec3(cell, vSeed), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  totalEmissiveRadiance += vec3(1.0, 0.55, 0.19) * facGlass * step(h, uLit) * uNight * (0.7 + h * 1.6);
}`)
  }
  mat.customProgramCacheKey = () => 'gleuderoff-facade'
}

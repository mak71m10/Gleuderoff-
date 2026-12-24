import L from 'leaflet'
import { LiveLayer, type LiveView } from './liveMap'

/**
 * Все названия на карте мира: страны, земли и моря, города, провинции. Надпись «нарисована» на карте: у неё своя точка
 * и свой размер в единицах карты, поэтому при сдвиге и масштабе она не едет и не меняет место относительно города.
 * Кто кого вытесняет и с какого приближения виден, решается один раз в setNames, а не в кадре: ничего не мигает и не прыгает.
 */
export interface MapName {
  id: string
  x: number
  y: number
  text: string
  /** высота букв в единицах карты */
  size: number
  color: string
  /** градусы */
  angle?: number
  font?: 'serif' | 'sc'
  italic?: boolean
  caps?: boolean
  /** разрядка в долях размера */
  spacing?: number
  opacity?: number
  /** высота букв на экране, с которой надпись появляется и на которой уходит */
  from: number
  to: number
  /** меньше — важнее */
  rank: number
  /** запасные места по вертикали (город: под ним, над ним) */
  alt?: number[]
}

interface Laid extends MapName { shown: string; w: number; a: number; b: number; cos: number; sin: number }
type Box = { x: number; y: number; hw: number; hh: number; cos: number; sin: number; a: number; b: number }

const FONT = { serif: '"Cormorant Garamond", Georgia, serif', sc: '"Cormorant SC", "Cormorant Garamond", serif' }
const fontOf = (l: MapName, px: number): string => `${l.italic ? 'italic ' : ''}600 ${px}px ${FONT[l.font ?? 'serif']}`

/** пересекаются ли два повёрнутых прямоугольника (по разделяющей оси) */
function hits(p: Box, q: Box): boolean {
  const dx = q.x - p.x, dy = q.y - p.y
  if (Math.abs(dx) > p.hw + p.hh + q.hw + q.hh || Math.abs(dy) > p.hw + p.hh + q.hw + q.hh) return false
  for (const [ux, uy] of [[p.cos, p.sin], [-p.sin, p.cos], [q.cos, q.sin], [-q.sin, q.cos]]) {
    const r = (b: Box): number => b.hw * Math.abs(b.cos * ux + b.sin * uy) + b.hh * Math.abs(-b.sin * ux + b.cos * uy)
    if (Math.abs(dx * ux + dy * uy) >= r(p) + r(q)) return false
  }
  return true
}

/** Раскладка: у каждой надписи окно масштабов [a, b]; спорное окно достаётся более важной */
export function layNames(names: MapName[], width: (l: MapName, shown: string) => number): Laid[] {
  const G = 200, cells = new Map<string, Box[]>(), out: Laid[] = []
  for (const l of [...names].sort((p, q) => p.rank - q.rank || q.size - p.size || (p.id < q.id ? -1 : 1))) {
    const shown = l.caps ? l.text.toUpperCase() : l.text, w = width(l, shown), t = ((l.angle ?? 0) * Math.PI) / 180, cos = Math.cos(t), sin = Math.sin(t)
    let best: { box: Box; keys: string[]; span: number } | null = null
    for (const y of l.alt?.length ? l.alt : [l.y]) {
      const box: Box = { x: l.x, y, hw: w / 2 + l.size * 0.3, hh: l.size * 0.52, cos, sin, a: l.from / l.size, b: l.to / l.size }
      const ex = Math.abs(cos) * box.hw + Math.abs(sin) * box.hh, ey = Math.abs(sin) * box.hw + Math.abs(cos) * box.hh, keys: string[] = [], met = new Set<Box>()
      for (let i = Math.floor((l.x - ex) / G); i <= Math.floor((l.x + ex) / G); i++) for (let j = Math.floor((y - ey) / G); j <= Math.floor((y + ey) / G); j++) { keys.push(`${i}:${j}`); cells.get(`${i}:${j}`)?.forEach((q) => met.add(q)) }
      for (const q of met) {
        if (q.a >= box.b || q.b <= box.a || !hits(box, q)) continue
        // остаётся большая часть окна: до того как важная появится или после того как она уйдёт
        const before = Math.log(Math.max(1, q.a / box.a)), after = Math.log(Math.max(1, box.b / q.b))
        if (after >= before) box.a = Math.max(box.a, q.b)
        else box.b = Math.min(box.b, q.a)
        if (box.a >= box.b) break
      }
      const span = Math.log(box.b / box.a)
      if (span > 0.25 && (!best || span > best.span + 0.05)) best = { box, keys, span }
    }
    if (!best) continue
    for (const k of best.keys) (cells.get(k) ?? cells.set(k, []).get(k)!).push(best.box)
    out.push({ ...l, y: best.box.y, shown, w, a: best.box.a, b: best.box.b, cos, sin })
  }
  return out
}

/** Буквы хранятся полем расстояний до края: резкие на любом масштабе, обводка и тень берутся из того же поля */
const BASE = 64, PAD = 14, SPREAD = 12, TILE_W = 108, TILE_H = 116, ATLAS_W = 2048
interface Glyph { u: number; v: number }
interface Line { glyphs: Glyph[]; at: number[]; w: number }

/** Квадрат расстояния до ближайшей точки по строке (Фельценшвальб) */
function edt(f: Float32Array, from: number, step: number, n: number, d: Float32Array, v: Int16Array, z: Float32Array): void {
  let k = 0
  v[0] = 0; z[0] = -1e20; z[1] = 1e20
  for (let q = 0; q < n; q++) d[q] = f[from + q * step]
  for (let q = 1; q < n; q++) {
    let s = 0
    do { const r = v[k]; s = (d[q] - d[r] + q * q - r * r) / (q - r) / 2 } while (s <= z[k] && --k > -1)
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20
  }
  for (let q = 0, m = 0; q < n; q++) { while (z[m + 1] < q) m++; const r = v[m]; f[from + q * step] = d[r] + (q - r) * (q - r) }
}

/** Все буквы всех начертаний в одной картинке; новая буква дописывается по мере надобности */
class Letters {
  data = new Uint8Array(ATLAS_W * TILE_H)
  rows = 1
  dirty = true
  private map = new Map<string, Glyph>()
  private lines = new Map<string, Line>()
  private n = 0
  private ctx: CanvasRenderingContext2D
  private meter = document.createElement('canvas').getContext('2d')!
  constructor() {
    const c = document.createElement('canvas')
    c.width = TILE_W; c.height = TILE_H
    this.ctx = c.getContext('2d', { willReadFrequently: true })!
  }
  glyph(ch: string, font: string): Glyph {
    const key = font + ch, had = this.map.get(key)
    if (had) return had
    const per = Math.floor(ATLAS_W / TILE_W), u = (this.n % per) * TILE_W, row = Math.floor(this.n / per)
    this.n++
    if (row >= this.rows) { this.rows = row + 1; const d = new Uint8Array(ATLAS_W * TILE_H * this.rows); d.set(this.data); this.data = d }
    const g = this.ctx, N = TILE_W * TILE_H
    g.clearRect(0, 0, TILE_W, TILE_H)
    g.font = font; g.textBaseline = 'middle'; g.fillStyle = '#fff'
    g.fillText(ch, PAD, TILE_H / 2)
    const px = g.getImageData(0, 0, TILE_W, TILE_H).data, out = new Float32Array(N), inn = new Float32Array(N), L = Math.max(TILE_W, TILE_H)
    for (let i = 0; i < N; i++) { const a = px[i * 4 + 3] / 255; out[i] = a >= 1 ? 0 : a <= 0 ? 1e20 : Math.max(0, 0.5 - a) ** 2; inn[i] = a >= 1 ? 1e20 : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2 }
    const d = new Float32Array(L), v = new Int16Array(L), z = new Float32Array(L + 1)
    for (const f of [out, inn]) { for (let x = 0; x < TILE_W; x++) edt(f, x, TILE_W, TILE_H, d, v, z); for (let y = 0; y < TILE_H; y++) edt(f, y * TILE_W, 1, TILE_W, d, v, z) }
    for (let y = 0; y < TILE_H; y++) for (let x = 0; x < TILE_W; x++) {
      const i = y * TILE_W + x, dist = Math.sqrt(inn[i]) - Math.sqrt(out[i])
      this.data[(row * TILE_H + y) * ATLAS_W + u + x] = Math.max(0, Math.min(255, Math.round(255 * (0.5 + dist / (2 * SPREAD)))))
    }
    const made = { u, v: row * TILE_H }
    this.map.set(key, made)
    this.dirty = true
    return made
  }
  /** строка: буквы и их места в долях высоты; ширина с разрядкой */
  line(l: MapName, shown: string): Line {
    const font = fontOf(l, BASE), key = `${font}|${l.spacing ?? 0}|${shown}`, had = this.lines.get(key)
    if (had) return had
    const m = this.meter, glyphs: Glyph[] = [], at: number[] = []
    m.font = font
    ;[...shown].forEach((ch, i, all) => {
      if (ch.trim()) { glyphs.push(this.glyph(ch, font)); at.push(m.measureText(all.slice(0, i + 1).join('')).width / BASE - m.measureText(ch).width / BASE + i * (l.spacing ?? 0)) }
    })
    const made = { glyphs, at, w: m.measureText(shown).width / BASE + (l.spacing ?? 0) * Math.max(0, shown.length - 1) }
    this.lines.set(key, made)
    return made
  }
}
let letters: Letters | null = null

const VERT = `#version 300 es
in vec2 aQuad;
in vec4 aAt;      // точка надписи; место буквы вдоль строки; высота букв (единицы карты)
in vec4 aTurn;    // cos, sin; окно масштабов
in vec2 aTile;
in vec4 aColor;
uniform vec4 uView;   // лево, верх, точек холста на единицу карты, единиц масштаба
uniform vec2 uSize;
uniform vec2 uAtlas;
out vec2 vUv;
out vec4 vColor;
out float vPx;
void main() {
  float on = smoothstep(0.0, 1.0, log(uView.w / aTurn.z) / 0.28) * smoothstep(0.0, 1.0, log(aTurn.w / uView.w) / 0.4);
  if (on < 0.01) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  vec2 em = vec2(aAt.z + (aQuad.x * ${TILE_W}.0 - ${PAD}.0) / ${BASE}.0, (aQuad.y - 0.5) * ${TILE_H}.0 / ${BASE}.0) * aAt.w;
  vec2 p = (aAt.xy - uView.xy + vec2(em.x * aTurn.x - em.y * aTurn.y, em.x * aTurn.y + em.y * aTurn.x)) * uView.z;
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
  vUv = (aTile + aQuad * vec2(${TILE_W}.0, ${TILE_H}.0)) / uAtlas;
  vColor = vec4(aColor.rgb, aColor.a * on);
  vPx = aAt.w * uView.z;
}`
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vColor;
in float vPx;
uniform sampler2D uTex;
uniform float uBack;
out vec4 outColor;
void main() {
  float em = (texture(uTex, vUv).r - 0.5) * ${(2 * SPREAD) / BASE}, px = em * vPx;
  if (uBack > 0.5) {
    float line = clamp(px + vPx * 0.045 + 1.1, 0.0, 1.0) * 0.62, halo = smoothstep(-0.17, 0.0, em) * 0.55;
    outColor = vec4(0.03, 0.024, 0.014, 1.0) * max(line, halo) * vColor.a;
  } else {
    float a = clamp(px + 0.5 + 0.22 * smoothstep(26.0, 11.0, vPx), 0.0, 1.0) * vColor.a;
    outColor = vec4(vColor.rgb * a, a);
  }
}`
const FLOATS = 14

/** Все названия мира лежат в памяти видеокарты; кадр — два вызова: тень и буквы */
export const NamesLayer = (LiveLayer as any).extend({
  options: { maxDpr: 2, className: 'text-canvas' },
  initialize(this: any, options?: L.LayerOptions) {
    L.setOptions(this, options)
    this._sets = new Map<string, MapName[]>()
    this._count = 0
  },
  _start(this: any, c: HTMLCanvasElement) {
    const gl = (this._gl = c.getContext('webgl2', { premultipliedAlpha: true, antialias: false })) as WebGL2RenderingContext | null
    if (!gl) throw new Error('WebGL2 недоступен')
    const prog = gl.createProgram()!
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      gl.attachShader(prog, s)
    }
    gl.linkProgram(prog)
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    const q = gl.getAttribLocation(prog, 'aQuad')
    gl.enableVertexAttribArray(q)
    gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0)
    this._buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this._buf)
    for (const [name, n, off] of [['aAt', 4, 0], ['aTurn', 4, 4], ['aTile', 2, 8], ['aColor', 4, 10]] as const) {
      const at = gl.getAttribLocation(prog, name)
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, n, gl.FLOAT, false, FLOATS * 4, off * 4)
      gl.vertexAttribDivisor(at, 1)
    }
    this._u = Object.fromEntries(['uView', 'uSize', 'uAtlas', 'uBack'].map((n) => [n, gl.getUniformLocation(prog, n)]))
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    if (letters) letters.dirty = true
    // буквы рисуем только своим шрифтом: ждём, пока он загрузится
    const go = (): void => { if (this._gl) { this._ready = true; this._lay() } }
    void Promise.all([`600 20px ${FONT.serif}`, `italic 600 20px ${FONT.serif}`, `600 20px ${FONT.sc}`].map((f) => document.fonts.load(f, 'Лора Az'))).then(go, go)
  },
  _stop(this: any) {
    this._gl?.getExtension('WEBGL_lose_context')?.loseContext()
    this._gl = null
    this._ready = false
  },
  /** Набор надписей одного рода; пустой список его убирает */
  setNames(this: any, set: string, names: MapName[]) {
    this._sets.set(set, names)
    if (this._wait) return
    this._wait = true
    queueMicrotask(() => { this._wait = false; this._lay() })
  },
  _lay(this: any) {
    const gl = this._gl as WebGL2RenderingContext | null
    if (!gl || !this._ready) return
    const abc = (letters ??= new Letters())
    const laid = layNames([...this._sets.values()].flat(), (l, shown) => abc.line(l, shown).w * l.size)
    const out: number[] = []
    // важные рисуются последними, поверх остальных
    for (const l of laid.reverse()) {
      const row = abc.line(l, l.shown), rgb = parseInt(l.color.slice(1), 16)
      row.glyphs.forEach((g, i) => out.push(l.x, l.y, row.at[i] - row.w / 2, l.size, l.cos, l.sin, l.a, l.b, g.u, g.v, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, l.opacity ?? 0.96))
    }
    this._count = out.length / FLOATS
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW)
    if (abc.dirty) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, ATLAS_W, abc.rows * TILE_H, 0, gl.RED, gl.UNSIGNED_BYTE, abc.data)
      gl.generateMipmap(gl.TEXTURE_2D)
      abc.dirty = false
    }
    this.redraw()
  },
  _paint(this: any, c: HTMLCanvasElement, v: LiveView) {
    const gl = this._gl as WebGL2RenderingContext | null
    if (!gl) return
    gl.viewport(0, 0, c.width, c.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!this._count) return
    gl.uniform4f(this._u.uView, v.left, v.top, v.scale * v.dpr, v.scale)
    gl.uniform2f(this._u.uSize, c.width, c.height)
    gl.uniform2f(this._u.uAtlas, ATLAS_W, (letters?.rows ?? 1) * TILE_H)
    for (const back of [1, 0]) {
      gl.uniform1f(this._u.uBack, back)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this._count)
    }
  }
}) as unknown as new (options?: L.LayerOptions) => L.Layer & { setNames: (set: string, names: MapName[]) => void }

const GEO: Record<string, Partial<MapName>> = {
  sea: { color: '#a9d7ea', italic: true, spacing: 0.35 },
  river: { color: '#9fd3ee', italic: true, spacing: 0.08 },
  mountain: { color: '#e4cfa9', font: 'sc', caps: true, spacing: 0.3 },
  forest: { color: '#bfdc9c', italic: true, spacing: 0.18 },
  desert: { color: '#f0d595', italic: true, spacing: 0.18 },
  region: { color: '#efe3c4', font: 'sc', caps: true, spacing: 0.25, opacity: 0.8 },
  continent: { color: '#f3e7c8', font: 'sc', caps: true, spacing: 0.6 }
}
export const geoName = (l: { id: string; x: number; y: number; text: string; size: number; angle: number; kind: string }): MapName =>
  ({ color: '#efe3c4', opacity: 0.88, ...GEO[l.kind], id: 'geo:' + l.id, x: l.x, y: l.y, text: l.text, size: l.size * (l.kind === 'river' ? 0.9 : 1), angle: l.angle, from: 6.5, to: 120, rank: l.kind === 'sea' ? 1.5 : 2.5 })

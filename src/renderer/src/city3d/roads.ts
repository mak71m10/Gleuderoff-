type Point = [number, number]
interface Road { r: Point[]; w: number }

/** Сводит концы осей и присоединяет ветви к ближайшему участку в пределах метра. */
export function joinRoads(roads: Road[]): Road[] {
  const result = roads.filter(({ r, w }) => r.length >= 2 && w > 0).map(({ r, w }) => ({ r: [...r], w }))
  const ends = result.flatMap(({ r }) => [{ r, i: 0 }, { r, i: r.length - 1 }])
  const anchors = new Map<string, Point[]>()
  const shared = new Set<Point>()
  for (const { r, i } of ends) {
    const p = r[i], x = Math.floor(p[0]), z = Math.floor(p[1])
    let best: Point | undefined, distance = 1
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const q of anchors.get(`${x + dx}:${z + dz}`) ?? []) {
        const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2
        if (d <= distance && q !== r[i === 0 ? r.length - 1 : 0]) { best = q; distance = d }
      }
    }
    if (best) {
      r[i] = best
      shared.add(best)
    } else {
      const key = `${x}:${z}`
      const bucket = anchors.get(key) ?? []
      bucket.push(p)
      anchors.set(key, bucket)
    }
  }
  const segments = result.flatMap(({ r }) => r.slice(1).map((b, i) => ({ r, a: r[i], b })))
  for (const { r, i } of ends) {
    const p = r[i]
    if (shared.has(p)) continue
    let best = p, distance = 1
    for (const { r: other, a, b } of segments) {
      if (other === r || p[0] < Math.min(a[0], b[0]) - 1 || p[0] > Math.max(a[0], b[0]) + 1 ||
          p[1] < Math.min(a[1], b[1]) - 1 || p[1] > Math.max(a[1], b[1]) + 1) continue
      const dx = b[0] - a[0], dz = b[1] - a[1]
      const len = dx * dx + dz * dz
      if (!len) continue
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len))
      const x = a[0] + t * dx, z = a[1] + t * dz
      const d = (p[0] - x) ** 2 + (p[1] - z) ** 2
      if (d < distance) { best = [x, z]; distance = d }
    }
    r[i] = best
  }
  return result
}

/** Капсулы одного направления обхода объединяются при заливке по правилу nonzero. */
export function roadSurface(roads: Road[], extra = 0): Path2D {
  const path = new Path2D()
  for (const { r, w } of roads) {
    const radius = w / 2 + extra
    for (let i = 1; i < r.length; i++) {
      const [x, z] = r[i - 1], [xx, zz] = r[i]
      if (x === xx && z === zz) continue
      const a = Math.atan2(zz - z, xx - x)
      path.moveTo(x + Math.sin(a) * radius, z - Math.cos(a) * radius)
      path.arc(xx, zz, radius, a - Math.PI / 2, a + Math.PI / 2)
      path.arc(x, z, radius, a + Math.PI / 2, a + 3 * Math.PI / 2)
      path.closePath()
    }
  }
  return path
}

interface RoadPalette {
  grass: string
  dirt: string
  pave: string
  stone: string
}

type Paving = 'cobble' | 'slabs' | 'brick' | 'wood'

const TILE = 512, METRES = 5.12
/** Четыре кладки в одном рисунке: R — булыжник, G — плиты, B — кирпич «ёлочкой» (или доски), A — брусчатка веером */
function pavingTiles(third: 'brick' | 'wood'): Uint8Array {
  const out = new Uint8Array(TILE * TILE * 4)
  const layer = (channel: number, draw: (g: CanvasRenderingContext2D) => void): void => {
    const c = document.createElement('canvas')
    c.width = c.height = TILE
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.fillStyle = '#3c3c3c'
    g.fillRect(0, 0, TILE, TILE)
    // рисунок повторяется без шва: каждый камень кладём и со сдвигом на плитку
    for (const x of [-TILE, 0, TILE]) for (const y of [-TILE, 0, TILE]) { g.save(); g.translate(x, y); draw(g); g.restore() }
    const d = g.getImageData(0, 0, TILE, TILE).data
    for (let i = 0; i < TILE * TILE; i++) out[i * 4 + channel] = d[i * 4]
  }
  const noise = (n: number): number => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v) }
  const stone = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, round: number, turn: number, id: number): void => {
    const v = 108 + Math.round(noise(id) * 46)
    g.save(); g.translate(x, y); g.rotate(turn)
    const shine = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2)
    shine.addColorStop(0, `rgb(${v + 30},${v + 30},${v + 30})`); shine.addColorStop(0.45, `rgb(${v},${v},${v})`); shine.addColorStop(1, `rgb(${v - 32},${v - 32},${v - 32})`)
    g.fillStyle = shine
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, round); g.fill()
    g.restore()
  }
  layer(0, (g) => { const n = 26, d = TILE / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const id = j * 97 + i; stone(g, (i + (j % 2) * 0.5 + (noise(id) - 0.5) * 0.22) * d, (j + 0.5 + (noise(id + 9) - 0.5) * 0.22) * d, d * (0.8 + noise(id + 3) * 0.14), d * (0.78 + noise(id + 5) * 0.14), d * 0.36, (noise(id + 7) - 0.5) * 0.5, id) } })
  layer(1, (g) => { const rows = 6, h = TILE / rows; for (let j = 0; j < rows; j++) { const cuts = [0, 0.2 + noise(j) * 0.08, 0.46 + noise(j + 20) * 0.08, 0.72 + noise(j + 40) * 0.08, 1]; for (let i = 0; i < 4; i++) { const w = (cuts[i + 1] - cuts[i]) * TILE; stone(g, (cuts[i] + noise(j + 60)) * TILE + w / 2, (j + 0.5) * h, w - 5, h - 5, 4, 0, j * 31 + i) } } })
  if (third === 'wood') layer(2, (g) => { const n = 14, h = TILE / n; for (let j = 0; j < n; j++) for (let i = 0; i < 2; i++) stone(g, (i + 0.5 + noise(j)) * TILE / 2, (j + 0.5) * h, TILE / 2 - 4, h - 3, 1, 0, j * 7 + i) })
  else layer(2, (g) => { const u = TILE / 16; for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const q = (i - j + 16) % 4; if (q === 0) stone(g, (i + 1) * u, (j + 0.5) * u, u * 2 - 3, u - 3, 2, 0, j * 19 + i); if (q === 3) stone(g, (i + 0.5) * u, (j + 1) * u, u - 3, u * 2 - 3, 2, 0, j * 23 + i + 400) } })
  // веер: дуги мелких кубиков, ряд за рядом
  layer(3, (g) => { const S = TILE / 4, bed = (cx: number, cy: number, id: number): void => { g.save(); g.beginPath(); g.moveTo(cx - S / 2, cy + S / 2); g.arc(cx, cy + S / 2, S / 2, Math.PI, 0); g.arc(cx + S / 2, cy + S, S / 2, -Math.PI / 2, Math.PI, true); g.arc(cx - S / 2, cy + S, S / 2, 0, -Math.PI / 2, true); g.closePath(); g.clip(); g.fillStyle = '#3c3c3c'; g.fillRect(cx - S, cy - S, S * 2, S * 2); for (let k = 0; k < 9; k++) { const r = S * (0.055 + k * 0.111), n = Math.max(3, Math.round((r * Math.PI) / 13.5)); for (let i = 0; i <= n; i++) { const a = Math.PI + ((i + (k % 2) * 0.5) / n) * Math.PI; stone(g, cx + Math.cos(a) * r, cy + S + Math.sin(a) * r, 12.5, 12.2, 3.2, a + Math.PI / 2, id * 71 + k * 13 + i) } } g.restore() }; for (let j = -1; j < 9; j++) for (let i = -1; i < 5; i++) bed((i + (j % 2 ? 0.5 : 0)) * S, (j * S) / 2, ((j + 8) % 8) * 5 + ((i + 4) % 4)) })
  return out
}
interface PavingPlan { size: Point; quays: Road[]; wards: Point[][]; mobile: boolean }

export function paintRoads(
  g: CanvasRenderingContext2D,
  roads: Road[],
  squares: Point[][],
  style: string,
  rural: boolean,
  palette: RoadPalette,
  tint: (a: string, b: string, t: number) => string,
  paving?: string,
  plan: PavingPlan = { size: [1, 1], quays: [], wards: [], mobile: true },
) {
  const materials: Record<string, Paving> = { 'каменные плиты': 'slabs', 'кирпич': 'brick', 'доски': 'wood', 'булыжник': 'cobble' }
  const material: Paving = materials[paving ?? ''] ?? (['dzan', 'odzukava', 'dwarf', 'deep', 'jaka', 'yatagan', 'ofir', 'veka'].includes(style) ? 'slabs'
    : ['lyria', 'noronado', 'noks', 'south', 'kaya'].includes(style) ? 'brick' : 'cobble')
  const dirt = rural || paving === 'утоптанный грунт'
  const color = dirt ? tint(palette.dirt, '#594434', 0.18)
    : tint(palette.pave, material === 'brick' ? '#9a523a' : material === 'wood' ? '#795434' : '#695b4e', material === 'brick' || material === 'wood' ? 0.55 : 0.19)

  const squareInk = new Path2D()
  for (const ring of squares) {
    if (ring.length < 3) continue
    squareInk.moveTo(...ring[0])
    for (const p of ring.slice(1)) squareInk.lineTo(...p)
    squareInk.closePath()
  }
  const roadInk = roadSurface(roads), quayInk = roadSurface(dirt ? [] : plan.quays)
  const main = roads.filter(({ w }) => w >= 5)
  // мостят только в городе; за стеной дорога — утоптанная земля с колеями и травой посередине
  const wall = new Path2D(), beyond = new Path2D(), walled = !dirt && plan.wards.length > 0
  if (walled) { beyond.rect(-9e3, -9e3, 3e4, 3e4); for (const r of plan.wards) for (const path of [wall, beyond]) { path.moveTo(...r[0]); for (const p of r.slice(1)) path.lineTo(...p); path.closePath() } }
  // Общая маска полотна перекрывает бордюр на пересечениях и въездах на площади.
  // двор за домом и обочина в городе — утоптанная земля с редким камнем
  if (walled) { g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.2; g.fill(wall); g.restore() }
  g.fillStyle = tint(color, walled ? palette.dirt : palette.grass, 0.46)
  g.fill(roadSurface(roads, 0.52))
  g.fillStyle = tint(color, palette.stone, 0.3)
  g.fill(quayInk)
  if (!dirt && main.length) {
    g.fillStyle = tint(palette.stone, '#d4c6ae', 0.36)
    g.fill(roadSurface(main, 0.24))
  }
  g.fillStyle = color
  g.fill(roadInk)
  // переулки темнее и грязнее, площади светлее: их чаще метут и перестилают
  if (!dirt) { g.fillStyle = tint(color, palette.dirt, 0.42); g.fill(roadSurface(roads.filter(({ w }) => w < 3.6))); g.fillStyle = color; g.fill(roadSurface(roads.filter(({ w }) => w >= 3.6))); g.fillStyle = tint(color, '#efe3cb', 0.3) }
  g.fill(squareInk, 'evenodd')

  if (walled) {
    g.save()
    g.clip(beyond, 'evenodd')
    g.globalAlpha = 0.55
    g.fillStyle = tint(palette.dirt, palette.grass, 0.6)
    g.fill(roadSurface(roads, 1.3))
    g.globalAlpha = 1
    g.fillStyle = tint(palette.dirt, '#7a5d3e', 0.22)
    g.fill(roadInk)
    g.restore()
  }
  if ((dirt || walled) && roads.length) {
    g.save()
    if (walled) g.clip(beyond, 'evenodd')
    g.clip(roadInk)
    g.strokeStyle = walled ? tint(palette.dirt, '#4a3826', 0.5) : tint(color, '#514433', 0.35)
    g.lineWidth = walled ? 0.42 : 0.27
    const ruts = new Path2D()
    for (const { r, w } of roads) {
      if (w < 2.4) continue
      for (const side of [-0.74, 0.74]) {
        for (let i = 0; i < r.length; i++) {
          const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)]
          const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz) || 1
          const x = r[i][0] - dz * side / length, z = r[i][1] + dx * side / length
          if (i === 0) ruts.moveTo(x, z)
          else ruts.lineTo(x, z)
        }
      }
    }
    g.stroke(ruts)
    g.restore()
  }
  // В альфе непрозрачной карты земли храним маску. Сама кладка не зависит
  // от размера города и лимита разрешения карты на телефоне.
  if (!dirt) {
    g.save()
    if (walled) g.clip(wall)
    g.globalCompositeOperation = 'destination-out'
    g.globalAlpha = 0.5
    g.fill(roadInk)
    g.fill(squareInk, 'evenodd')
    g.fill(quayInk)
    g.restore()
  }

  type Shader = { uniforms: Record<string, unknown>; fragmentShader: string; vertexShader: string }
  return (three: typeof import('three'), disposable: { dispose(): void }[], land: (sh: Shader) => void) => {
    if (dirt) return land
    const tile = new three.DataTexture(pavingTiles(material === 'wood' ? 'wood' : 'brick'), TILE, TILE, three.RGBAFormat)
    tile.wrapS = tile.wrapT = three.RepeatWrapping
    tile.magFilter = three.LinearFilter
    tile.minFilter = three.LinearMipmapLinearFilter
    tile.generateMipmaps = true
    tile.anisotropy = plan.mobile ? 4 : 8
    tile.needsUpdate = true
    // где какая кладка: R — плиты, G — кирпич или доски, B — веер; ничего — булыжник
    const kinds = document.createElement('canvas'), k = Math.min(plan.mobile ? 1 : 2.4, (plan.mobile ? 1024 : 2048) / Math.max(...plan.size))
    kinds.width = Math.max(2, Math.round(plan.size[0] * k)); kinds.height = Math.max(2, Math.round(plan.size[1] * k))
    const m = kinds.getContext('2d')!, own = { cobble: '#000', slabs: '#f00', brick: '#0f0', wood: '#0f0' }[material]
    m.fillStyle = own
    m.fillRect(0, 0, kinds.width, kinds.height)
    m.scale(k, k)
    // главные улицы — веером, у набережных и площадей — плиты; город со своим мощением сохраняет его в переулках
    if (material === 'cobble' || material === 'brick') { m.fillStyle = '#00f'; m.fill(roadSurface(main)) }
    if (material !== 'wood') { m.fillStyle = material === 'slabs' ? '#00f' : '#f00'; m.fill(quayInk); m.fill(squareInk, 'evenodd') }
    if (material === 'slabs') { m.fillStyle = '#000'; m.fill(roadSurface(roads.filter(({ w }) => w < 3.6))) }
    const map = new three.CanvasTexture(kinds)
    map.anisotropy = 2
    disposable.push(tile, map)
    return (sh: Shader) => {
      land(sh)
      sh.uniforms.uPaving = { value: tile }
      sh.uniforms.uKinds = { value: map }
      sh.uniforms.uPlan = { value: new three.Vector2(...plan.size) }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uPaving, uKinds; uniform vec2 uPlan;\n')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float laid = clamp(2.0 - 2.0 * diffuseColor.a, 0.0, 1.0);
          if (laid > 0.0) {
            vec3 kind = texture2D(uKinds, vec2(vGr.x / uPlan.x, 1.0 - vGr.y / uPlan.y)).rgb;
            vec4 mixK = vec4(max(0.0, 1.0 - kind.r - kind.g - kind.b), kind);
            vec4 lay = texture2D(uPaving, vGr / ${METRES});
            float stone = dot(lay, mixK) / max(0.001, dot(mixK, vec4(1.0)));
            // стёртая середина, сырые пятна и камень из разных карьеров
            float wear = texture2D(uGrain, vGr * 0.021).r - 0.5, hue = texture2D(uGrain, vGr * 0.13 + 0.2).r - 0.5;
            vec3 cut = vec3(stone * 2.0) * (1.0 + wear * 0.34) * (1.0 + hue * vec3(0.3, 0.08, -0.22));
            cut = mix(vec3(0.44, 0.47, 0.36), cut, smoothstep(0.2, 0.36, stone));
            diffuseColor.rgb *= mix(vec3(1.0), cut, laid);
          }
          diffuseColor.a = 1.0;`)
        .replace('#define LAID 0.0', '#define LAID laid').replace('#define STONE(p) 0.0', `float paveRise(vec2 p) { vec3 k = texture2D(uKinds, vec2(p.x / uPlan.x, 1.0 - p.y / uPlan.y)).rgb; vec4 m = vec4(max(0.0, 1.0 - k.r - k.g - k.b), k); return smoothstep(0.12, 0.42, dot(texture2D(uPaving, p / ${METRES}), m) / max(0.001, dot(m, vec4(1.0)))); }\n#define STONE(p) paveRise(p)`)
    }
  }
}

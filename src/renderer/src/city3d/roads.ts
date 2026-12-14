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

function pavingTile(material: Paving): HTMLCanvasElement {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 192
  const g = tile.getContext('2d')!
  const columns = material === 'wood' ? 2 : material === 'slabs' ? 5 : 12
  const rows = material === 'slabs' ? 6 : material === 'brick' ? 18 : 12
  const dx = tile.width / columns, dy = tile.height / rows
  const joint = material === 'slabs' ? 3 : 2
  g.fillStyle = '#494949'
  g.fillRect(0, 0, tile.width, tile.height)
  for (let row = 0; row < rows; row++) for (let col = -1; col < columns; col++) {
    const n = (row * 211 + ((col + columns) % columns) * 67) % 17
    const x = (col + (row % 2) * 0.5) * dx
    const y = row * dy
    const light = 112 + n * 2
    g.fillStyle = 'rgb(' + [light, light, light].join(',') + ')'
    if (material === 'cobble') {
      g.beginPath()
      g.roundRect(x + joint / 2, y + joint / 2, dx - joint, dy - joint, dx * 0.31)
      g.fill()
      g.strokeStyle = 'rgba(255,255,255,.14)'
      g.stroke()
    } else {
      g.fillRect(x + joint / 2, y + joint / 2, dx - joint, dy - joint)
      g.fillStyle = 'rgba(255,255,255,.24)'
      g.fillRect(x + joint / 2, y + joint / 2, dx - joint, 1)
      if (material === 'wood') {
        g.fillStyle = '#505050'
        for (const end of [4, dx - 5]) g.fillRect(x + end, y + 6, 2, 2)
      }
    }
  }
  return tile
}

export function paintRoads(
  g: CanvasRenderingContext2D,
  roads: Road[],
  squares: Point[][],
  style: string,
  rural: boolean,
  palette: RoadPalette,
  tint: (a: string, b: string, t: number) => string,
  paving?: string,
) {
  const materials: Record<string, Paving> = { 'каменные плиты': 'slabs', 'кирпич': 'brick', 'доски': 'wood', 'булыжник': 'cobble' }
  const material: Paving = materials[paving ?? ''] ?? (['dzan', 'odzukava', 'dwarf', 'deep', 'jaka', 'yatagan', 'ofir', 'veka'].includes(style) ? 'slabs'
    : ['lyria', 'noronado', 'noks', 'south', 'kaya'].includes(style) ? 'brick' : 'cobble')
  const dirt = rural || paving === 'утоптанный грунт'
  const color = dirt ? tint(palette.dirt, '#594434', 0.18)
    : tint(palette.pave, material === 'brick' ? '#9a523a' : material === 'wood' ? '#795434' : '#695b4e', material === 'brick' || material === 'wood' ? 0.55 : 0.19)
  const metres = material === 'slabs' ? 3.6 : material === 'brick' ? 3 : material === 'wood' ? 4 : 3.84

  const squareInk = new Path2D()
  for (const ring of squares) {
    if (ring.length < 3) continue
    squareInk.moveTo(...ring[0])
    for (const p of ring.slice(1)) squareInk.lineTo(...p)
    squareInk.closePath()
  }
  const roadInk = roadSurface(roads)
  const main = roads.filter(({ w }) => w >= 5)
  // Общая маска полотна перекрывает бордюр на пересечениях и въездах на площади.
  g.fillStyle = tint(color, palette.grass, 0.46)
  g.fill(roadSurface(roads, 0.52))
  if (!dirt && main.length) {
    g.fillStyle = tint(palette.stone, '#d4c6ae', 0.36)
    g.fill(roadSurface(main, 0.24))
  }
  g.fillStyle = color
  g.fill(roadInk)
  g.fill(squareInk, 'evenodd')

  if (dirt && roads.length) {
    g.save()
    g.clip(roadInk)
    g.strokeStyle = tint(color, '#514433', 0.35)
    g.lineWidth = 0.27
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
    g.globalCompositeOperation = 'destination-out'
    g.globalAlpha = 0.5
    g.fill(roadInk)
    g.fill(squareInk, 'evenodd')
    g.restore()
  }

  type Shader = { uniforms: Record<string, unknown>; fragmentShader: string; vertexShader: string }
  return (three: typeof import('three'), disposable: { dispose(): void }[], land: (sh: Shader) => void) => {
    if (dirt) return land
    const tile = new three.CanvasTexture(pavingTile(material))
    tile.wrapS = tile.wrapT = three.RepeatWrapping
    tile.anisotropy = 4
    disposable.push(tile)
    return (sh: Shader) => {
      land(sh)
      sh.uniforms.uPaving = { value: tile }
      sh.uniforms.uPavingMetres = { value: metres }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uPaving; uniform float uPavingMetres;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          float stone = texture2D(uPaving, vGr / uPavingMetres).r;
          diffuseColor.rgb *= mix(1.0, stone * 2.0, clamp(2.0 - 2.0 * diffuseColor.a, 0.0, 1.0));
          diffuseColor.a = 1.0;`)
    }
  }
}

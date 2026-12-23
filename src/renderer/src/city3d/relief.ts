import type { Bucket } from '../city3d'

type P = [number, number]
type Field = (x: number, z: number) => number
type Route = { r: P[]; w: number }

const ramp = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Расстояния в метрах. Узлы у узких рек расположены чаще, чем за рамкой плана.
function distances(xs: number[], zs: number[], mask: Field): Float32Array {
  const w = xs.length, h = zs.length
  const d = new Float32Array(w * h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
    d[j * w + i] = mask(xs[i], zs[j]) > .12 ? 0 : Infinity
  for (const step of [1, -1]) {
    for (let j = step > 0 ? 0 : h - 1; j >= 0 && j < h; j += step) {
      const dz = Math.abs(zs[j] - zs[j - step])
      for (let i = step > 0 ? 0 : w - 1; i >= 0 && i < w; i += step) {
        const q = j * w + i, prev = q - step * w
        if (!d[q]) continue
        const dx = Math.abs(xs[i] - xs[i - step])
        if (dx) d[q] = Math.min(d[q], d[q - step] + dx)
        if (!dz) continue
        d[q] = Math.min(d[q], d[prev] + dz)
        if (dx) d[q] = Math.min(d[q], d[prev - step] + Math.sqrt(dx * dx + dz * dz))
        const next = xs[i + step] - xs[i]
        if (next) d[q] = Math.min(d[q], d[prev + step] + Math.sqrt(next * next + dz * dz))
      }
    }
  }
  return d
}

interface Slope {
  xs: number[]; zs: number[]; heights: Float32Array
  center: P; radius: number; rocky: boolean; margin: number
  noise: Field; world: Field; occupied: Field; water?: Field
}

/** Ступени под городом идут поперёк уклона мировой карты. Вне застройки —
 * рассечённые гребни. Русло, настилы и дальняя кромка остаются на прежней отметке. */
export function shapeSlope({ xs, zs, heights, center: [cx, cz], radius, rocky, margin, noise, world, occupied, water }: Slope): void {
  const clear = distances(xs, zs, occupied)
  const shore = water && distances(xs, zs, water)
  const dx = world(cx + 150, cz) - world(cx - 150, cz)
  const dz = world(cx, cz + 150) - world(cx, cz - 150)
  const angle = Math.hypot(dx, dz) > .25 ? Math.atan2(dz, dx) : 3.6
  const ux = Math.cos(angle), uz = Math.sin(angle)
  const span = Math.max(85, Math.min(320, radius))
  const grade = rocky ? .135 : .065
  const step = rocky ? 7 : 4
  for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) {
    const q = j * xs.length + i, x = xs[i], z = zs[j]
    const edge = Math.min(x - xs[0], z - zs[0], xs[xs.length - 1] - x, zs[zs.length - 1] - z)
    const blend = ramp(0, margin * .62, edge)
    if (!blend || heights[q] < .4 || shore?.[q] === 0) continue
    const u = (x - cx) * ux + (z - cz) * uz
    const v = (z - cz) * ux - (x - cx) * uz
    const bend = noise(x / 113, z / 113) - .5
    const rise = (span * 1.18 + u + bend * 29) * grade
    const terrace = rise - Math.sin(rise * 2 * Math.PI / step) * step * (rocky ? .105 : .065)
    const free = ramp(5, rocky ? 88 : 120, clear[q])
    let land = 1 + Math.max(0, terrace) + Math.min(10, Math.max(0, heights[q] - 1)) * .28
    if (rocky) {
      const seam = v + 48 * bend + 15 * Math.sin(u / 51)
      const gully = 1 - ramp(3, 43, Math.abs(seam + span * .74))
      const ridge = 1 - Math.abs(2 * noise(u / 137 + 17, seam / 85) - 1)
      const spur = 1 - Math.abs(2 * noise(x / 48, z / 48 + 11) - 1)
      const crags = (ridge * ridge * 79 + spur * 23 + noise(x / 17, z / 17) * 9) * (.66 + ramp(-70, 180, u))
      land += free * (crags * (1 - gully) - 31 * gully - 14)
    } else land += free * (bend * 19 + 7)
    // У реки получаются два склона с поймой. Улицы подходят к мостам полого.
    if (shore) land = Math.min(land, 1 + Math.max(0, shore[q] - 5) * (grade * 1.45 + free * (rocky ? .96 : .16)))
    heights[q] += (Math.max(.7, land) - heights[q]) * blend
  }
}

/** Каменные подпорные стенки на низовой стороне дороги. Блоки попадают в
 * существующие куски города, отдельного материала и отрисовки в кадре нет. */
export function retainingWalls(roads: Route[], height: Field, grid: Field, paved: Field,
  solid: (x: number, z: number) => Bucket, stone: string): void {
  for (const { r, w } of roads) for (let i = 1; i < r.length; i++) {
    const [x, z] = r[i - 1], dx = r[i][0] - x, dz = r[i][1] - z
    const len = Math.hypot(dx, dz)
    if (len < 2) continue
    const ux = dx / len, uz = dz / len, n = Math.ceil(len / 3), step = len / n
    const rot = Math.atan2(dz, dx)
    for (const side of [-1, 1]) for (let j = 0; j < n; j++) {
      const d = (j + .5) * step, a = x + d * ux, b = z + d * uz
      const nx = -uz * side, nz = ux * side, offset = w * .5 + .55
      const px = a + nx * offset, pz = b + nz * offset
      const top = height(a, b), foot = height(px, pz)
      if (top - foot < .48 || foot < .35 || grid(px, pz) || paved(px + nx, pz + nz) > .3) continue
      if ([-.5, .5].some(t => grid(px + ux * step * t, pz + uz * step * t))) continue
      const low = Math.min(foot, height(px - ux * step / 2, pz - uz * step / 2), height(px + ux * step / 2, pz + uz * step / 2)) - .45
      const bucket = solid(px, pz)
      bucket.box(px, low, pz, step, top - low, .76, stone, rot)
      bucket.box(px, top, pz, step - .04, .16, .91, '#b7ac95', rot)
    }
  }
}

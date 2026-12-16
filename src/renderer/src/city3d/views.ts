import type { PerspectiveCamera, Vector3 } from 'three'

type Point = [number, number]
type Sample = (x: number, z: number) => number
type Route = { r: Point[] }

/** Смотрим от воды на крыши или вдоль склона к цитадели. */
export function frameCity(cam: PerspectiveCamera, target: Vector3, center: Point, radius: number,
  piers: Route[], bridges: Route[], keep: Point | null, ground: Sample): void {
  const [x, z] = center
  const piersWithEnds = piers.filter(q => q.r.length > 1)
  const pier = piersWithEnds[Math.floor(piersWithEnds.length / 2)]?.r
  const crossing = bridges[0]?.r
  let angle = .62
  if (pier) {
    const end = pier[pier.length - 1]
    angle = Math.atan2(end[1] - z, end[0] - x) + .36
  } else if (crossing?.length) {
    angle = Math.atan2(crossing[0][1] - z, crossing[0][0] - x) + .46
  } else if (keep) angle = Math.atan2(z - keep[1], x - keep[0]) + .54
  const tx = x + ((keep?.[0] ?? x) - x) * .14, tz = z + ((keep?.[1] ?? z) - z) * .14
  const distance = radius * 1.37 * Math.min(1.75, Math.max(1, 1.1 / cam.aspect))
  const px = tx + Math.cos(angle) * distance, pz = tz + Math.sin(angle) * distance
  target.set(tx, Math.max(0, ground(tx, tz)) + Math.min(radius * .05, 12), tz)
  cam.position.set(px, Math.max(ground(px, pz) + 32, target.y + Math.max(33, distance * .61)), pz)
}

/** Выбираем улицу с открытой серединой и фасадами сбоку. Учитываем уклон перед камерой. */
export function frameStreet(cam: PerspectiveCamera, grid: Sample, ground: Sample, square: Point): void {
  const { x, y, z } = cam.position
  let best = -Infinity
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24, dx = Math.sin(a), dz = Math.cos(a)
    let d = 1, frontage = 0
    for (; d <= 65; d++) {
      const px = x + dx * d, pz = z + dz * d, cell = grid(px, pz)
      if (cell !== 0 && cell !== -3) break
      if (d < 26 && d % 3 === 0) for (const w of [-8, 8]) {
        if (grid(px + dz * w, pz - dx * w) > 0) frontage++
      }
    }
    const score = Math.min(d, 40) + frontage * .95 + Math.min(d, 12) * .5
      - Math.min(8, Math.hypot(x + dx * 14 - square[0], z + dz * 14 - square[1]) * .18)
    if (score <= best) continue
    best = score
    const reach = Math.min(22, d)
    const rise = ground(x + dx * reach, z + dz * reach) - y + 1.68
    cam.rotation.set(Math.max(-.12, Math.min(.2, .055 + Math.atan2(rise, reach))), a + Math.PI, 0, 'YXZ')
  }
}

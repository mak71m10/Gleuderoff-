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

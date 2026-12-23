/**
 * Дорога от двери к двери идёт по осям улиц и может пересечь фонтан, памятник или прилавок посреди площади.
 * Такой кусок дороги отводится вбок по дуге. Начало и конец (сами двери) не трогаем.
 */
export function detour(path: Float32Array, blocked: (x: number, z: number) => boolean): Float32Array {
  const step = .6, pts: number[] = [], hit: boolean[] = [], keep: boolean[] = []
  let any = false
  for (let i = 0; i + 3 < path.length; i += 2) {
    const ax = path[i], az = path[i + 1], bx = path[i + 2], bz = path[i + 3]
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step))
    for (let k = 0; k < n; k++) {
      const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, h = blocked(x, z)
      pts.push(x, z); hit.push(h); keep.push(k === 0); any ||= h
    }
  }
  if (!any) return path
  pts.push(path[path.length - 2], path[path.length - 1]); hit.push(false); keep.push(true)
  const count = hit.length, dx = new Float32Array(count), dz = new Float32Array(count)
  for (let i = 1; i < count; i++) {
    if (!hit[i] || hit[i - 1]) continue
    let end = i
    while (end < count && hit[end]) end++
    if (end >= count - 1) break
    const a = i - 1, vx = pts[end * 2] - pts[a * 2], vz = pts[end * 2 + 1] - pts[a * 2 + 1], l = Math.hypot(vx, vz)
    if (l > .1) {
      const nx = -vz / l, nz = vx / l
      // отход начинается заранее, чтобы не было резкого поворота; вдоль самой помехи сдвиг постоянный
      const from = Math.max(0, a - 6), to = Math.min(count - 1, end + 6)
      const share = (j: number): number => {
        const u = j < a ? (j - from) / (a - from) : j > end ? (to - j) / (to - end) : 1
        return j === 0 || j === count - 1 ? 0 : u * u * (3 - 2 * u)
      }
      let side = 0, best = 13
      for (const s of [-1, 1]) for (let d = .8; d < best; d += .4) {
        let free = true
        for (let j = from; j <= to && free; j++) {
          // запас на ширину плеч и на то, что люди идут не строго по оси
          const w = d * share(j), side = hit[j] ? [-.5, 0, .5] : [0]
          for (const m of side) if (w && blocked(pts[j * 2] + nx * s * (w + m), pts[j * 2 + 1] + nz * s * (w + m))) free = false
        }
        if (free) { best = d; side = s; break }
      }
      if (side) for (let j = from; j <= to; j++) {
        const w = side * best * share(j)
        dx[j] = nx * w; dz[j] = nz * w; keep[j] = true
      }
    }
    i = end
  }
  const out: number[] = []
  for (let i = 0; i < count; i++) if (keep[i]) out.push(pts[i * 2] + dx[i], pts[i * 2 + 1] + dz[i])
  return new Float32Array(out)
}

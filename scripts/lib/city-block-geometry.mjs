export const hashStr = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0 }
export const rnd = (seed) => () => ((seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) >>> 0), seed / 4294967296)
export const TAU = Math.PI * 2
export const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)]
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k]
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
export const unit = (a, b) => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
export const norm = (a) => ((a % TAU) + TAU) % TAU
export const adiff = (a, b) => Math.abs(norm(a - b + Math.PI) - Math.PI)
export const ring = (pts) => [...pts, pts[0]]
export const centroid = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]
export const signedArea = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y }, 0) / 2
export const segDist = ([px, py], [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy) }
export const lineDist = (p, r) => { let d = Infinity; for (let i = 1; i < r.length; i++) d = Math.min(d, segDist(p, r[i - 1], r[i])); return d }
export const pip = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c } return c }
export const sat = (A, B) => {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], nx = b[1] - a[1], ny = a[0] - b[0]
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity
    for (const p of A) { const d = p[0] * nx + p[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d) }
    for (const p of B) { const d = p[0] * nx + p[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d) }
    if (a1 <= b0 || b1 <= a0) return false
  }
  return true
}
/** прямоугольник: центр, ось (ux,uy), длина L вдоль оси, ширина W поперёк */
export const rect = (cx, cy, ux, uy, L, W) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + ((a * L) / 2) * ux - ((b * W) / 2) * uy, cy + ((a * L) / 2) * uy + ((b * W) / 2) * ux])
/** контур, ужатый к середине на d метров: соседи с общей стеной не считаются пересечением */
export const shrink = (q, d) => { const c = centroid(q); return q.map((p) => { const l = dist(p, c) || 1, k = Math.max(0, l - d) / l; return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k] }) }
export const probes = (q) => { const out = [...q, centroid(q)]; for (let i = 0; i < q.length; i++) out.push(lerp(q[i], q[(i + 1) % q.length], 0.5)); return out }
export const pathAt = (r) => {
  const cum = [0]
  for (let i = 1; i < r.length; i++) cum.push(cum[i - 1] + dist(r[i], r[i - 1]))
  return {
    len: cum.at(-1), cum,
    at(s) {
      let i = 1
      while (i < r.length - 1 && cum[i] < s) i++
      const d = unit(r[i - 1], r[i])
      return { p: add(r[i - 1], d, s - cum[i - 1]), d }
    }
  }
}
/** луч из начала координат под углом a до границы многоугольника */
export const rayR = (poly, a) => {
  const c = Math.cos(a), s = Math.sin(a)
  let best = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1], den = c * ey - s * ex
    if (Math.abs(den) < 1e-9) continue
    const t = (p[0] * ey - p[1] * ex) / den, u = (p[0] * s - p[1] * c) / den
    if (t > 0 && u >= 0 && u <= 1) best = best ? Math.min(best, t) : t
  }
  return best
}

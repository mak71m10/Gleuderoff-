import type { Bucket } from '../city3d'

type Point = [number, number]
type Vertex = [number, number, number]
type Route = { r: Point[]; w: number }
type Sample = (x: number, z: number) => number
type Solid = (x: number, z: number) => Bucket

/** Продолжения выездов на земле за рамкой плана. Отсекаем берег и занятые места. */
export function countryside(roads: Route[], center: Point, w: number, h: number, margin: number, ground: Sample, grid: Sample) {
  const paths: Route[] = []
  const sites: { x: number; z: number; mill: boolean }[] = []
  const ends = roads.flatMap(({ r }) => r.length > 1 ? [r[0], r[r.length - 1]] : [])
  const gap = ([x, z]: Point): number => Math.min(x, w - x, z, h - z)
  for (const p of ends.sort((a, b) => gap(a) - gap(b))) {
    if (paths.length >= 4) break
    if (gap(p) > .16 * Math.min(w, h) || ground(...p) < .35) continue
    const a = Math.atan2(p[1] - center[1], p[0] - center[0])
    const dx = Math.cos(a), dz = Math.sin(a)
    if (paths.some(({ r }) => Math.hypot(r[0][0] - p[0], r[0][1] - p[1]) < 68)) continue
    const r = [p]
    for (let d = 3; d < margin * .89; d += 3) {
      const curve = 8 * Math.sin(d / 48) + 2.8 * Math.sin(d / 19)
      const x = p[0] + dx * d - dz * curve, z = p[1] + dz * d + dx * curve
      if (gap([x, z]) < -margin || ground(x, z) < .45 || grid(x, z) !== 0) break
      r.push([x, z])
    }
    if (r.length < 16) continue
    paths.push({ r, w: 4.4 })
    if (sites.length >= 6) continue
    for (const j of [9, 17, r.length - 8, r.length - 4, r.length - 1]) {
      if (!r[j]) continue
      const side = j % 2 ? 11 : -11
      const x = r[j][0] - dz * side, z = r[j][1] + dx * side, y = ground(x, z)
      if (sites.some(q => Math.hypot(x - q.x, z - q.z) < 14)) continue
      if (y < .8 || [-6, 0, 6].some(u => [-6, 0, 6].some(v =>
        grid(x + u, z + v) !== 0 || Math.abs(ground(x + u, z + v) - y) > 1.6))) continue
      sites.push({ x, z, mill: sites.length === 0 })
    }
  }
  return { paths, sites }
}

export function farms(sites: ReturnType<typeof countryside>['sites'], ground: Sample, solid: Solid, tile: string, stone: string): void {
  sites.forEach(({ x, z, mill }, i) => {
    const b = solid(x, z), y = ground(x, z)
    if (mill) {
      b.cyl(x, y - 2, z, 4.3, 14, 9, '#dbc9a6', 2.7)
      b.cyl(x, y + 12, z, 3.4, 4, 9, tile, 0)
      b.box(x, y, z + 3.83, 1.7, 3.2, .4, '#503b2b')
      b.box(x, y + 9.5, z + 4, .75, .75, 4, '#543825')
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + .58
        const tip = (d: number, u: number): Vertex => [x + Math.cos(a) * d - Math.sin(a) * u, y + 10 + Math.sin(a) * d + Math.cos(a) * u, z + 5.2]
        b.quad(tip(0, -.18), tip(9, -.18), tip(9, .18), tip(0, .18), '#61452e')
        b.quad(tip(2, .18), tip(8.7, .18), tip(8.7, 1.66), tip(2, .8), '#f3e4c4')
      }
    } else {
      b.box(x, y - 1.6, z, 7, 5.6, 5, stone)
      b.box(x, y, z + 2.52, 1.38, 2.4, .16, '#564230')
      for (const d of [-1, 1]) {
        b.quad([x-4,y+4,z+3*d], [x+4,y+4,z+3*d], [x+4,y+7,z], [x-4,y+7,z], tile)
        b.tri([x+3.5*d,y+4,z-2.5], [x+3.5*d,y+4,z+2.5], [x+3.5*d,y+7,z], stone)
      }
      if (i === 1) {
        // Придорожная часовня с открытой звонницей без символики конкретной веры.
        b.box(x - 2, y + 4, z, 2, 4, 2, stone)
        for (const d of [-.8, .8]) b.box(x - 2 + d, y + 8, z, .36, 2, .42, '#594431')
        b.cyl(x - 2, y + 8.3, z, .56, 1.25, 7, '#ac8444', .24)
        b.cyl(x - 2, y + 10, z, 1.94, 3, 4, tile, 0, true, Math.PI / 4)
      } else b.box(x + 2, y + 5, z, .83, 3, .88, '#77534a')
    }
  })
}

/** Ищем действительную кромку на сетке высот вместо идеальной линии плана. */
export function riverQuays(rivers: Route[], center: Point, radius: number, ground: Sample, grid: Sample, solid: Solid, stone: string, paving: string): void {
  let left = 320
  for (const { r, w } of rivers) for (let i = 1; i < r.length && left; i++) {
    const [x, z] = r[i - 1], vx = r[i][0] - x, vz = r[i][1] - z, len = Math.hypot(vx, vz)
    if (len < .2) continue
    const dx = vx / len, dz = vz / len, n = Math.ceil(len / 7)
    for (const side of [-1, 1]) {
      // сначала собираем непрерывную кромку, сглаживаем её и только потом кладём стенку: без ступенек и щелей
      let run: Vertex[] = []
      const lay = (): void => {
        if (run.length > 4) {
          for (let pass = 0; pass < 2; pass++) run = run.map((q, i) => i && i < run.length - 1 ? [0, 1, 2].map((c) => (run[i-1][c] + 2*q[c] + run[i+1][c]) / 4) as Vertex : q)
          const off = (i: number, o: number, y: number): Vertex => {
            const p = run[Math.max(0, i - 1)], q = run[Math.min(run.length - 1, i + 1)], l = Math.hypot(q[0]-p[0], q[1]-p[1]) || 1
            return [run[i][0] + (q[1]-p[1]) / l * o * side, y, run[i][1] - (q[0]-p[0]) / l * o * side]
          }
          for (let i = 1; i < run.length && left; i++, left--) {
            const m = solid(run[i][0], run[i][1]), A = run[i-1][2], B = run[i][2]
            for (const o of [0.45, -0.45]) m.quad(off(i-1, o, -2), off(i, o, -2), off(i, o, B), off(i-1, o, A), stone)
            for (const o of [0.58, -0.58]) m.quad(off(i-1, o, A - .12), off(i, o, B - .12), off(i, o, B + .08), off(i-1, o, A + .08), paving)
            m.quad(off(i-1, -0.58, A + .08), off(i, -0.58, B + .08), off(i, 0.58, B + .08), off(i-1, 0.58, A + .08), paving)
          }
        }
        run = []
      }
      for (let j = 0; j <= n && left; j++) {
        const px = x + vx * j / n, pz = z + vz * j / n
        if (Math.hypot(px - center[0], pz - center[1]) > radius * 1.1 + 16 || ground(px, pz) >= 0) { lay(); continue }
        let lo = 0, hi = w / 2 + 16
        for (let t = 0; t < 7; t++) {
          const m = (lo + hi) / 2
          if (ground(px - dz * m * side, pz + dx * m * side) < .22) lo = m
          else hi = m
        }
        const u = px - dz * hi * side, v = pz + dx * hi * side
        if (grid(u, v) !== 0 || ground(u, v) < .1) { lay(); continue }
        const q = run[run.length - 1]
        if (q && (Math.hypot(u - q[0], v - q[1]) > 11 || grid((u+q[0])/2, (v+q[1])/2) !== 0)) lay()
        run.push([u, v, Math.min(1.5, Math.max(.52, ground(u - dz * side, v + dx * side) + .12))])
      }
      lay()
    }
  }
}

export function moorBoats(b: Bucket, piers: Route[], ground: Sample, grid: Sample): void {
  const used: Point[] = []
  for (const {r, w} of piers) {
    if (r.length < 2 || used.length >= 9) continue
    const a = r[r.length - 2], end = r[r.length - 1], rot = Math.atan2(end[1] - a[1], end[0] - a[0])
    const dx = Math.cos(rot), dz = Math.sin(rot), off = Math.max(3.2, w) * .5 + 2
    const x = end[0] - dx * 4 - dz * off, z = end[1] - dz * 4 + dx * off
    if (used.some(([u,v]) => Math.hypot(x-u,z-v) < 8)) continue
    if ([-3, 0, 3].some(d => ground(x + dx*d,z + dz*d) > -.35 || grid(x + dx*d,z + dz*d) === -3)) continue
    used.push([x,z])
    const p = (d: number, t: number, y: number): Vertex => [x + dx*d - dz*t, y, z + dz*d + dx*t]
    // Днище над плоскостью воды, банки между бортами. Скулы сходятся к штевням.
    b.quad(p(-1.85,-.83,.24), p(-1.85,.83,.24), p(1.85,.83,.24), p(1.85,-.83,.24), '#67422a')
    for (const side of [-1, 1]) {
      b.tri(p(1.85*side,-.83,.24), p(1.85*side,.83,.24), p(2.94*side,0,.24), '#765033')
      b.quad(p(-1.9,side,.68), p(-1.7,side*.64,-.2), p(1.7,side*.64,-.2), p(1.9,side,.68), '#5a3d2c')
      b.quad(p(-1.9,side,.68), p(-1.9,side*.87,.68), p(1.9,side*.87,.68), p(1.9,side,.68), '#bc8e56')
      for (const k of [-1, 1]) {
        b.quad(p(k*3,0,.92), p(k*2.7,0,-.2), p(k*1.7,side*.64,-.2), p(k*1.9,side,.68), '#73513b')
        b.quad(p(k*3,0,.92), p(k*2.8,0,.91), p(k*1.9,side*.87,.68), p(k*1.9,side,.68), '#bc8e56')
      }
      b.box(x + side*dx, .51, z + side*dz, .38, .09, 1.87, '#c49b64',rot)
    }
    if (used.length % 2) {
      b.box(x, .12, z, .14, 4.6, .14, '#69482b')
      b.tri(p(0,0,4.7),p(.1,.42,1.3),p(2.5,0,1.27),'#f1dfbf')
    }
  }
}

import type { CityCustomCtx, CustomMonInfo } from './customCtx'

export function customMonSize(name: string): [number, number] | null {
  if (name.startsWith('Дворец вице-короля')) return [42, 23]
  if (name === 'Собор святой Северины') return [34, 24]
  return null
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  if (!customMonSize(m.name)) return null
  const { x, z, y, rot, L, W } = m
  const mesh = ctx.chunkAt(x, z).solid
  const u = Math.cos(rot), v = Math.sin(rot)
  const box = (a: number, b: number, h: number, l: number, w: number, rise: number, color: string): void => {
    mesh.box(x + u * a - v * b, y + h, z + v * a + u * b, l, rise, w, color, rot)
  }
  const stone = '#d7bf98', trim = '#ebd7b4', tile = '#a64b34', shadow = '#44372e'
  const footing = Math.min(y - 1, ...[-1, 1].flatMap(a => [-1, 1].map(b =>
    ctx.heightAt(x + u * a * L / 2 - v * b * W / 2, z + v * a * L / 2 + u * b * W / 2))))
  box(0, 0, footing - y - 0.5, L, W, y - footing + 1, '#a08a6b')
  if (m.name.startsWith('Дворец')) {
    box(0, 0, 0, L, W, 13, stone)
    box(0, 0, 13, L, W, 0.6, trim)
    box(0, 0, 13.6, L * 0.94, W * 0.91, 1.65, tile)
    const bay = L / 9
    for (let i = -4; i <= 4; i++) {
      box(i * bay, W * 0.483, 1.15, bay * 0.52, W * 0.041, 3.65, shadow)
      box(i * bay, W / 2, 6.4, bay * 0.48, 0.55, 3.5, trim)
      box(i * bay, W / 2 + 0.28, 6.75, bay * 0.31, 0.15, 2.7, '#32454a')
      box((i + 0.5) * bay, W * 0.49, 0, bay * 0.18, 0.85, 5.3, trim)
      box(i * bay, -W / 2, 6.5, bay * 0.34, 0.32, 2.7, '#32454a')
    }
    for (const side of [-1, 1]) for (const fraction of [-0.27, 0, 0.27]) {
      box(side * L / 2, fraction * W, 6.5, 0.4, W * 0.09, 2.7, '#32454a')
      box(side * L / 2, fraction * W, 9.2, 0.65, W * 0.12, 0.4, trim)
    }
    box(0, W * 0.55, 5.65, L * 0.32, W * 0.14, 0.6, trim)
    box(0, W * 0.61, 6.2, L * 0.32, 0.25, 0.85, trim)
    return y + 15.25
  }

  box(0, 0, 0, L, W, 8, stone)
  box(0, 0, 8, L * 0.65, W * 0.91, 6, trim)
  box(0, W * 0.475, 0, L * 0.68, W * 0.05, 14, trim)
  box(0, W * 0.503, 0.45, L * 0.14, 0.18, 5.2, shadow)
  box(0, W * 0.503, 9.5, L * 0.125, 0.18, 3.1, '#3e5a62')
  box(0, W * 0.498, 13.7, L * 0.7, 0.6, 0.68, stone)
  for (const side of [-1, 1]) for (const offset of [-0.25, 0, 0.25]) {
    box(side * L * 0.325, offset * W, 9.1, 0.32, W * 0.075, 2.8, '#3e5a62')
  }
  mesh.cyl(x, y + 14, z, Math.min(L, W) * 0.234, 2.5, 16, stone)
  mesh.cyl(x, y + 16.5, z, Math.min(L, W) * 0.247, 3, 16, tile, Math.min(L, W) * 0.18)
  mesh.cyl(x, y + 19.5, z, Math.min(L, W) * 0.18, 2.5, 16, tile, 0.45)
  const tower = Math.min(L, W) * 0.2
  box(-L * 0.38, W * 0.33, 0, tower, tower, 21, stone)
  box(-L * 0.38, W * 0.33, 21, tower * 1.17, tower * 1.17, 0.65, trim)
  box(-L * 0.38, W * 0.33, 21.65, tower, tower, 2.3, tile)
  return y + 23.95
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  // Каменные ступени на крутых отрезках узких улиц. Движение идёт по общей сетке улиц.
  for (const { r, w } of ctx.roads) {
    if (w > 3.2 || w < 1.5) continue
    for (let i = 1; i < r.length; i++) {
      let a = r[i - 1], b = r[i]
      let low = ctx.heightAt(...a), high = ctx.heightAt(...b)
      if (low > high) { [a, b] = [b, a]; [low, high] = [high, low] }
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz)
      if (low < 0.6 || length < 4 || (high - low) / length < 0.14) continue
      const n = Math.ceil(length / 0.65)
      const rot = Math.atan2(dz, dx)
      const treads: { x: number; z: number; y: number }[] = []
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n
        const x = a[0] + dx * t, z = a[1] + dz * t
        if (ctx.gridAt(x, z) !== 0 || ctx.heightAt(x, z) < 0.6) break
        const y = Math.max(ctx.heightAt(x, z), ctx.heightAt(x + dx * 0.5 / n, z + dz * 0.5 / n))
        treads.push({ x, z, y })
      }
      if (treads.length !== n) continue
      for (const { x, z, y } of treads) {
        ctx.chunkAt(x, z).solid.box(x, y - 0.36, z, length / n, 0.48, w * 0.84, '#b8a484', rot)
      }
      ctx.addClimb(...a, ...b, w * 0.84, low + 0.12, high + 0.12)
    }
  }
}

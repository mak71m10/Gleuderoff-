import type { ChunkLike, CityCustomCtx, CustomMonInfo, P2, StylePalette, V3 } from './customCtx'

export const uglukNames = {
  bowl: 'Большая Миска',
  caves: 'Пещеры Одной Руки',
  westCaves: 'Западные пещеры',
  hillCaves: 'Пещеры на холме',
  meadow: 'Поляна под тряпками',
  kettles: 'Котлы Углонга',
  stores: 'Склад кусков',
  gate: 'Старые ворота',
  stone: 'Камень Самого Сильного',
}

export const caveMouths: Record<string, number> = {
  [uglukNames.caves]: 5,
  [uglukNames.westCaves]: 3,
  [uglukNames.hillCaves]: 7,
}

const camp: StylePalette = {
  plaster: ['#867863', '#9c876b', '#60584a'], roof: ['#a07e58', '#7b5545', '#948c69', '#67706a', '#8d7965'],
  timber: '#493426', stone: '#746c61', wall: '#605547', shutter: ['#493426'],
  grass: '#8b8962', grass2: '#737b53', dirt: '#98816a', pave: '#9e9277',
  tower: '#a87648', pitch: 0.45, floors: 0, framed: false, lit: 0.3, conifer: 0.5,
}

export const uglukStyles: Record<string, StylePalette> = {
  ugluk: camp,
  'ugluk-kettles': { ...camp, grass: '#9c8b65', dirt: '#ac8d65' },
  'ugluk-stone': { ...camp, stone: '#817e77', grass: '#85856b' },
}

export function bowlRadius(footprint: P2[]): number {
  const edges = footprint.map(([x, z], i) => {
    const [nx, nz] = footprint[(i + 1) % footprint.length]
    return Math.hypot(x - nx, z - nz)
  }).filter((length) => length > 0)
  return Math.min(...edges) * 0.47
}

export function shelter(ctx: CityCustomCtx, chunk: ChunkLike, footprint: P2[], index: number): number {
  const { cx, cz, L, W, ux, uz } = ctx.obbOf(footprint)
  const point = (a: number, b: number, h: number): V3 => {
    const x = cx + a * ux - b * uz, z = cz + a * uz + b * ux
    return [x, ctx.heightAt(x, z) + h, z]
  }
  const canopy = ctx.style === 'ugluk-kettles'
  const ridge = canopy ? 5 : 3.9 + (index % 4) * 0.28
  const color = ctx.st.roof[index % ctx.st.roof.length]
  for (const end of [-1, 1]) {
    const a = end * L * 0.46
    chunk.solid.cyl(...point(a, 0, 0), 0.21, ridge, 6, ctx.st.timber)
    if (canopy) for (const side of [-1, 1]) {
      chunk.solid.cyl(...point(a, side * W * 0.45, 0), 0.18, 3.3, 5, ctx.st.timber)
    }
  }
  for (const side of [-1, 1]) {
    const eave = canopy ? 3.3 : 0.72 + (index % 3) * 0.24
    const edge = (a: number) => point(a, side * W * 0.5, eave)
    const peak = (a: number) => point(a, 0, ridge)
    const a = -L / 2, b = L / 2
    const panel = (u: number, v: number, cloth: string) => {
      const face: [V3, V3, V3, V3] = side < 0
        ? [edge(u), peak(u), peak(v), edge(v)] : [edge(v), peak(v), peak(u), edge(u)]
      chunk.roof.quad(...face, cloth)
    }
    panel(a, -L * 0.14, color)
    panel(-L * 0.14, L * 0.18, ctx.mixHex(color, ctx.st.roof[(index + 2) % ctx.st.roof.length], 0.58))
    panel(L * 0.18, b, color)
  }
  if (canopy) {
    chunk.solid.box(...point(0, 0, 0.8), L * 0.63, 0.35, W * 0.26, ctx.st.timber, Math.atan2(uz, ux))
  }
  return ctx.heightAt(cx, cz) + ridge
}

export function ruinedCurtain(ctx: CityCustomCtx, chunk: ChunkLike, footprint: P2[], index: number): number | null {
  const { cx, cz, L, W, ux, uz } = ctx.obbOf(footprint)
  if (L < 20 || L < W * 2.7) return null
  const rotation = Math.atan2(uz, ux), count = Math.ceil(L / 4.2), span = L / count
  let top = ctx.heightAt(cx, cz)
  for (let i = 0; i < count; i++) {
    const along = (i + 0.5) * span - L / 2
    const x = cx + along * ux, z = cz + along * uz
    const y = Math.min(ctx.heightAt(x - ux * span / 2, z - uz * span / 2),
      ctx.heightAt(x + ux * span / 2, z + uz * span / 2)) - 0.25
    const height = 1.7 + 2.6 * Math.sin((i + 0.5) * Math.PI / count) + ((index + i * 5) % 4) * 0.46
    chunk.solid.box(x, y, z, span * 0.988, height, W * 0.76, ctx.st.stone, rotation)
    for (let row = 1; row * 0.96 < height; row++) {
      chunk.solid.box(x, y + row * 0.96, z, span * 0.96, 0.12, W * 0.78, '#5e5b54', rotation)
    }
    top = Math.max(top, y + height)
  }
  return top
}

export function customMonSize(name: string): [number, number] | null {
  return Object.values(uglukNames).includes(name) ? [0, 0] : null
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const { x, z, y, L, W, rot, name } = m
  const { st, heightAt } = ctx
  const chunk = ctx.chunkAt(x, z)
  const { solid } = chunk
  const c = Math.cos(rot), s = Math.sin(rot)
  const point = (a: number, b: number, h: number): V3 => [x + a * c - b * s, y + h, z + a * s + b * c]
  const ground = (a: number, b: number) => {
    const [px, , pz] = point(a, b, 0)
    return heightAt(px, pz) - y
  }
  const box = (a: number, b: number, h: number, l: number, w: number, rise: number, color: string) =>
    solid.box(...point(a, b, h), l, rise, w, color, rot)
  const cylinder = (a: number, b: number, h: number, r: number, rise: number, color: string, top = r) =>
    solid.cyl(...point(a, b, h), r, rise, 10, color, top)

  if (name === uglukNames.bowl) {
    const r = bowlRadius(ctx.blds[m.i].r), count = 34
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count
      const a = r * Math.cos(angle), b = r * Math.sin(angle), h = ground(a, b)
      solid.box(...point(a, b, h - 0.45), 3.12, 1.1 + (i % 3) * 0.26, 2.5,
        ['#38352f', '#4d4740', '#57524b'][i % 3], rot + angle + Math.PI / 2)
    }
    const b = r * 0.87, h = ground(0, b)
    box(0, b, h - 0.25, 1.3, 1.2, 8.6, st.timber)
    box(0, b - 2.4, h + 7.8, 1, 5.2, 0.65, st.timber)
    cylinder(0, b - 2.8, h + 2.3, 0.24, 5.4, '#594032')
    cylinder(0, b - 2.8, h + 1.8, 1.05, 0.65, '#7b5136', 1.4)
    for (let i = 0; i < 10; i++) {
      const a = (i - 4.5) * 1.12
      box(a, -r * 0.92, ground(a, -r * 0.92), 0.28, 1.45, 0.23, '#ccb994')
    }
    return y + h + 8.4
  }

  const caves = caveMouths[name]
  if (caves) {
    const step = L / caves
    const front = W * 0.35
    for (let i = 0; i < caves; i++) {
      const a = (i - (caves - 1) / 2) * step
      const h = ground(a, front), rise = 9.5 + (i % 3) * 1.5
      const col = ['#6b6255', '#807566', '#8c8170'][i % 3]
      const p = (u: number, v: number, dy: number) => point(a + u * step, front + v * W, h + dy)
      const left = p(-0.49, 0, -0.8), right = p(0.49, 0, -0.8)
      const shoulderA = p(-0.37, -0.04, rise * 0.7), shoulderB = p(0.38, -0.08, rise * 0.78)
      const crest = p(0.04, -0.33, rise), backA = p(-0.47, -0.79, 0), backB = p(0.46, -0.79, 0)
      solid.tri(shoulderA, crest, shoulderB, ctx.mixHex(col, '#b3a68e', 0.25))
      solid.quad(left, shoulderA, crest, backA, col)
      solid.quad(backB, crest, shoulderB, right, col)
      solid.tri(backA, crest, backB, col)
      const width = Math.min(step * 0.46, 6.8), door = 5.4 + (i % 3) * 0.45
      const arch = (r: number, t: number, depth: number) => point(a + r * Math.cos(t), front + depth, h + door * 0.46 + r * Math.sin(t))
      const opening = [point(a + width / 2, front - 0.7, h - 0.4)]
      for (let k = 0; k <= 8; k++) opening.push(arch(width / 2, k * Math.PI / 8, -0.7))
      opening.push(point(a - width / 2, front - 0.7, h - 0.4))
      for (let j = 1; j < opening.length - 1; j++) solid.tri(opening[0], opening[j], opening[j + 1], '#29251e')
      for (let j = 0; j < 8; j++) {
        const t = j * Math.PI / 8, next = (j + 1) * Math.PI / 8
        solid.quad(arch(width / 2, t, 0.26), arch(width / 2 + 0.95, t, 0.26),
          arch(width / 2 + 0.95, next, 0.26), arch(width / 2, next, 0.26), col)
      }
      for (const side of [-1, 1]) box(a + side * (width / 2 + 0.73), front, h - 0.4, 1.5, 2.2, door * 0.54, col)
      // Ладонь и пять пальцев на камне сбоку от входа.
      const hand = a + width * 0.5 + 0.74
      box(hand, front + 1.12, h + 1.34, 0.58, 0.08, 0.54, '#d6a86e')
      for (let j = 0; j < 5; j++) box(hand + (j - 2) * 0.17, front + 1.13, h + 1.83, 0.11, 0.08, 0.24 + j % 3 * 0.11, '#d6a86e')
    }
    return y + 13
  }

  if (name === uglukNames.gate || name === uglukNames.stone) {
    if (name === uglukNames.gate) {
      for (const side of [-1, 1]) {
        const a = side * L * 0.33, h = ground(a, 0)
        box(a, 0, h - 1.3, L * 0.26, W * 0.92, side > 0 ? 8 : 10, st.stone)
        for (let k = 0; k < 4; k++) box(a, W * 0.39, h + k * 1.45 + 0.2, L * 0.27, 0.8, 0.22, '#57534d')
      }
      box(-L * 0.17, 0, 5.3, L * 0.23, W * 0.62, 1.5, '#66635d')
      return y + 8.7
    }
    box(-2.2, 0, -0.9, L * 0.49, W * 0.67, 2.5, '#80766e')
    box(-2.2, 0, 1.55, L * 0.55, W * 0.72, 0.62, '#a3998c')
    box(L * 0.3, 0, 0.12, L * 0.28, W * 0.56, 1, '#625a53')
    box(L * 0.3, 0, 1.14, 0.88, 0.94, 0.04, '#514237')
    for (let i = 0; i < 5; i++) box(L * 0.3 + (i - 2) * 0.25, -0.58, 1.14, 0.15, 0.42 + i % 3 * 0.13, 0.04, '#514237')
    return y + 2.2
  }

  const top = shelter(ctx, chunk, ctx.blds[m.i].r, m.i)
  if (name === uglukNames.meadow) {
    const b = -W * 0.39
    for (const a of [-L * 0.43, L * 0.43]) cylinder(a, b, ground(a, b), 0.18, 5.2, st.timber)
    box(0, b, 4.7, L * 0.86, 0.1, 0.1, st.timber)
    for (const i of [-1, 0, 1]) box(i * L * 0.23, b, 2.8 + (i + 1) * 0.28, L * 0.2, 0.09, 1.86 - (i + 1) * 0.28, st.roof[i + 1])
  }
  if (name === uglukNames.kettles) {
    for (const a of [-L * 0.31, 0, L * 0.31]) {
      cylinder(a, 0, ground(a, 0), 1.8, 0.6, '#51473a')
      cylinder(a, 0, ground(a, 0) + 0.55, 1.39, 1.4, '#302b28', 1.77)
      cylinder(a, 0, ground(a, 0) + 1.96, 1.56, 0.08, '#745039')
      cylinder(a, 0, 2.7, 0.093, 1.9, '#b29468')
      for (let i = 0; i < 4; i++) cylinder(a, 0, 2.8 + i * 0.4, 0.18, 0.16, '#b29468')
      ctx.smokeSrc.push(point(a, 0, 2.2))
    }
  }
  return top
}

export function buildCountryFeatures(ctx: CityCustomCtx): void {
  if (ctx.style !== 'ugluk') return
  const [x, z] = ctx.center
  const rnd = ctx.rng(ctx.hashOf(ctx.seedName) + 503)
  const nearRoad = (x: number, z: number) => ctx.roads.some(({ r, w }) =>
    r.some(([bx, bz], i) => {
      if (i === 0) return false
      const [ax, az] = r[i - 1], dx = bx - ax, dz = bz - az
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(x - ax - t * dx, z - az - t * dz) < w / 2 + 2.5
    })
  )
  let fires = 0
  for (let i = 0; i < 44 && fires < 5; i++) {
    const angle = rnd() * Math.PI * 2, r = 30 + rnd() * 48
    const px = x + Math.cos(angle) * r, pz = z + Math.sin(angle) * r
    if (ctx.gridAt(px, pz) !== 0 || nearRoad(px, pz)) continue
    const { solid, glow } = ctx.chunkAt(px, pz)
    const y = ctx.heightAt(px, pz)
    solid.cyl(px, y, pz, 1.1, 0.32, 7, '#4d4334')
    solid.cyl(px, y + 0.3, pz, 0.53, 0.76, 6, '#d8753b', 0.05)
    glow.cyl(px, y + 0.36, pz, 0.37, 0.49, 5, '#ffb452', 0)
    ctx.blockProp(px, pz, 1.6)
    ctx.smokeSrc.push([px, y + 0.9, pz])
    fires++
  }
}

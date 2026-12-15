import type { CityCustomCtx, CustomMonInfo, V3 } from './customCtx'
import { oathStones } from './humanSouthSites'

const keeps: Record<string, { height: number; towers: number; color: string }> = {
  'Замок Аламуд': { height: 17, towers: 4, color: '#cfb795' },
  'Замок Умекон': { height: 11, towers: 2, color: '#c4aa87' },
  'Замок Вередер': { height: 13, towers: 4, color: '#bda081' },
  'Замок Регенальд': { height: 14, towers: 2, color: '#b7a08a' },
  'Дворец Норцев': { height: 12, towers: 2, color: '#aaa6a0' },
  'Башня Высокого Перевала': { height: 15, towers: 0, color: '#95918b' },
}
const mirrorTower = 'Башня Зеркала'

export function customMonSize(name: string): [number, number] | null {
  if (name === mirrorTower) return [10, 9]
  if (name === 'Башня Высокого Перевала') return [11, 10]
  return keeps[name] ? [18, 12] : null
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const keep = keeps[m.name]
  const mirror = m.name === mirrorTower
  if (!keep && !mirror) return null

  const { x, y, z, rot, L, W } = m
  const { solid } = ctx.chunkAt(x, z)
  const u = Math.cos(rot), v = Math.sin(rot)
  const point = (a: number, b: number, h: number): V3 => [x + a * u - b * v, y + h, z + a * v + b * u]
  const box = (a: number, b: number, h: number, l: number, w: number, rise: number, color: string): void => {
    solid.box(...point(a, b, h), l, rise, w, color, rot)
  }
  const foot = Math.min(-0.25, ...[-1, 1].flatMap(a => [-1, 1].map(b => {
    const [px, , pz] = point(a * L / 2, b * W / 2, 0)
    return ctx.heightAt(px, pz) - y - 0.25
  })))
  const stone = keep?.color ?? '#e1cba5'
  const pale = ctx.mixHex(stone, '#eee0c8', 0.38)
  const dark = ctx.mixHex(stone, '#342923', 0.45)

  const battlements = (a: number, b: number, h: number, l: number, w: number): void => {
    box(a, b, h, l, w, 0.35, pale)
    for (const side of [-1, 1]) {
      const along = Math.max(2, Math.floor(l / 2.4))
      const across = Math.max(2, Math.floor(w / 2.4))
      for (let i = 0; i < along; i++) box(a + l * ((i + 0.5) / along - 0.5), b + side * (w / 2 - 0.35), h + 0.35, l / along * 0.54, 0.7, 0.9, pale)
      for (let i = 1; i < across - 1; i++) box(a + side * (l / 2 - 0.35), b + w * ((i + 0.5) / across - 0.5), h + 0.35, 0.7, w / across * 0.54, 0.9, pale)
    }
  }

  if (mirror) {
    const l = Math.min(L, 10), w = Math.min(W, 9)
    box(0, 0, foot, l, w, 2 - foot, dark)
    box(0, 0, 2, l * 0.82, w * 0.82, 16, stone)
    for (const a of [-0.28, 0.28]) box(a * l, w * 0.417, 10, 0.5, 0.15, 2.2, dark)
    battlements(0, 0, 18, l, w)
    // Зеркало Мустафы в рост ладони. Издалека его выдаёт солнечный блик.
    const front = w / 2 - 1.15 // между зубцами со стороны площади
    solid.cyl(...point(0, front, 18.35), 0.42, 0.25, 8, dark)
    solid.cyl(...point(0, front, 18.6), 0.14, 1.38, 8, ctx.st.timber, 0.07)
    solid.cyl(...point(0, front, 19.94), 0.1, 0.08, 8, '#975027')
    const h = 20.11
    const rim = (i: number, b: number): V3 => {
      const angle = Math.PI * i / 8
      return point(0.075 * Math.cos(angle), front + b, h + 0.09 * Math.sin(angle))
    }
    for (let i = 0; i < 16; i++) {
      solid.quad(rim(i, -0.01), rim(i + 1, -0.01), rim(i + 1, 0.01), rim(i, 0.01), '#a4522b')
    }
    // Диагональные полосы отражения между симметричными точками обода.
    const copper = ['#914024', '#bc5b31', '#dc7943', '#f89752', '#ffe8ad', '#ffbc73', '#e88a4e', '#b65630']
    for (const b of [-0.01, 0.01]) {
      for (let i = -2; i < 6; i++) {
        const a = rim(i, b), d = rim(11 - i, b)
        if (i < 5) solid.tri(a, rim(i + 1, b), d, copper[i + 2])
        if (i > -2) solid.tri(a, d, rim(12 - i, b), copper[i + 2])
      }
    }
    ctx.sunGlints.push(...rim(2, 0.012))
    return y + h + 0.09
  }

  const { height, towers } = keep!
  const l = L * (towers ? 0.76 : 0.94), w = W * 0.84
  box(0, 0, foot, l, w, 1.5 - foot, dark)
  box(0, 0, 1.5, l * 0.97, w * 0.97, height - 1.5, stone)
  box(0, 0, height - 1, l, w, 0.25, dark)
  battlements(0, 0, height, l, w)
  for (const a of [-0.32, 0, 0.32]) {
    const facade = w * 0.49
    box(a * l, facade, height * 0.57, 0.62, 0.18, 1.9, dark)
    box(a * l, -facade, height * 0.57, 0.62, 0.18, 1.9, dark)
  }
  box(0, w * 0.493, 0, Math.min(3.2, l / 3), 0.48, 4.1, dark)
  box(0, w * 0.525, 0.15, Math.min(2.65, l / 3.5), 0.3, 3.5, ctx.st.timber)

  const depth = Math.min(W * 0.28, 6), width = Math.min(L * 0.24, 6)
  for (const a of [-1, 1]) for (const b of towers === 4 ? [-1, 1] : towers === 2 ? [1] : []) {
    const tx = a * (L - width) / 2, tz = b * (W - depth) / 2
    box(tx, tz, foot, width, depth, height + 2.4 - foot, stone)
    box(tx, tz, height + 1.6, width, depth, 0.32, dark)
    box(tx, tz + b * (depth / 2 + 0.04), height - 2.2, 0.48, 0.11, 1.55, dark)
    battlements(tx, tz, height + 2.4, width, depth)
  }
  return y + height + (towers ? 3.65 : 1.25)
}

export function buildOathSquare(ctx: CityCustomCtx, x: number, z: number): void {
  for (const stone of oathStones) {
    const px = x + stone.x, pz = z + stone.z, y = ctx.heightAt(px, pz)
    const { solid } = ctx.chunkAt(px, pz)
    const r = stone.split ? 1.36 : 1.13
    solid.cyl(px, y - 0.18, pz, r + 0.32, 0.42, 8, '#b0a393')
    ctx.blockProp(px, pz, r + 0.4)
    if (stone.split) {
      solid.cyl(px - 0.5, y + 0.22, pz, 0.65, stone.height * 0.78, 4, stone.color, 0.39, true, 0.2)
      solid.cyl(px + 0.65, y + 0.22, pz + 0.15, 0.57, stone.height * 0.47, 5, '#666271', 0.31, true, 0.18)
    } else {
      solid.cyl(px, y + 0.22, pz, r * 0.88, stone.height * 0.72, 5, stone.color, r * 0.69, true, stone.x)
      solid.cyl(px, y + 0.22 + stone.height * 0.72, pz, r * 0.69, stone.height * 0.28, 5, stone.color, r * 0.49, true, stone.x)
      solid.box(px, y + 1.1, pz + r * 0.72, 0.62, 0.77, 0.15, '#50483e')
    }
  }
}

export function buildCountryFeatures(): void {}

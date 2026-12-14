import type { CityCustomCtx, CustomMonInfo, V3 } from './customCtx'

const palace = 'Дворец султана и зерновой зал'
const gates = 'Чёрные врата Хувудстада'
const court = 'Зал эльфийского суда'
const locks = 'Зал Трёх Запоров'
const sizes: Record<string, [number, number]> = {
  [palace]: [31, 18],
  [gates]: [19, 10],
  [court]: [22, 14],
  [locks]: [23, 15],
}

export function customMonSize(name: string): [number, number] | null {
  return sizes[name] ?? null
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  if (!customMonSize(m.name)) return null
  const { x, y, z, rot, L, W } = m
  const { solid, glow } = ctx.chunkAt(x, z)
  const u = Math.cos(rot), v = Math.sin(rot)
  const point = (a: number, b: number, h: number): V3 => [x + a * u - b * v, y + h, z + a * v + b * u]
  const box = (a: number, b: number, h: number, l: number, w: number, rise: number, color: string): void => {
    solid.box(...point(a, b, h), l, rise, w, color, rot)
  }
  const base = Math.min(-1, ...[-1, 1].flatMap(a => [-1, 1].map(b => {
    const [px, , pz] = point(a * L / 2, b * W / 2, 0)
    return ctx.heightAt(px, pz) - y
  })))
  const white = m.name === palace || m.name === court
  const stone = white ? '#ddd3ba' : '#494450'
  const pillar = m.name === palace ? '#af8357' : '#272531'
  box(0, 0, base, L, W, 0.3 - base, stone)

  if (m.name === gates) {
    for (const side of [-1, 1]) box(side * L * 0.32, 0, 0.3, L * 0.34, W, 10.5, pillar)
    box(0, 0, 6, L * 0.98, W * 0.96, 3.2, stone)
    for (const side of [-1, 1]) for (const offset of [-0.16, 0, 0.16]) {
      box(offset * L, side * W * 0.5, 6.7, L * 0.06, 0.12, 1.15, '#90775e')
    }
    return y + 10.8
  }

  box(0, -W * 0.105, 0.3, L, W * 0.77, 7.6, stone)
  box(0, 0, 7.9, L, W, 0.65, stone)
  for (const offset of [-0.4, -0.2, 0, 0.2, 0.4]) {
    const [px, py, pz] = point(offset * L, W * 0.39, 0.3)
    solid.cyl(px, py, pz, 0.6, 7.6, 8, pillar, 0.4)
    if (m.name === locks) glow.box(px, py + 4.9, pz + 0.5, 0.32, 0.45, 0.35, '#ffffff')
  }
  if (m.name === palace) {
    box(0, -W * 0.17, 8.55, L * 0.52, W * 0.53, 2.7, '#c6a575')
    for (const side of [-1, 1]) box(side * L * 0.45, 0, 8.55, L * 0.07, W, 0.7, stone)
    return y + 11.25
  }
  return y + 8.55
}

export function buildCountryFeatures(): void {}

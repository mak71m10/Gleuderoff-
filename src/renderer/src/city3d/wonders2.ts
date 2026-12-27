import type { Bucket } from '../city3d'

export const VARIANTS = [
  'throneportico', 'basaltkeep', 'bellloggia', 'beaconabbey', 'compasslight', 'sevenarches',
  'brazierchurch', 'shieldhall', 'timbercrown', 'astraldome', 'claylantern', 'vaultclock'
] as const

type V = [number, number, number]
interface Kit {
  at: (x: number, z: number, y: number) => V
  box: (x: number, z: number, y: number, w: number, h: number, d: number, color: string) => void
  poly: (x: number, z: number, y: number, r: number, h: number, n: number, color: string, top?: number, cap?: boolean, bucket?: Bucket) => void
  beam: (a: V, b: V, width: number, color: string) => void
  P: { solid: Bucket; roof: Bucket; glow: Bucket }
  m: number
}

const gold = '#d7a648', bone = '#ebd6ae', ash = '#89796b', slate = '#334154', bronze = '#906032'
const oak = '#613922', pine = '#a86b3d', jade = '#28685d', red = '#a43825', ink = '#202332'
const sides = [-1, 1], pi = Math.PI

export function buildVariant(kind: typeof VARIANTS[number], { at, box, poly, beam, P, m }: Kit): number {
  const line = (a: V, b: V, t: number, col: string) => beam(at(...a), at(...b), t, col)
  const ring = (n: number, r: number, draw: (x: number, z: number, angle: number, i: number) => void) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2 * pi / n
      draw(r * Math.sin(a), r * Math.cos(a), a, i)
    }
  }
  // У коробок и призм движка нет дна. Закрываем только видимую часть свеса.
  function soffit(y: number, x: number, z: number, w: number, d: number, color: string) {
    P.solid.quad(at(x - w, z - d, y), at(x + w, z - d, y), at(x + w, z + d, y), at(x - w, z + d, y), color)
  }
  function lip(n: number, y: number, inner: number, outer: number, col: string, x = 0) {
    const point = (r: number, a: number) => at(x + r * Math.sin(a), r * Math.cos(a), y)
    ring(n, outer, (_, __, a) => {
      const t = pi / n
      P.solid.quad(point(inner, a - t), point(inner, a + t), point(outer, a + t), point(outer, a - t), col)
    })
  }
  // Откосы от внутреннего стекла до выступающей кромки, в координатах грани.
  function windowAt(x: number, z: number, a: number, y: number, w: number, h: number, rim = bone, glass = ink) {
    const point = (u: number, v: number, d: number) => at(x + u * Math.cos(a) + d * Math.sin(a), z - u * Math.sin(a) + d * Math.cos(a), y + v)
    const outline = [[-0.5, 0], [0.5, 0], [0.5, 0.79], [0, 1], [-0.5, 0.79]]
    const layer = (scale: number, depth: number) => outline.map(([u, v]) => point(u * w * scale, (v - 0.5) * h * scale + h / 2, depth))
    const inner = layer(0.78, 0.045), outer = layer(1, 0.32), back = layer(1, 0)
    P.solid.quad(inner[0], inner[1], inner[2], inner[4], glass)
    P.solid.tri(inner[2], inner[3], inner[4], glass)
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5
      P.solid.quad(inner[i], inner[j], outer[j], outer[i], rim, i === 0 ? 1 : 0.72)
      P.solid.quad(outer[i], outer[j], back[j], back[i], rim)
    }
  }
  function drum(n: number, r: number, y: number, h: number, color: string, rim = bone, glass = ink) {
    poly(0, 0, y, r, h, n, color)
    ring(n, r * Math.cos(pi / n), (x, z, a, i) => {
      if (!i && y === 1.6) return
      windowAt(x, z, a, y + h * 0.16, Math.min(3.6, r * Math.sin(pi / n)), h * 0.68, rim, glass)
    })
    poly(0, 0, y + h, r, 1, n, rim, r + 0.8)
  }
  // Цоколь и ступени заглублены на краях выровненного участка.
  function base(w: number, d: number, col = ash) {
    box(0, 0, -6, w + 0.5, 7.2, d + 0.5, col)
    box(0, 0, 1.2, w + 0.5, 0.4, d + 0.5, bone)
    for (let i = 0; i < 8; i++) box(0, d / 2 + 0.45 + i * 0.4, -5, 7, 6.59 - i * 0.2, 0.4, i % 2 ? col : bone)
  }
  // Парадные врата по росту постройки, в них калитка по росту человека.
  function door(z: number, trim = gold, x = 0, y = 1.6, gate = 8) {
    if (gate) {
      windowAt(x, z, 0, y, gate * 0.62, gate, trim, oak)
      box(x, z + 0.07, y, 0.14, gate * 0.86, 0.06, bronze)
      for (const f of [0.52, 0.7]) box(x, z + 0.07, y + gate * f, gate * 0.44, 0.22, 0.06, bronze)
    }
    const h = 2.45 / m, w = 1.05 / m
    box(x, z + 0.12, y, w * 2.5, h + 0.3, 0.24, trim)
    for (const e of sides) {
      box(x + e * w * 0.51, z + 0.32, y, w, h, 0.16, oak)
      for (const f of [0.2, 0.8]) box(x + e * w * 0.51, z + 0.43, y + h * f, w * 0.98, 0.12, 0.06, bronze)
      box(x + e * 0.16, z + 0.46, y + h * 0.43, 0.12, 0.28, 0.12, gold)
    }
    box(x, z + 0.32, y + h + 0.3, w * 3, 0.22, 0.64, trim)
  }
  // Двускатная крыша с закрытыми фронтонами и подшивкой свеса.
  function gable(w: number, d: number, y: number, h: number, color: string, face: string, z = 0) {
    for (const e of sides) {
      const v = z + e * d
      P.solid.tri(at(-w, v, y), at(w, v, y), at(0, v, y + h), face)
      P.roof.quad(at(e * w, z - d, y), at(e * w, z + d, y), at(0, z + d, y + h), at(0, z - d, y + h), color)
      for (const f of sides) line([f * w, v, y], [0, v, y + h], 0.46, gold)
    }

    box(0, z, y + h - 0.1, 0.6, 0.5, d * 2 + 1, gold)
  }
  // Вертикальные медальоны, щиты и циферблаты.
  function disc(x: number, z: number, y: number, r: number, color: string) {
    const edge = (a: number) => at(x + r * Math.sin(a), z, y + r * Math.cos(a))
    ring(20, r, (_, __, a) => {
      const b = a + pi / 10
      const rear = (t: number) => at(x + r * Math.sin(t), z - 0.18, y + r * Math.cos(t))
      P.solid.tri(at(x, z + 0.14, y), edge(a), edge(b), color)
      P.solid.quad(edge(a), edge(b), rear(b), rear(a), color, 0.72)
    })
  }
  function light(x: number, z: number, y: number, r: number, h: number) {
    poly(x, z, y, r, h, 12, '#ffffff', r, true, P.glow)
    ring(8, r, (u, v) => poly(x + u, z + v, y, 0.22, h, 6, bronze))
    poly(x, z, y + h, r + 0.6, 0.6, 12, gold)
  }

  switch (kind) {
    case 'throneportico': {
      base(56, 38)
      box(0, -3, 1.6, 44, 18.4, 28, '#b7bdc2')
      for (const e of sides) {
        for (let i = -2; i <= 2; i++) windowAt(e * 22, i * 5 - 3, e * pi / 2, 5, 3, 11, slate)
        for (const x of [4, 10, 16, 22]) {
          poly(e * x, 16, 1.6, 2, 1.4, 8, slate)
          poly(e * x, 16, 3, 1.5, 15, 10, bone, 1.15)
          poly(e * x, 16, 18, 1.3, 2, 8, gold, 2)
          if (x > 4) windowAt(e * (x - 1), 11, 0, 5, 2.4, 10, bone)
        }
        // Два высоких штандарта по краям портика.
        box(e * 26, 11, 1.6, 3, 26, 5, slate)
        box(e * 26, 13.6, 7, 2.5, 19, 0.2, red)
        poly(e * 26, 11, 27.6, 2, 9, 4, gold, 0)
      }
      soffit(20, 0, 0, 24, 18.5, slate)
      box(0, 0, 20, 48, 2, 37, slate)
      for (const e of sides) {
        soffit(22, e * 24.5, 0, 0.5, 19, bone)
        soffit(22, 0, e * 18.75, 24, 0.25, bone)
      }
      gable(25, 19, 22, 10, '#456381', bone)
      // Пустое кресло в центре фронтона.
      disc(0, 19.3, 26, 3.7, gold)
      disc(0, 19.5, 26, 3.2, slate)
      box(0, 19.75, 25.2, 1.9, 2.9, 0.3, gold)
      box(0, 19.9, 24.7, 3.2, 0.6, 0.5, gold)
      for (const e of sides) {
        box(e * 1.4, 19.9, 23.5, 0.4, 1.2, 0.5, gold)
        box(e * 1.4, 19.9, 25.3, 0.4, 0.9, 0.5, gold)
      }
      door(11, gold, 0, 1.6, 11)
      return 36.6
    }
    case 'basaltkeep': {
      const rock = '#494450'
      base(46, 44, rock)
      box(0, 0, 1.6, 34, 18.4, 32, rock)
      box(0, 0, 20, 35, 1, 33, ink)
      door(16, ash, 0, 1.6, 5.2)
      for (let i = -2; i <= 2; i++) windowAt(i * 4, 16, 0, 7, 1.7, 8, ash)
      for (const [x, z, r, y, h] of [[-15, 15, 6, 1.6, 30], [15, 15, 6, 1.6, 24], [16, -14, 6, 1.6, 39], [-15, -14, 6, 1.6, 26], [-4, -3, 10, 21, 33]]) {
        poly(x, z, y, r, h, 8, ink)
        for (const f of [0.12, 0.55]) ring(8, r * Math.cos(pi / 8), (u, v, a) => windowAt(x + u, z + v, a, y + h * f, 1.4, h * 0.28, rock, '#b05a38'))
        poly(x, z, y + h, r, 2, 8, rock, r + 1)
        ring(8, r, (u, v) => poly(x + u, z + v, y + h + 2, 1, 2, 5, rock))
        poly(x, z, y + h + 2, r * 0.78, r * 2.6, 8, '#251e2e', 0)
      }
      return 82
    }
    case 'bellloggia': {
      base(31, 31)
      box(0, 0, 1.6, 17, 48.4, 17, '#bc6041')
      door(8.5, gold, 0, 1.6, 4.2)
      for (let i = 0; i < 4; i++) {
        const a = i * pi / 2
        for (const e of sides) {
          const x = 8.5 * Math.sin(a) + e * 7.6 * Math.cos(a), z = 8.5 * Math.cos(a) - e * 7.6 * Math.sin(a)
          box(x, z, 1.6, 1.2, 48.4, 1.2, bone)
          for (const y of [6, 21, 36]) windowAt(8.5 * Math.sin(a) + e * 2.6 * Math.cos(a), 8.5 * Math.cos(a) - e * 2.6 * Math.sin(a), a, y, 3, 10, bone)
        }
      }
      for (const y of [18, 33, 50]) {
        soffit(y, 0, 0, 9.5, 9.5, ash)
        box(0, 0, y, 19, 1, 19, bone)
      }
      for (const e of sides) for (const f of sides) box(e * 7, f * 7, 51, 3, 16, 3, bone)
      soffit(67, 0, 0, 9.5, 9.5, oak)
      box(0, 0, 67, 19, 2, 19, oak)
      poly(0, 0, 53, 1, 10, 10, bronze)
      lip(16, 55, 1, 5.4, bronze)
      poly(0, 0, 55, 5.4, 2, 16, gold, 3.8)
      poly(0, 0, 57, 3.8, 7, 16, bronze, 2.6)
      poly(0, 0, 64, 2.6, 3, 16, gold, 0.9)
      poly(0, 0, 69, 13.4, 17, 4, jade, 0)
      return 86
    }
    case 'beaconabbey': {
      base(34, 32)
      box(0, 5, 1.6, 18, 19.4, 18, bone)
      soffit(21, 0, 5, 10, 9.5, ash)
      gable(10, 9.5, 21, 12, jade, ash, 5)
      door(14, jade, 0, 1.6, 5)
      for (const e of sides) {
        windowAt(e * 5, 14, 0, 4, 3.4, 14, bronze, '#417489')
        box(e * 12, 4, 1.6, 6, 10.4, 20, ash)
        box(e * 12, 4, 12, 6.4, 1, 21, jade)
        for (let i = 0; i < 4; i++) windowAt(e * 15, i * 5 - 3, e * pi / 2, 3, 2.4, 7)
        poly(e * 12, 11, 13, 3.2, 13, 8, bone)
        poly(e * 12, 11, 26, 3.6, 14, 8, jade, 0)
      }
      windowAt(0, 14, 0, 6, 4, 13, bronze, '#417489')
      poly(0, -10, 1.6, 6, 43.4, 12, bone)
      for (const y of [34, 39]) poly(0, -10, y, 6.25, 2, 12, jade)
      poly(0, -10, 45, 6, 4, 12, ash, 9)
      light(0, -10, 49, 5, 9)
      poly(0, -10, 58.6, 6, 6, 12, jade, 0)
      return 64.6
    }
    case 'compasslight': {
      base(33, 32)
      drum(12, 15, 1.6, 14, ash)
      door(15 * Math.cos(pi / 12))
      windowAt(0, 15 * Math.cos(pi / 12), 0, 5, 3.2, 8)
      poly(0, 0, 16.6, 12, 63, 16, '#c8b090', 6)
      for (let i = 1; i < 7; i++) {
        const r = 12 - i * 0.8
        lip(16, 16.6 + i * 8.4, r, r + 0.3, slate)
        poly(0, 0, 16.6 + i * 8.4, r + 0.3, 1, 16, i % 2 ? slate : gold, r + 0.2)
      }
      // Оконные ниши следуют уклону конической кладки.
      for (let j = 0; j < 7; j++) {
        const y = 18 + j * 8.4
        ring(8, 1, (x, z) => {
          const point = (u: number, v: number, d: number) => {
            const r = (12 - (y + v - 16.6) * 6 / 63) * Math.cos(pi / 16) + d
            return at(x * r + z * u, z * r - x * u, y + v)
          }
          P.solid.quad(point(-0.65, 0, 0.05), point(0.65, 0, 0.05), point(0.65, 4, 0.05), point(-0.65, 4, 0.05), slate)
          for (const e of sides) beam(point(e * 0.72, 0, 0.1), point(e * 0.72, 4, 0.1), 0.24, bone)
          for (const v of [0, 4]) beam(point(-0.92, v, 0.12), point(0.92, v, 0.12), 0.32, bone)
        })
      }
      poly(0, 0, 79.6, 6, 6, 16, slate, 15)
      poly(0, 0, 85.6, 15, 1, 16, gold)
      ring(32, 14.5, (x, z, a) => {
        poly(x, z, 86.6, 0.15, 1.6, 5, slate)
        line([x, z, 88.2], [14.5 * Math.sin(a + pi / 16), 14.5 * Math.cos(a + pi / 16), 88.2], 0.22, bronze)
      })
      light(0, 0, 86.6, 4, 10)
      poly(0, 0, 97.2, 5, 5, 12, slate, 0)
      // На галерее три стрелки под ажурными колпаками.
      ring(3, 10, (x, z, a, i) => {
        poly(x, z, 86.6, 3.5, 2, 12, bronze)
        poly(x, z, 88.6, 0.3, 1, 6, ink)
        const u = Math.sin(a + i), v = Math.cos(a + i)
        line([x - u * 2, z - v * 2, 89.6], [x + u * 2, z + v * 2, 89.6], 0.5, red)
        for (const e of sides) line([x + u + v * e, z + v - u * e, 89.6], [x + u * 2, z + v * 2, 89.6], 0.4, red)
        ring(6, 3, (du, dv) => {
          line([x + du, z + dv, 88.6], [x + du, z + dv, 91], 0.18, '#97ced8')
          line([x + du, z + dv, 91], [x, z, 93], 0.18, '#97ced8')
        })
      })
      return 102.2
    }
    case 'sevenarches': {
      // Семь сквозных проездов. Свод и обе пазухи строятся по одной дуге.
      for (let i = -3; i <= 3; i++) {
        const x = i * 8, h = 22 - Math.abs(i) * 4
        for (let j = 0; j < 10; j++) {
          const arc = (k: number, z: number, r: number) => at(x + r * Math.cos(pi * k / 10), z, h + r * Math.sin(pi * k / 10))
          P.solid.quad(arc(j, -6, 3), arc(j, 6, 3), arc(j + 1, 6, 3), arc(j + 1, -6, 3), ash)
          for (const e of sides) {
            const z = e * 6, top = (k: number) => at(x + 3 * Math.cos(pi * k / 10), z, h + 5)
            P.solid.quad(arc(j, z, 3), arc(j + 1, z, 3), top(j + 1), top(j), red)
            for (const r of [3, 3.8]) P.solid.quad(arc(j, z, r), arc(j + 1, z, r), arc(j + 1, z + e * 0.05, r), arc(j, z + e * 0.05, r), bronze)
            P.solid.quad(arc(j, z + e * 0.05, 3), arc(j + 1, z + e * 0.05, 3), arc(j + 1, z + e * 0.05, 3.8), arc(j, z + e * 0.05, 3.8), j % 2 ? bone : gold)
          }
        }
        box(x, 0, h + 5, 7.9, 7, 12.6, red)
        for (const e of sides) windowAt(x, e * 6.3, e > 0 ? 0 : pi, h + 6, 2.5, 5)
        box(x, 0, h + 12, 7.98, 1, 14, gold)
        poly(x, 0, h + 13, 5.5, i ? 5 : 12, 4, slate, 0)
      }
      for (let i = -4; i < 4; i++) {
        const x = 4 + i * 8, h = 27 - Math.min(Math.abs(i), Math.abs(i + 1)) * 4
        box(x, 0, -6, 2, h + 6, 12.2, ash)
        box(x, 6.2, 2, 1.4, h - 4, 0.2, red)
      }
      for (const e of sides) {
        const x = e * 30.4
        box(x, 0, -5, 2.8, 20, 14, red)
        door(7, gold, x, 0.8, 0)
        for (let j = 0; j < 4; j++) box(x, 7.2 + j * 0.4, -4, 2.8, 4.8 - j * 0.2, 0.4, ash)
        box(x, 0, 15, 3, 1, 15, gold)
      }
      return 47
    }
    case 'brazierchurch': {
      base(48, 36)
      drum(12, 17, 1.6, 22, bone, bronze, '#bc4920')
      door(17 * Math.cos(pi / 12), red)
      windowAt(0, 17 * Math.cos(pi / 12), 0, 6, 4, 15, bronze, '#bc4920')
      poly(0, 0, 24.6, 18, 11, 12, red, 10)
      drum(12, 10, 35.6, 10, ash, gold, '#f59d31')
      poly(0, 0, 46.6, 10, 7, 16, bronze, 15)
      poly(0, 0, 53.6, 15, 1.5, 16, gold)
      ring(9, 9, (x, z, _, i) => poly(x, z, 55.1, 3, 10 + i % 3 * 4, 7, i % 2 ? red : '#ed7021', 0))
      poly(0, 0, 55.1, 6, 24, 9, '#ffc740', 0)
      for (const e of sides) for (const f of sides) {
        ring(8, 4.5 * Math.cos(pi / 8), (u, v, a) => {
          if (e * u > 0 || f * v > 0) windowAt(e * 19 + u, f * 12 + v, a, 7, 1.6, 14, gold)
        })
        poly(e * 19, f * 12, 1.6, 4.5, 27, 8, red)
        poly(e * 19, f * 12, 28.6, 4.5, 3, 8, bronze, 5.5)
        poly(e * 19, f * 12, 31.6, 3.8, 11, 8, gold, 0)
      }
      return 79.1
    }
    case 'shieldhall': {
      base(54, 28)
      box(0, 0, 1.6, 50, 9.4, 24, oak)
      for (const e of sides) {
        P.roof.quad(at(-27, e * 14, 11), at(27, e * 14, 11), at(27, 0, 28), at(-27, 0, 28), '#514232')
        P.solid.tri(at(e * 27, -14, 11), at(e * 27, 14, 11), at(e * 27, 0, 28), pine)
        for (const f of sides) line([e * 27, f * 14, 11], [e * 27, 0, 28], 0.8, pine)
        line([e * 25, 0, 28], [e * 28, 0, 33], 1.2, pine)
        line([e * 28, 0, 33], [e * 26, 0, 34], 1.1, gold)
        for (let i = -4; i <= 4; i++) {
          box(i * 5.6 + 2.6, e * 12.3, 1.6, 0.7, 9.4, 0.6, pine)
          if (i || e < 0) windowAt(i * 5.6, e * 12, e > 0 ? 0 : pi, 3, 2.4, 3.5, pine)
          if (e > 0) {
            disc(i * 5.6, 12, 8.5, 1.9, gold)
            disc(i * 5.6, 12.16, 8.5, 1.65, i % 2 ? red : slate)
            disc(i * 5.6, 12.32, 8.5, 0.5, bronze)
          }
        }
      }
      soffit(11, 0, 0, 27, 14, oak)
      for (let i = -4; i <= 4; i++) for (const e of sides) {
        line([i * 5.6, e * 14, 11], [i * 5.6, 0, 28], 0.48, pine)
      }
      box(0, 0, 27.8, 54, 0.7, 1, pine)
      door(12, gold, 0, 1.6, 4.8)
      return 34.6
    }
    case 'timbercrown': {
      base(55, 30, oak)
      box(0, 0, 1.6, 43, 13.4, 20, pine)
      door(10, gold, 0, 1.6, 6)
      for (const e of sides) for (let i = -4; i <= 4; i++) {
        if (i) windowAt(i * 4.6, e * 10, e > 0 ? 0 : pi, 3, 2.4, 9, oak, '#64a39b')
      }
      soffit(15, 0, 0, 27, 15, oak)
      box(0, 0, 15, 54, 1, 30, oak)
      for (const x of [-18, 0, 18]) {
        const h = x ? 8 : 19
        for (const e of sides) for (const f of [-6, -2, 2, 6]) {
          const u = x + f
          poly(u, e * 13, 1.6, 1.25, 13.4, 8, oak, 0.8)
          for (const side of sides) line([u, e * 13, 10], [u + side * 2, e * 13, 15], 0.6, pine)
        }
        poly(x, 0, 16, 7, h, 8, pine)
        ring(8, 7 * Math.cos(pi / 8), (u, v, a) => windowAt(x + u, v, a, 17, 2.8, h - 2, oak, '#64a39b'))
        for (let i = 0; i < 3; i++) {
          const r = 9 - i * 2
          lip(8, 16 + h + i * 5, r - 2, r, oak, x)
          poly(x, 0, 16 + h + i * 5, r, 5, 8, i % 2 ? '#438268' : jade, r - 4)
        }
        poly(x, 0, 31 + h, 1, 7, 8, gold, 0)
      }
      return 57
    }
    case 'astraldome': {
      base(30, 28)
      drum(10, 13, 1.6, 18, bone, slate, '#426995')
      door(13 * Math.cos(pi / 10))
      poly(0, 0, 20.6, 14, 8, 10, slate, 9)
      drum(10, 9, 28.6, 14, bone, gold, '#426995')
      poly(0, 0, 43.6, 10, 6, 10, '#284577', 8)
      poly(0, 0, 49.6, 8, 7, 10, '#284577', 2)
      poly(0, 0, 56.6, 2, 6, 8, gold, 0.8)
      // Объёмная восьмилучевая звезда, видимая с обеих сторон.
      const tip = (i: number) => {
        const r = i % 2 ? 3.4 : 9
        return at(Math.cos(i * pi / 8) * r, 0, 70 + Math.sin(i * pi / 8) * r)
      }
      for (let i = 0; i < 16; i++) for (const e of sides) P.solid.tri(tip(i), tip(i + 1), at(0, e * 2.4, 70), i % 2 ? gold : '#ffe094')
      windowAt(0, 13 * Math.cos(pi / 10), 0, 11, 4, 7.5, gold, '#426995')
      ring(10, 13.6, (_, __, a) => {
        const x = 13.6 * Math.sin(a + pi / 10), z = 13.6 * Math.cos(a + pi / 10)
        poly(x, z, 1.6, 1.8, 22, 6, ash)
        poly(x, z, 23.6, 1.8, 9, 6, gold, 0)
      })
      return 79
    }
    case 'claylantern': {
      base(34, 32, red)
      for (let i = 0; i < 4; i++) {
        const y = 1.6 + i * 13, r = 13 - i * 2
        drum(8, r, y, 8, '#b24e32', gold, '#512a23')
        lip(8, y + 9, r + 0.8, r + 4, oak)
        poly(0, 0, y + 9, r + 4, 1, 8, jade, r + 1)
        poly(0, 0, y + 10, r + 1, 3, 8, jade, r - 2)
        ring(8, r + 4, (_, __, a) => {
          const t = a + pi / 8
          line([(r + 4) * Math.sin(t), (r + 4) * Math.cos(t), y + 9], [(r + 5) * Math.sin(t), (r + 5) * Math.cos(t), y + 11], 0.45, gold)
        })
      }
      door(13 * Math.cos(pi / 8))
      windowAt(0, 13 * Math.cos(pi / 8), 0, 5, 3, 3.8, gold)
      poly(0, 0, 53.6, 5, 5, 12, red, 10)
      light(0, 0, 58.6, 7, 12)
      lip(12, 71.2, 7.6, 9, bronze)
      poly(0, 0, 71.2, 9, 5, 12, red, 2)
      poly(0, 0, 76.2, 2, 5, 8, gold, 0)
      return 81.2
    }
    case 'vaultclock': {
      base(29, 24)
      box(0, -1, 1.6, 26, 17.4, 18, '#b29778')
      door(8, bronze, 0, 1.6, 6)
      for (const e of sides) {
        for (let i = -2; i <= 2; i++) windowAt(e * 13, i * 3.4 - 1, e * pi / 2, 4, 2, 11)
        for (const x of [3, 7, 11]) {
          windowAt(x * e, 8, 0, 5, 2, 10, bronze)
          poly(e * x, 10.5, 1.6, 1.3, 1.4, 8, ash)
          poly(e * x, 10.5, 3, 0.86, 15, 8, bone)
          poly(e * x, 10.5, 18, 1, 1, 8, gold, 1.5)
        }
      }
      soffit(19, 0, 0, 14, 12, bronze)
      box(0, 0, 19, 28, 2, 24, bronze)
      box(0, 0, 21, 19, 17, 15, jade)
      soffit(38, 0, 0, 10.5, 8.5, bronze)
      box(0, 0, 38, 21, 1, 17, gold)
      for (const e of sides) {
        windowAt(e * 9.5, 0, e * pi / 2, 23, 5, 12)
        poly(e * 8, 0, 39, 2.4, 4, 10, bronze, 1)
      }
      disc(0, 7.5, 29.5, 8, gold)
      disc(0, 7.65, 29.5, 7.3, ink)
      ring(12, 6.4, (x, v) => line([x, 7.9, v + 29.5], [x * 0.86, 7.9, v * 0.86 + 29.5], 0.37, bone))
      line([0, 8, 29.5], [-3, 8, 32], 0.62, gold)
      line([0, 8, 29.5], [4.6, 8, 32.4], 0.4, gold)
      disc(0, 8.32, 29.5, 0.7, bronze)
      return 43
    }
  }
}

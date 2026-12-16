import type { CityCustomCtx, CustomMonInfo, StylePalette, V3 } from './customCtx'
import { orcSites } from './orcCampSites'

const camp = {
  timber: '#372b22', stone: '#736655', wall: '#63503c', shutter: ['#614635'],
  framed: false, floors: 0, pave: '#a6987b', lit: 0.3,
}

export const campStyles = {
  'orc-camp-fire': {
    ...camp, plaster: ['#76543d', '#846349', '#674f40'], roof: ['#663b30', '#51332a', '#7f4b39'],
    grass: '#8b815d', grass2: '#756e50', dirt: '#806244', tower: '#ae5936', pitch: 0.48, conifer: 0.45,
  },
  'orc-camp-covenant': {
    ...camp, plaster: ['#947351', '#846044', '#795b46'], roof: ['#866443', '#a17a4f', '#665039'],
    grass: '#a29059', grass2: '#8c7c53', dirt: '#9c7951', tower: '#b88b49', pitch: 0.44, conifer: 0.32,
  },
  'orc-camp-march': {
    ...camp, plaster: ['#5b5240', '#6f604b', '#574938'], roof: ['#505743', '#676e51', '#494938'],
    grass: '#88855c', grass2: '#70754d', dirt: '#827451', tower: '#838946', pitch: 0.58, conifer: 0.42,
  },
  'orc-camp-lodge': {
    ...camp, plaster: ['#755540', '#664c3d', '#846855'], roof: ['#483c33', '#68594c', '#574c3c'],
    grass: '#737b55', grass2: '#666c4a', dirt: '#78674e', tower: '#9d6243', pitch: 0.63, conifer: 0.67,
  },
  'orc-camp-tide': {
    ...camp, plaster: ['#665f52', '#7b6e59', '#58574d'], roof: ['#304a47', '#4b5e52', '#3b4543'],
    grass: '#748369', grass2: '#63775f', dirt: '#797565', tower: '#668c83', pitch: 0.55, conifer: 0.62,
  },
  'orc-camp-tourney': {
    ...camp, plaster: ['#786650', '#67513a', '#8e7254'], roof: ['#576277', '#3e4a5a', '#534c4b'],
    grass: '#8d815a', grass2: '#777751', dirt: '#856d51', tower: '#7389a0', pitch: 0.72, conifer: 0.66,
  },
  'orc-camp-ranks': {
    ...camp, plaster: ['#836854', '#765b48', '#916f54'], roof: ['#87634b', '#625341', '#785743'],
    grass: '#8e855b', grass2: '#797954', dirt: '#8b7352', tower: '#a08153', pitch: 0.52, conifer: 0.45,
  },
  'orc-camp-teeth': {
    ...camp, stone: '#898478', plaster: ['#968670', '#7d7061', '#a1907a'], roof: ['#696456', '#867965', '#54514a'],
    grass: '#929075', grass2: '#7b816c', dirt: '#8a806b', tower: '#c4b995', pitch: 0.46, conifer: 0.24,
  },
} satisfies Record<string, StylePalette>

export function customMonSize(name: string): [number, number] | null {
  return orcSites[name]?.span ?? null
}

export function buildCustomLandmark(ctx: CityCustomCtx, m: CustomMonInfo): number | null {
  const site = orcSites[m.name]
  if (!site) return null
  const { x, y, z, rot, L, W } = m
  const { st } = ctx
  const { solid, glow } = ctx.chunkAt(x, z)
  const u = Math.cos(rot), v = Math.sin(rot)
  const point = (a: number, b: number, h: number): V3 => [x + a * u - b * v, y + h, z + a * v + b * u]
  const box = (a: number, b: number, h: number, l: number, w: number, rise: number, color: string): void => {
    solid.box(...point(a, b, h), l, rise, w, color, rot)
  }
  const cylinder = (a: number, b: number, h: number, r: number, rise: number, color: string, radiusTop = r): void => {
    solid.cyl(...point(a, b, h), r, rise, 10, color, radiusTop, true, rot)
  }
  const footing = Math.min(-0.4, ...[-1, 1].flatMap(a => [-1, 1].map(b => {
    const [px, , pz] = point(a * L * 0.48, b * W * 0.48, 0)
    return ctx.heightAt(px, pz) - y - 0.15
  })))
  const roof = (a: number, b: number, h: number, l: number, w: number, rise: number): void => {
    const ridgeA = point(a - l / 2, b, h + rise), ridgeB = point(a + l / 2, b, h + rise)
    for (const side of [-1, 1]) {
      const eaveA = point(a - l / 2, b + side * w / 2, h), eaveB = point(a + l / 2, b + side * w / 2, h)
      const face: [V3, V3, V3, V3] = side < 0 ? [eaveA, ridgeA, ridgeB, eaveB] : [eaveB, ridgeB, ridgeA, eaveA]
      solid.quad(...face, st.roof[side < 0 ? 0 : 1])
    }
    solid.tri(point(a - l / 2, b - w / 2, h), point(a - l / 2, b + w / 2, h), ridgeA, st.wall)
    solid.tri(point(a + l / 2, b + w / 2, h), point(a + l / 2, b - w / 2, h), ridgeB, st.wall)
    box(a, b, h + rise - 0.07, l, 0.22, 0.24, st.timber)
  }

  if (site.form === 'ring' || site.form === 'hearth') {
    const r = Math.min(L, W) * 0.35
    cylinder(0, 0, footing, r, 0.16 - footing, st.pave)
    const count = site.form === 'hearth' ? 10 : 14
    for (let i = 0; i < count; i++) {
      const angle = 2 * Math.PI * i / count
      cylinder(Math.cos(angle) * r, Math.sin(angle) * r, 0.09, r * 0.15, 0.37 + i % 3 * 0.12, st.stone)
    }
    if (site.form === 'hearth') {
      cylinder(0, 0, 0.17, 1.35, 0.34, '#332a25')
      for (let i = 0; i < 5; i++) {
        const angle = i * 2 * Math.PI / 5
        solid.box(...point(0.54 * Math.cos(angle), 0.54 * Math.sin(angle), 0.48), 1.4, 0.25, 0.33, st.timber, rot + angle)
      }
      cylinder(0, 0, 0.7, 0.42, 0.76, '#e58a42', 0.04)
      glow.cyl(...point(0, 0, 0.72), 0.25, 0.52, 5, '#ffffff', 0)
      ctx.smokeSrc.push(point(0, 0, 1.5))
    } else {
      box(0, W * 0.27, 0.16, L * 0.26, 0.8, 0.66, st.tower)
    }
    return y + 1.55
  }

  if (site.form === 'stone' || site.form === 'ruin') {
    if (site.form === 'stone') {
      for (const side of [-1, 0, 1]) box(side * L * 0.24, 0, footing, L * 0.15, W * 0.2, 2.5 - Math.abs(side) * 0.9 - footing, st.stone)
    } else {
      box(0, -W * 0.35, footing, L * 0.86, 0.65, 1.35 - footing, st.stone)
      box(-L * 0.35, 0, footing, 0.68, W * 0.7, 0.78 - footing, st.stone)
      box(0, -W * 0.35, 1.35, L * 0.69, 0.38, 0.34, '#2e2520')
    }
    return y + 2.5
  }

  if (site.form === 'post') {
    const h = 4.3
    box(0, 0, footing, L * 0.75, W * 0.62, 0.12 - footing, st.stone)
    for (const a of [-0.32, 0.32]) for (const b of [-0.23, 0.23]) box(a * L, b * W, 0.12, 0.35, 0.35, h, st.timber)
    roof(0, 0, h, L * 0.78, W * 0.58, 1.35)
    cylinder(0, 0, 0.12, 0.52, h - 0.12, st.timber, 0.34)
    for (let i = 0; i < 6; i++) box(0, 0.39, 0.9 + i * 0.47, 0.61, 0.17, 0.1, st.tower)
    return y + h + 1.35
  }

  if (site.form === 'towers') {
    const positions = site.province === 3297 ? [-0.32, 0, 0.32] : [0]
    for (const side of positions) {
      const h = side === 0 ? 8.2 : 6.7
      const l = Math.min(L * 0.25, W * 0.65)
      box(side * L, 0, footing, l, l, h - footing, st.wall)
      box(side * L, 0, h - 0.4, l + 0.7, l + 0.7, 0.4, st.timber)
      roof(side * L, 0, h, l + 0.7, l + 0.7, 1.8)
      box(side * L, l * 0.51, h - 3.2, 0.76, 0.12, 1.2, st.tower)
    }
    return y + 10
  }

  const high = site.form === 'granary' ? 4.7 : site.form === 'lodge' ? 4.3 : 3.9
  const rise = Math.min(3.9, W * 0.3)
  box(0, 0, footing, L * 0.9, W * 0.76, 0.55 - footing, st.stone)
  box(0, -0.07 * W, 0.55, L * 0.87, W * 0.61, high - 0.55, st.plaster[0])
  for (const side of [-0.38, -0.24, 0.24, 0.38]) box(side * L, W * 0.33, 0.55, 0.29, 0.3, high - 0.55, st.timber)
  roof(0, 0, high, L * 0.96, W * 0.88, rise)
  box(0, W * 0.245, 0.55, Math.min(2.5, L * 0.16), 0.24, 2.05, st.timber)
  const plaques = site.province === 3621 ? 8 : site.form === 'lodge' ? 6 : 1
  for (let i = 0; i < plaques; i++) {
    const a = plaques === 1 ? 0 : L * ((i / (plaques - 1)) - 0.5) * 0.67
    box(a, W * 0.25, high - 1.03, plaques === 1 ? L * 0.29 : 0.52, 0.18, 0.55, st.tower)
  }
  if (m.name === 'Длинный дом Родов') {
    for (const [i, color] of ['#ad5339', '#c4b989', '#344957', '#7c893f'].entries()) {
      const a = [-.38, -.24, .24, .38][i] * L
      cylinder(a, W * .35, high - .8, .14, 2.4, st.timber)
      box(a, W * .35, high + .4, .44, .12, 1.15, color)
      cylinder(a, W * .35, high + 1.5, .22, .45, '#e1d2b3', .03)
    }
    cylinder(0, W * .28, high - .88, .33, .45, '#eadcbe', .23)
    cylinder(0, W * .3, high - 1.35, .04, .5, '#d4ba91', .22)
  }
  if (site.province === 3705) {
    // Большая Ложа. Два ствола за торцами и один за задней стеной.
    // Ветви тянутся к коньку выше кровли, перед дверью остаётся просвет.
    const tree = (a: number, b: number, h: number, phase: number): void => {
      const [tx, , tz] = point(a, b, 0)
      const ground = ctx.heightAt(tx, tz) - y
      ctx.blockProp(tx, tz, 1)
      cylinder(a, b, ground - 0.35, 1.18, 1.8, '#493726', 0.77)
      cylinder(a, b, ground + 1.4, 0.79, h - ground - 2, '#58402c', 0.42)
      const ring = (cx: number, cz: number, cy: number, r: number, angle: number): V3 =>
        point(cx + r * Math.cos(angle), cz + r * Math.sin(angle), cy)
      const sides = ctx.mobile ? 6 : 9
      for (let i = 0; i < 5; i++) {
        const angle = phase + i * Math.PI * 0.4
        const dx = Math.cos(angle), dz = Math.sin(angle)
        const reach = 2.8 + 0.6 * Math.sin(3 * angle) + 2.1 * Math.max(0, -(a * dx + b * dz) / Math.hypot(a, b))
        const cx = a + reach * dx, cz = b + reach * dz
        const cy = h + Math.sin(2 * angle)
        const leaves = ['#495c33', '#63753b', '#556838', '#748044', '#506637'][i]
        const root = point(a + 1.85 * dx, b + 1.85 * dz, ground - 0.08)
        const heel = point(a + 0.71 * dx, b + 0.71 * dz, ground + 1.9 + 0.5 * dz)
        solid.tri(root, heel, ring(a, b, ground - 0.15, 1.15, angle - 0.48), '#513b2a')
        solid.tri(root, ring(a, b, ground - 0.15, 1.15, angle + 0.48), heel, '#453323')
        const fork = (r: number): V3 => ring(a, b, h - 4.7 + i * 0.34, 0.4, r)
        const tip = (r: number): V3 => ring(cx, cz, cy, 0.18, r)
        const low = (r: number): V3 => ring(cx, cz, cy - 1.5, 2.65, r)
        const rim = (r: number): V3 => ring(cx, cz, cy + 0.5, 3.65 + 0.35 * Math.sin(3 * r + i), r)
        for (let j = 0; j < sides; j++) {
          const t = phase + j * 2 * Math.PI / sides, q = phase + (j + 1) * 2 * Math.PI / sides
          solid.quad(fork(t), tip(t), tip(q), fork(q), '#56412f')
          // Перекрывающиеся объёмы листвы, светлее сверху.
          solid.tri(point(cx, cz, cy - 2.1), low(t), low(q), leaves, 0.65)
          solid.quad(low(t), rim(t), rim(q), low(q), leaves, 0.87)
          solid.tri(rim(t), point(cx - dx, cz - dz, cy + 2.75), rim(q), leaves, 1.12)
        }
      }
    }
    const ridge = high + rise
    tree(-L / 2 - 2.3, -1.2, ridge + 4.5, 0.2)
    tree(L / 2 + 2.1, 0.6, ridge + 3.7, 0.74)
    tree(0.7, -W / 2 - 2.3, ridge + 5.9, 1.46)
  }
  return y + high + rise
}

export function buildCountryFeatures(): void {}

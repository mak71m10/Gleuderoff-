// Какие поселения строятся плотным городом, какого размера (по населению) и в какой манере (по культуре).
// Цифры профилей — из таблицы «Профиль и ключи движка» в docs/города/руководство-3d.md.
// front/deep — ширина фасада и глубина дома по зонам [центр, жилые кварталы, окраина], м.
// gap — [домов в ряду от, до, разрыв от, до]; once — в центре один проезд на квартал, дальше стена к стене.

const BASE = {
  front: [[5.2, 7.2], [5.8, 8], [6.5, 9]], deep: [[10, 13], [9, 11.5], [7.5, 10]],
  gap: [{ once: true, n: [4, 8], g: [2.4, 2.4] }, { n: [2, 5], g: [1.8, 3.2] }, { n: [1, 2], g: [2.4, 8] }],
  block: 37, cut: 52, main: 7, ring: 4.6, lane: 3.8, plaza: [1, 0.72], sheds: 1
}
const profile = (p) => ({ ...BASE, ...p })

export const PROFILES = {
  central: BASE,
  south: profile({
    front: [[4.8, 6.6], [5.2, 7.4], [6, 8.4]], deep: [[9.5, 12], [8.5, 11], [7.5, 9.5]],
    gap: [BASE.gap[0], { n: [4, 8], g: [1.2, 2.4] }, { n: [2, 4], g: [2, 5] }], block: 34, cut: 46, main: 6.5, ring: 4, lane: 3.2
  }),
  // арабский и персидский ориентир: дворовые дома стена к стене, узкие проезды, базар вытянут вдоль оси
  courtyard: profile({
    front: [[6.5, 9], [7, 9.5], [7.5, 10]], deep: [[8, 10.5], [8, 10], [7, 9]],
    gap: [BASE.gap[0], { once: true, n: [3, 6], g: [2.2, 2.2] }, { n: [3, 6], g: [2, 3.5] }], block: 33, cut: 44, main: 6.5, ring: 4, lane: 3, plaza: [1.25, 0.5], sheds: 1.9
  }),
  north: profile({
    front: [[6, 8.5], [6.5, 9], [7, 10]], deep: [[9.5, 13], [9, 12], [8, 11]],
    gap: [{ n: [2, 3], g: [1, 2.2] }, { n: [1, 2], g: [1.5, 4] }, { n: [1, 1], g: [3, 7] }], block: 40, cut: 54
  }),
  estate: profile({
    front: [[7.5, 10.5], [8, 11], [8, 11]], deep: [[8, 10], [7.5, 9.5], [7, 9]],
    gap: [{ n: [2, 3], g: [2, 3.5] }, { n: [1, 2], g: [2.5, 5] }, { n: [1, 1], g: [4, 9] }], block: 44, cut: 58, main: 8, sheds: 1.6
  }),
  asia: profile({
    front: [[6, 8.5], [6.5, 9], [7, 9.5]], deep: [[9, 12], [8.5, 11], [7.5, 10]],
    gap: [BASE.gap[0], { n: [3, 6], g: [1.5, 3] }, { n: [2, 3], g: [2, 5] }], main: 9, ring: 5, lane: 3.6, plaza: [1.15, 0.85]
  }),
  steppe: profile({
    front: [[7, 9.5], [7, 10], [7, 10]], deep: [[7, 9.5], [7, 9], [6.5, 8.5]],
    gap: [{ n: [1, 3], g: [3, 5] }, { n: [1, 2], g: [3.5, 7] }, { n: [1, 1], g: [4, 10] }], block: 46, cut: 60, main: 10, ring: 5.5, lane: 4.5, plaza: [1.3, 1], sheds: 1.4
  }),
  forest: profile({
    front: [[6, 8.5], [6, 9], [6, 9]], deep: [[8, 11], [8, 10], [7, 9.5]],
    gap: [{ n: [1, 3], g: [2, 4] }, { n: [1, 2], g: [2.5, 6] }, { n: [1, 1], g: [4, 10] }], block: 42, cut: 50, lane: 3.4, sheds: 0.6
  }),
  coast: profile({
    gap: [{ n: [3, 6], g: [1.5, 3] }, { n: [1, 3], g: [1.5, 4] }, { n: [1, 1], g: [3, 8] }], block: 38, main: 7.5
  })
}

const BY_STYLE = {
  south: 'south', kaya: 'south', lrsv: 'south', lyria: 'south', kagia: 'south', she: 'south', tos: 'south', noks: 'south', kalt: 'south', noronado: 'south', vuf: 'south',
  jaka: 'courtyard', yatagan: 'courtyard', dctm: 'courtyard', nall: 'courtyard', etow: 'courtyard',
  norse: 'north', viking: 'north', exile: 'north', chea: 'north',
  olek: 'estate', krec: 'estate', kogal: 'estate', tavar: 'estate',
  dzan: 'asia', odzukava: 'asia',
  orda: 'steppe',
  elf: 'forest', silva: 'forest',
  cray: 'coast', pavil: 'coast', pirt: 'coast'
}
// у государства без своего облика (empire) характер задаёт культура провинции
const BY_CULTURE = { elven: 'forest', eluin: 'forest', nordic: 'north', desert: 'courtyard', romance: 'south', kaltrans: 'south', cin: 'asia', yut: 'steppe' }

export const profileFor = (style, culture) => PROFILES[BY_STYLE[style] || ((!style || style === 'empire') && BY_CULTURE[culture]) || 'central']

// платформа на вершине, подземелья и вручную выверенные планы остаются на прежнем генераторе
const SKIP_STYLE = new Set(['kranz', 'deep', 'dwarf'])
const SKIP_SLUG = new Set(['tyanyan'])
const HAND = ['paradeFort', 'harborHeadland', 'churchSquare', 'alignRoadClearance', 'roadClearance']
const LIMITS = { town: [80, 600], port: [100, 800], city: [350, 1200], capital: [600, 1400] }

/** домов по населению провинции: растёт как корень, чтобы деревенский городок и столица различались, а телефон тянул */
export const housesFor = (pop, kind, fallback) => {
  const [lo, hi] = LIMITS[kind] ?? LIMITS.town
  return Math.max(lo, Math.min(hi, Math.round(pop > 0 ? 3 * Math.sqrt(pop) : fallback || lo)))
}

/** Переводит городки, города и порты на плотный генератор; вызывается из city-maps.mjs. */
export function applyDense(world, CITIES) {
  for (const c of CITIES) {
    if (c.custom !== 'city-organic.mjs' || !c.grow || c.grow.dense != null || c.ruins || c.style?.startsWith('orc-camp-') || c.grow.imperialFrontage) continue
    const ps = c.provId != null ? world.provinces.filter((x) => x.id === c.provId) : world.provinces.filter((x) => x.name === c.province)
    const p = ps.find((x) => x.settlement) ?? ps[0]
    const type = p?.settlement?.type
    if (!c.place && !['town', 'city', 'port'].includes(type)) continue
    if (!['road', 'cross', 'river', 'port', 'hill', 'castle'].includes(c.grow.type || 'road')) continue
    if (SKIP_STYLE.has(c.style) || SKIP_SLUG.has(c.slug) || HAND.some((k) => c.grow[k] != null)) continue
    const kind = c.place ? 'capital' : type
    const houses = housesFor(p?.pop, kind, c.grow.houses)
    const G = c.grow
    c.grow = {
      dense: true, houses, culture: p?.culture,
      type: G.type || 'road', axis: G.axis ?? 0,
      roads: Math.max(G.roads ?? 3, houses > 700 ? 4 : houses > 300 ? 3 : 2),
      ...(G.dirs ? { dirs: G.dirs } : {}), ...(G.water ? { water: G.water } : {}), ...(G.walls === 0 ? { walls: 0 } : {}),
      ...(G.seed != null ? { seed: G.seed } : {}), ...(G.citadelAngle != null ? { citadelAngle: G.citadelAngle } : {}),
      ...(G.templeAngle != null ? { templeAngle: G.templeAngle } : {})
    }
  }
}

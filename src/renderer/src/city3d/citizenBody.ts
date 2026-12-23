import type { Bone } from 'three'
import { Tailor, Surface as S, type Paint, type Weight, fade, circle } from './peopleMesh'
import { pattern, type Look } from './wardrobe'

const boot: Paint = ['#583928', S.Leather], sole: Paint = ['#30221e', S.Leather]
export function measure(l: Look) {
  const child = l.role === 'child', woman = l.role === 'woman'
  const strong = l.race.feats?.some(f => f === 'tusks' || f === 'crab')
  const roll = Math.imul(l.seed ^ (l.seed >>> 16), 0x45d9f3b) >>> 0
  const build = strong ? 2 : (roll >>> 20) % 4, age = child ? 0 : (roll >>> 25) % 7
  const old = age === 6
  const width = [.83, 1, 1.2, 1.09][build] * (woman ? .92 : child ? .94 : 1)
  const waist = [.124, .143, .157, .186][build] * (woman ? .9 : 1)
  const shoulder = .189 * width, hip = (woman ? .178 : .159) * [.93, 1, 1.04, 1.12][build]
  const lean = strong ? .064 : old ? .061 : .027
  const stature = .88 + .24 * ((roll >>> 8) % 101) / 100
  const neckWidth = strong ? .106 : woman || child ? .052 : .066
  const bend = old || strong && l.race.h > 1.3
  return { child, woman, old, width, waist, shoulder, hip, lean, build, stature, neckWidth, bend }
}

function mix(a: Bone, b: Bone, w: number): Weight[] { return [[a, 1 - w], [b, w]] }
type Section = [number, number, number, number?]

export function body(m: Tailor, l: Look, trunk: Bone, neck: Bone, root: Bone, skirt: Bone, cape: Bone) {
  const { width, waist, shoulder, hip, lean, woman, old, build, neckWidth, bend } = measure(l)
  const n = m.fine ? 24 : 12, k = n / 6, half = n / 2
  const skin: Paint = [l.skin, S.Skin], shirt: Paint = [l.cloth, S.Linen], pants: Paint = [l.legs, S.Linen]
  const cut = pattern(l)
  const trim: Paint = [l.trim, S.Braid], sash: Paint = [l.sash, S.Linen], metal: Paint = ['#9daab3', S.Steel]
  const belt: Paint = ['east', 'south'].includes(l.cut) ? sash : boot
  const apron: Paint = cut.artisan ? ['#855034', S.Leather] : ['#eedbb2', S.Linen]
  const coat: Paint = cut.guard ? metal : cut.vest ? sash : shirt
  const frontWidth = l.cut === 'east' ? 2 : 1
  const arms: { arm: Bone, elbow: Bone }[] = [], limbs: { hip: Bone, knee: Bone, foot: Bone }[] = []
  const sides = [-1, 1]
  for (const s of sides) {
    const arm = m.joint(trunk, s * (shoulder + .025), .511)
    arms.push({ arm, elbow: m.joint(arm, 0, -.29) })
    const thigh = m.joint(root, s * .098, .826), knee = m.joint(thigh, 0, -.4)
    limbs.push({ hip: thigh, knee, foot: m.joint(knee, 0, -.4) })
  }

  // Ряды от промежности до горловины. Боковые окна у груди имеют
  // ровно столько граничных рёбер, сколько в поперечнике рукава.
  const belly = build === 3 ? .036 : 0
  const rows: Section[] = [
    [-.064, hip, .113], [.022, hip + .006, .123], [.098, waist + .013, .112 + belly],
    [.15, waist, .106 + belly], [.205, waist + .004, .113 + belly, belly * .48],
    [.302, .156 * width, .12 + belly * .64, belly * .43],
    [.37, .145 * width, .129 + belly * .4], [.419, .178 * width, woman ? .151 : .134],
    [.474, .186 * width, .128], [.531, shoulder, .118],
    [.558, shoulder - .003, .103], [.588, .129 * width, .09, lean * .3],
    [.621, neckWidth + .023, .079, lean * .46], [.642, neckWidth + .007, .067, lean * .54],
    [.683, neckWidth, .061, lean * .8], [.727, neckWidth * .93, .06, lean]
  ]
  const levels = m.fine ? rows.map((_, i) => i) : [0, 2, 3, 5, 6, 8, 10, 12, 13, 15]
  const front = (s: number, u: number) => (n + s * (k + u)) % n
  const index = (j: number) => levels.indexOf(j)
  const torso = levels.map(j => {
    const [y, rx, rz, z = 0] = rows[j]
    return circle(n).map(([dx, dz], i) => {
      const side = dx > 0 ? 1 : 0, edge = Math.abs(Math.abs(i - half) - n / 4)
      if (j > 6 && j < 10 && edge < k / 2) return -1
      const delt = fade(.38, .54, y) * fade(.618, .55, y) * fade(.58, 1, Math.abs(dx))
      const weight = y < .09 ? mix(trunk, limbs[side].hip, fade(.09, -.09, y) * Math.abs(dx) * .8)
        : y > .61 ? mix(trunk, neck, fade(.612, .745, y)) : mix(trunk, arms[side].arm, delt * .45)
      const neckLine = fade(.58, .65, y)
      const ripple = .003 * Math.cos(i * 12 * Math.PI / n + y * 10)
      const layers = j > 12 ? [] : [.005 + ripple]
      if (j >= 2 && j <= 12) {
        layers.push(cut.vest ? .009 : .004)
        if (cut.apron && dz > .78 && j <= 7) layers.push(.006)
        if (j <= 3) layers.push(.014)
      }
      return m.dress(trunk, dx * rx, y - Number(old) * dx * dx * .012 * fade(.33, .56, y)
        - neckLine * fade(.68, .61, y) * .018 * Math.max(0, dz), z + dz * rz + (bend ? .042 : 0) * fade(.3, .65, y) + (j >= 13 ? .004 * Math.sin(5 * Math.acos(dz)) : 0), dx, dz, layers,
        j > 12 ? skin : shirt, i / n, (y + .07) / .83, j === 13 ? .61 : j === 4 ? .78 : .91 + .08 * dz + 8 * ripple, weight)
    })
  })
  for (let j = 1; j < levels.length; j++) {
    const window = levels[j] > 6 && levels[j] <= 10
    const level = levels[j]
    m.panel(torso[j - 1], torso[j], i => {
      const a = Math.min(i + .5, n - i - .5)
      if (window && Math.abs(a - n / 4) < k / 2) return null
      if (level > 12) return skin
      if (level === 12) return trim
      if (level <= 2) return pants
      if (level === 3) return a < 1 && m.fine ? trim : belt
      if (cut.apron && a <= k * .5 && level <= 7) return apron
      if (cut.vest && a < frontWidth) return shirt
      if (cut.rich && a < 2 || l.cut === 'east' && a < 1) return trim
      return coat
    }, (j - 1) / levels.length, j / levels.length)
  }
  // Подол крепится к общему нижнему краю пояса. Запас на ход
  // растёт от таза к коленям. Фартук, сумка и кайма занимают те же грани.
  let hem = torso[index(2)]
  m.audit?.hems.push(hem)
  for (let j = 0; j < index(2); j++) m.audit?.legs.push(...torso[j])
  const drop = cut.hem, long = !!l.skirt, skirtPaint: Paint = [l.skirt ?? l.cloth, S.Linen]
  const tiers = m.fine ? [.05, 0, -drop * .26, -drop * .56, -drop + .042, -drop + .014, -drop] : [0, -drop * .55, -drop + .039, -drop]
  for (const [j, y] of tiers.entries()) {
    const t = (.098 - y) / (.098 + drop)
    const ring = circle(n).map(([dx, dz], i) => {
      const ripple = (.004 + .011 * t) * Math.cos(2 * Math.PI * i * (m.fine ? 8 : 4) / n + t * .72)
      const r = Math.max(.206, hip + .028) + (long ? .078 : .024) * t + cut.flare * t
      const d = (.163 + Math.min(.165, Math.max(0, -y) * .53) + belly * .58) * (1 + .44 * dx * dx)
      const layers = [.018 + ripple]
      if (cut.apron && dz > .69) layers.push(.009)
      if (cut.bag && dx < -.65 && dz > .22 && dz < .76 && y > -.14) layers.push(.048 * fade(-.14, -.045, y))
      return m.dress(trunk, dx * r, y, dz * d, dx, dz, layers, skirtPaint, i / n, t, .89 + 8 * ripple, mix(trunk, skirt, t))
    })
    m.panel(ring, hem, i => {
      const a = (i + .5) * Math.PI * 2 / n
      if (cut.bag && m.fine && i >= n - 5 && i < n - 3 && j < 3) return j === 1 ? ['#70412a', S.Leather] : boot
      if (cut.apron && Math.cos(a) > .69) return j === tiers.length - 2 ? belt : apron
      return j === tiers.length - (m.fine ? 2 : 1) ? trim : skirtPaint
    }, 1 - t, 1 - j / tiers.length)
    m.audit?.hems.push(ring)
    hem = ring
  }
  if (cut.cape && !l.high && !l.race.feats?.some(f => ['wings', 'tail', 'tailThick'].includes(f))) {
    const count = k * 2
    // Верх плаща вшит в заднюю половину горловины.
    let prev = torso[index(12)].slice(half - k, half + k + 1).reverse()
    const length = .91 + cut.flare * 4
    for (const t of m.fine ? [.07, .145, .23, .42, .67, .95, 1] : [.14, .36, .67, 1]) {
      const row = Array.from({ length: count + 1 }, (_, i) => {
        const u = 2 * i / count - 1
        const wave = .019 * Math.sin(u * 10 + t * 2)
        return m.point(trunk, u * (.108 + .116 * fade(0, .15, t) + .082 * t),
          .602 - length * t - .02 * u * u,
          -.146 - .075 * fade(0, .18, t) - .235 * t * t + .023 * u * u + wave,
          sash, i / count, 1 - t, .93 + wave * 8, mix(trunk, cape, fade(0, .35, t)))
      })
      if (prev.length) m.panel(row, prev, i => i === count ? null : t === 1 ? trim : sash, 1 - t, 1, true)
      prev = row
    }
  }

  const bridge = Array.from({ length: k - 1 }, (_, i) => {
    const t = (i + 1) / k
    return m.point(trunk, 0, -.064 - .047 * Math.sin(Math.PI * t), .113 * (2 * t - 1), pants, .5, 1, .62,
      [[trunk, .44], [limbs[0].hip, .28], [limbs[1].hip, .28]])
  })

  for (const [side, s] of sides.entries()) {
    const { arm, elbow } = arms[side], { hip: thigh, knee, foot } = limbs[side]
    // Путь вдоль проймы, от передней середины по верху плеча.
    const edge = (u: number, v: number) => torso[index(6) + v][front(s, u)]
    let rim: number[] = []
    for (let i = 0; i < k; i++) rim.push(edge(0, i))
    for (let i = 0; i < k; i++) rim.push(edge(i, k))
    for (let i = 0; i < k; i++) rim.push(edge(k, k - i))
    for (let i = 0; i < k; i++) rim.push(edge(k - i, 0))
    rim = rim.slice(k / 2).concat(rim.slice(0, k / 2))
    const bicep = .057 * width
    const sleeve: Section[] = [
      [.461, bicep * .79, .074], [.422, bicep * .93, .075], [.377, bicep * .92, .071],
      [.325, bicep * .9, .061], [.26, .051, .056], [.225, .049, .051], [.188, .051, .053],
      [.143, .052, .054], [.077, .044, .046], [-.006, .032, .036], [-.032, .029, .034],
      [-.052, .024, .034], [-.093, .025, .048], [-.127, .023, .046], [-.147, .017, .041]
    ]
    const armLevels = m.fine ? sleeve.map((_, i) => i) : [1, 2, 4, 5, 7, 10, 12, 14]
    for (const j of armLevels) {
      const [y, r, d] = sleeve[j]
      const x = shoulder + .044 + fade(.48, .08, y) * .006
      const ring = circle(4 * k).map(([dx, dz], i) => {
        const h = y + (j < 3 ? (dx > 0 ? (.064 - j * .019) * dx : [.103, .073, .04][j] * dx) : 0)
        const w = y > .34 ? mix(trunk, arm, 1 - .23 * fade(.36, .56, h)) : mix(arm, elbow, fade(.317, .128, y))
        const layers = j > cut.sleeve ? [] : [.006 + cut.fullness * fade(.32, -.04, y) + .002 * Math.sin(i * 2.35 + j)]
        if (j === cut.sleeve || cut.guard && j < 2) layers.push(.007 * (1 + Math.min(0, dx) * .95))
        return m.dress(trunk, s * (x + dx * r - (j === 0 ? .016 : j === 1 ? .005 : 0) * Math.max(0, dx)), h, dz * d, s * dx, dz, layers, shirt, i / (4 * k), j / 15,
          j < 3 ? .86 + .14 * dx : .95, w)
      })
      const fabric = j > cut.sleeve + 1 ? skin : j > cut.sleeve ? coat : j === cut.sleeve ? trim : cut.guard && j < 3 ? metal : shirt
      if (j === 0) {
        // Промежуточный ряд обтекает дельтовидную мышцу.
        const shoulderLine = ring.map((id, i) => m.between(rim[i], id, .53, .009 * Math.max(0, circle(4 * k)[i][0])))
        m.panel(shoulderLine, rim, () => fabric, 0, .03, s < 0)
        rim = shoulderLine
      }
      m.panel(ring, rim, () => fabric, j / 16, (j + 1) / 16, s < 0)
      rim = ring
    }
    const tip = m.point(elbow, s * .017, -.378, 0, skin, .5, .5)
    m.strip(Array(4 * k).fill(tip), rim, s < 0)
    fingers(m, elbow, l, s)

    // Две половины одного кольца таза делят дугу промежности.
    const top = Array.from({ length: half + 1 }, (_, i) => torso[0][(n + s * i) % n]).concat(bridge)
    rim = top.slice(k / 2).concat(top.slice(0, k / 2))
    const barefoot = l.role === 'child' && l.seed % 3 === 0
    const shoeTop = cut.guard ? 7 : 7 + (l.seed >>> 6) % 4
    const leg: Section[] = [
      [-.137, .083, .101], [-.212, .082, .095], [-.312, .067, .078],
      [-.365, .058, .068], [-.4, .057, .064], [-.446, .057, .062],
      [-.504, .061, .067, -.007], [-.574, .059, .061, -.008], [-.606, .054, .056],
      [-.718, .042, .049], [-.775, .045, .054], [-.797, .048, .083, .021],
      [-.813, .054, .117, .05], [-.836, .058, .131, .062], [-.847, .06, .133, .062], [-.87, .06, .133, .062]
    ]
    for (const j of m.fine ? leg.map((_, i) => i) : [0, 2, 4, 6, 8, 10, 12, 13, 15]) {
      const [y, r, d, z = 0] = leg[j]
      const w = y > -.57 ? mix(thigh, knee, fade(-.303, -.497, y)) : mix(knee, foot, fade(-.71, -.798, y))
      const ring = circle(4 * k).map(([dx, dz], i) => {
        const shoe = j > 10, toe = shoe ? Math.max(0, dz) : 0
        return m.dress(trunk, s * (.098 + r * dx * (1 + toe * .3) - toe * .009), y, z + dz * d, s * dx, dz, j >= shoeTop && !barefoot ? [j === shoeTop ? .012 : .004] : [.003],
          j >= 14 ? sole : j >= 7 ? boot : pants, i / (4 * k), 1 + j / -16, .94, w)
      })
      m.audit?.legs.push(...ring)
      m.panel(ring, rim, () => barefoot && j >= 9 ? skin : j >= 15 ? sole : j > shoeTop ? boot : j === shoeTop ? belt : pants, 1 - (j + 1) / 16, 1 - j / 16, s < 0)
      rim = ring
    }
    const center = m.point(foot, 0, -.07, .062, barefoot ? skin : sole, .5, .5)
    m.strip(Array(4 * k).fill(center), rim, s < 0)
  }
  return { arms, limbs }
}

function fingers(m: Tailor, bone: Bone, l: Look, s: number) {
  if (l.race.feats?.includes('crab')) {
    for (const sign of [-1, 1]) m.loft(bone, l.skin, S.Skin, [
      [-.472, 0, 0, .026 * sign], [-.421, .032, .031, .056 * sign], [-.36, .047, .048, .042 * sign], [-.311, .018, .024]
    ], 10)
    return
  }
  if (m.fine) for (let j = 0; j < 4; j++) {
    const z = .032 - .021 * j, y = -.35 - [.073, .081, .075, .061][j]
    const bend = (l.role === 'guard' && s > 0 || l.calling === 'фонарщик' && s < 0) ? .026 : .006
    m.loft(bone, l.skin, S.Skin, [[y + bend * .55, 0, 0, z * 1.14, -s * bend], [y + .008 + bend * .42, .009, .009, z * 1.13, -s * bend * .71],
    [-.382, .01, .0098, z * 1.07, s * .014], [-.347, .011, .0105, z, s * .018]], 7)
  }
  m.loft(bone, l.skin, S.Skin, [[-.374, 0, 0, .052, -s * .015], [-.36, .011, .012, .055, -s * .012],
  [-.326, .016, .018, .043, -s * .005], [-.3, .01, .014, .026, s * .01]], 8)
}

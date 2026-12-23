import type { Bone } from 'three'
import { Tailor, Surface as S, type Paint, fade } from './peopleMesh'
import { measure } from './citizenBody'
import { pattern, type Look } from './wardrobe'

const bell = (v: number) => Math.exp(-v * v)

export function sculpt(m: Tailor, head: Bone, l: Look): Bone {
  const { race, skin, seed } = l, f = race.feats ?? []
  const { woman, child, old } = measure(l)
  const tusks = f.includes('tusks'), elf = f.includes('earsLong')
  let state = seed ^ 0x41c64e6d
  const vary = () => ((state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296 - .5) * 2
  const w = (elf ? .078 : woman ? .083 : tusks ? .1 : .09) + vary() * .006
  const height = (child ? .114 : .121) + vary() * .005
  const jaw = (tusks ? 1.05 : woman || elf ? .715 : .902) + vary() * .065
  const chin = .007 + vary() * .004, cheek = .009 + vary() * .003
  const bridge = tusks ? .021 : .012 + vary() * .003, nose = (tusks ? .012 : f.includes('earsBig') ? .051 : child ? .017 : woman ? .024 : .03) + vary() * .005
  const tip = -.029 + vary() * .005, mouth = (tusks ? .04 : .03) + vary() * .005
  const smile = vary() * .003 + (child ? .003 : .0015)
  const spacing = (f.includes('snout') || f.includes('beak') ? .041 : .033) + vary() * .002, opening = (child ? .006 : .005) + vary() * .0009
  const tilt = (elf ? .003 : .0007) + vary() * .0012, brow = .022 + vary() * .003
  const depth = .103 + vary() * .004, lips = (woman ? .0056 : .0043) + vary() * .0014
  const hair = old && !race.bald ? '#ab9e8e' : l.hair
  const eye = m.joint(head, 0, 0, 0)
  const flesh: Paint = [skin, S.Skin]
  // Профиль черепа. Угол ноль направлен вперёд. Подбородок,
  // переносица и глазницы входят в саму поверхность головы.
  const profile = [
    [-1, .19, .3, .052], [-.96, .4, .48, .04], [-.89, .70 * jaw, .69, .023],
    [-.76, .93 * jaw, .83, .009], [-.62, jaw, .92, .003], [-.52, .63 * jaw + .354, .953, .002],
    [-.43, .47 * jaw + .505, .97, .002], [-.34, .25 * jaw + .738, .994, 0], [-.285, .961, 1, 0],
    [-.235, .977, 1, 0], [-.17, .992, 1, 0], [-.09, 1, 1, 0], [0, .996, 1, 0],
    [.075, .99, 1, 0], [.16, .986, 1.016, 0], [.25, .99, 1.023, -.002],
    [.4, 1, 1.02, -.006], [.56, .964, .978, -.009], [.72, .87, .86, -.011],
    [.85, .682, .675, -.013], [.96, .407, .4, -.014], [1.012, 0, 0, -.015]
  ]
  function sculptZ(x: number, y: number) {
    const u = Math.abs(x)
    const socket = bell((u - spacing) / .022)
    const ridge = bell(x / bridge)
    return cheek * bell((u - .048) / .029) * bell((y + .021) / .019)
      + socket * ((woman ? .006 : .009) * bell((y - .021) / .012) - .008 * bell(y / .013))
      + nose * (.82 * ridge * bell((y - tip) / .014) + .48 * bell(x / (bridge * .76)) * bell((y + .007) / .027))
      + .008 * bell((u - .012) / .006) * bell((y - tip + .005) / .006)
      + .006 * bell(x / .027) * bell((y + .057) / .016)
      + chin * bell(x / .028) * bell((y + .101) / .018)
      + (tusks ? .022 : 0) * bell((y + .068) / .044)
  }
  const front = (x: number, y: number) => {
    const h = y / height
    let j = 0
    while (j < profile.length - 2 && profile[j + 1][0] < h) j++
    const a = profile[j], b = profile[j + 1], t = (h - a[0]) / (b[0] - a[0])
    const lerp = (i: number) => a[i] + t * (b[i] - a[i])
    return lerp(3) + lerp(2) * depth * Math.sqrt(Math.max(0, 1 - (x / (w * lerp(1))) ** 2)) + sculptZ(x, y)
  }
  let prev: number[] = []
  const n = m.fine ? 44 : 12
  for (const j of m.fine ? profile.map((_, i) => i) : [0, 3, 6, 9, 12, 15, 17, 19, 21]) {
    const [h, r, d, z] = profile[j], y = h * height
    const row = r === 0 ? Array(n).fill(m.point(head, 0, y, z, flesh, .5, 1)) :
      Array.from({ length: n }, (_, i) => {
        // Более частые меридианы возле носа.
        const theta = Math.PI * (2 * i / n - 1), a = theta - .54 * Math.sin(theta)
        const x = w * r * Math.sin(a), c = Math.cos(a)
        const dz = c > 0 ? sculptZ(x, y) * fade(0, .45, c) : 0
        const shade = old && c > .48 && [5, 11, 15, 17].includes(j) ? .89 : 1
        return m.point(head, x, y, z + depth * d * c + dz, [skin, S.Face], .5 + a / (2 * Math.PI), .5 + h * .48, shade)
      })
    if (prev.length) m.strip(prev, row)
    else m.strip(Array(n).fill(m.point(head, 0, y - .002, z, flesh, .5, 0)), row)
    prev = row
  }

  // Полосы точно следуют профилю. Рисунок радужки и блик находятся
  // в атласе. Верхнее и нижнее веки смыкаются вместе с глазом.
  function line(bone: Bone, paint: Paint, x0: number, rx: number, curve: (t: number) => number,
    thick: (t: number) => number, offset: number, count = 10) {
    const strip = (v: number) => Array.from({ length: count + 1 }, (_, i) => {
      const t = 2 * i / count - 1, x = x0 + rx * t, y = curve(t) + v * thick(t)
      return m.point(bone, x, y, front(x, y) + offset, paint, i / count, (v + 1) * .5)
    })
    m.strip(strip(-1), strip(1), false, i => i === count)
  }
  for (const s of [-1, 1]) {
    const x = s * spacing, arc = (t: number) => Math.max(.035, 1 - t * t)
    const gaze = (t: number) => s * t * tilt + .0006 * arc(t)
    if (m.fine) {
      line(eye, ['#ffffff', S.Iris], x, elf ? .017 : .015, gaze, t => opening * arc(t), .002)
      for (const v of [-1, 1]) line(eye, [v > 0 ? '#52332b' : skin, S.Plain], x, elf ? .0175 : .0155,
        t => gaze(t) + v * (opening + .0008) * arc(t), t => .00035 + .0011 * arc(t), .0028)
      line(head, [race.bald ? '#57392b' : hair, S.Plain], x, .021, t => brow + .004 * arc(t) - .002 * s * t,
        t => .0002 + (woman ? .002 : .003) * Math.sqrt(arc(t)), .0017)
      if (old) for (const y of [.037, .046, -.014]) line(head, [skin, S.Face], x, .018, t => y + .002 * arc(t), () => .00055, .001, 6)
    } else line(eye, ['#392a27', S.Plain], x, .014, gaze, t => .005 * arc(t), .004, 4)
    if (elf || f.includes('earsBig') || tusks) {
      const size = f.includes('earsBig') ? .105 : elf ? .062 : .077
      m.loft(head, skin, S.Skin, [[-.038, .011, .014, 0, s * w], [.003, .024, .021, -.006, s * (w + .014)],
      [.034, .019, .016, -.024, s * (w + size * .6)], [elf ? .082 : .056, 0, 0, elf ? -.106 : -.06, s * (w + size)]], 9)
    } else if (f.includes('earsCat')) m.loft(head, hair, S.Hair, [[.048, .033, .036, 0, s * .064], [.16, 0, 0, 0, s * .097]], 9)
    else m.oval(head, skin, S.Skin, s * w, -.012, -.005, .014, .032, .016, 8)
    if (tusks) m.loft(head, '#f4e3ba', S.Plain, [[-.079, 0, 0, .108, s * .023], [-.067, .01, .014, .122, s * .026], [-.055, .008, .01, .135, s * .028], [-.039, .005, .006, .142, s * .027], [-.028, 0, 0, .144, s * .023]], 10)
    if (f.includes('horns') || f.includes('hornsBig')) m.loft(head, '#ceb894', S.Leather, [
      [.064, .036, .04, 0, .061 * s], [.133, .027, .028, -.02, .108 * s], [.183, .019, .02, -.05, .118 * s],
      [f.includes('hornsBig') ? .263 : .218, 0, 0, -.08, .088 * s]], 9)
  }
  if (f.includes('snout')) {
    m.loft(head, skin, S.Skin, [[-.096, 0, 0, .11], [-.08, .04, .055, .12],
    [-.055, .052, .076, .124], [-.032, .048, .082, .127], [-.018, .027, .059, .111], [-.009, 0, 0, .09]], 14)
    m.loft(head, '#40352d', S.Plain, [[-.063, .043, .071, .124], [-.059, .047, .074, .124]], 14)
    if (m.fine) for (const s of [-1, 1]) m.oval(head, '#40352d', S.Plain, s * .017, -.029, .199, .006, .003, .003, 6)
  } else if (f.includes('beak')) {
    m.loft(head, '#dfa449', S.Plain, [[-.082, 0, 0, .206], [-.053, .028, .05, .158],
    [-.032, .05, .076, .14], [-.018, .037, .061, .118], [-.006, .013, .031, .101], [.004, 0, 0, .082]], 14)
  } else if (f.includes('earsCat') && !tusks) {
    for (const s of [-1, 1]) m.oval(head, skin, S.Skin, s * .016, -.052, .106, .022, .019, .027, 9)
    m.loft(head, '#503633', S.Plain, [[-.051, 0, 0, .135], [-.038, .015, .008, .127], [-.034, .009, .006, .124]], 9)
  }
  else if (m.fine) {
    const mouthY = (t: number) => -.056 + smile * t * t - .001 * bell(t * 6)
    line(head, [tusks ? '#594339' : '#ae6558', S.Plain], 0, mouth, mouthY, t => lips * (1.12 - t * t), .0022)
    line(head, ['#643732', S.Plain], 0, mouth, mouthY, t => .0003 + .0007 * (1 - t * t), .0028)
    for (const s of [-1, 1]) line(head, ['#724636', S.Plain], .01 * s, .0033, () => tip - .008, t => .0014 * (1.1 - t * t), .0014, 5)
  }
  headdress(m, head, l, hair, w, height)
  return eye
}

// Длина у затылка, объём, направление пробора, длина виска, пучок/косы.
const styles = [
  [.05, .006, 0, .012, 0], [.079, .012, 1, .026, 0], [.089, .018, -1, .048, 0],
  [.106, .023, 0, .057, 0], [.13, .016, 1, .081, 0], [.085, .009, -1, .02, 1],
  [.121, .011, 0, .093, 2], [.098, .013, 1, .055, 3], [.071, .027, -1, .035, 0],
  [.144, .022, 0, .118, 0], [.065, .017, 1, .014, 1], [.119, .018, -1, .079, 3],
  [.139, .01, 1, .11, 2], [.093, .025, 0, .049, 1], [.151, .021, -1, .12, 3],
  [.11, .012, 1, .087, 1]
]
function headdress(m: Tailor, head: Bone, l: Look, hair: string, w: number, h: number) {
  const { seed, role, race } = l, f = race.feats ?? []
  const hat = f.some(v => ['horns', 'hornsBig', 'leaves', 'earsCat', 'beak', 'snout'].includes(v)) ? '' : pattern(l).hat
  const k = (Math.imul(seed ^ 0xc59, 0x45d9f3b) >>> 16)
  const [length, bulk, part, temple, knot] = styles[(k + (role === 'woman' ? 6 : 0)) % styles.length]
  if (!race.bald && !f.includes('beak') && hat !== 'hood') {
    const volume = hat ? .007 : bulk + .005
    const n = m.fine ? 40 : 10, rows = m.fine ? 9 : 4
    let prev: number[] = []
    for (let j = 0; j <= rows; j++) {
      const v = j / rows
      const ring = j === rows ? Array(n).fill(m.point(head, 0, h + volume, -.012, [hair, S.Hair], .5, 1)) :
        Array.from({ length: n }, (_, i) => {
          const a = Math.PI * (2 * i / n - 1), c = Math.cos(a), s = Math.sin(a)
          const line = c > 0 ? -temple + (.067 + temple) * fade(.12, .81, c) + .012 * part * s - .004 * Math.cos(a * 4)
            : -temple + (length - temple) * c
          const y = line + (h + volume - line) * Math.sin(v * Math.PI / 2) + .004 * Math.sin(6 * a + part * v * 3) * fade(.3, -.05, v)
          const r = Math.sqrt(1 - (Math.max(0, y) / (h + volume)) ** 2) * (1 - .16 * fade(.02, -.115, y)) * (1 - .092 * fade(.24, 0, v))
          const wave = volume * (.87 + .11 * Math.cos(9 * a + part * v * 3))
          return m.point(head, (w + wave + .01) * r * s + .008 * part * v * (1 - v), y,
            -.012 + (.126 + wave) * c * r, [hair, S.Hair], i / n, v, .74 + .25 * v)
        })
      if (j) m.strip(prev, ring)
      prev = ring
    }
    if (m.fine && !hat) for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const x = s * (w + volume * .54 - .013 * j), z = .023 + j * .026
        m.loft(head, hair, S.Hair, [
          [-temple * .63 + .035 * j, 0, 0, z, x], [.021 + j * .017, .011, .019, z, x],
          [.063 + j * .012, .014, .021, z - .005, x * .85], [.089 + j * .005, .021, .022, z - .018, x * .54], [h + volume * .88, 0, 0, z * .43, part * .017]
        ], 7)
      }
    }
    if (!hat && knot === 1) m.oval(head, hair, S.Hair, 0, .091, -.099, .059, .059, .065, 12)
    if (!hat && knot >= 2) for (const s of knot === 2 ? [-1, 1] : [0]) {
      const x = s * .078
      m.loft(head, hair, S.Hair, [[-.279, 0, 0, -.16, x], [-.231, .02, .021, -.161, x],
      [-.134, .032, .031, -.127, x], [-.051, .042, .047, -.095, x], [.05, .034, .046, -.067, x]], 10, .003)
    }

    const big = f.includes('beardBig')
    if (role !== 'child' && role !== 'woman' && !f.includes('tusks') && !f.includes('earsCat') && (big || f.includes('beard') || (!f.includes('earsLong') && k % 3 === 0))) {
      const style = (k >>> 4) % 8
      const len = [.022, .052, .082, .122, .069, .094, .048, .155][style] + (big ? .108 : 0)
      const count = m.fine ? 11 : 5
      for (let i = 0; i < count; i++) {
        const u = (i / (count - 1) - .5) * 2, t = Math.abs(u), a = u * (style === 4 ? .65 : 1.28)
        const x = Math.sin(a) * w, z = .106 * Math.cos(a)
        const r = m.fine ? .016 : .027
        const split = style === 3 || style === 6
        const y = -h - len * (1 - (split ? .56 * bell(u * 4) : .73 * t * t)) + .008 * Math.cos(17 * u)
        m.loft(head, hair, S.Hair, [
          [y, 0, 0, z + .008 + len * .31, x * (split ? .91 : .58)],
          [y + .017, r * .8, r, z + .009 + len * .27, x * .8],
          [-.096, r * 1.22, r * 1.4, z - .007, x * .92],
          [-.081 + .046 * t ** 3, r * .87, r * .84, z - .014, x * .94], [-.065 + .055 * t ** 3, 0, 0, z - .028, x * .83]
        ], 6)
      }
      for (const s of [-1, 1]) m.loft(head, hair, S.Hair, [[-.073, 0, 0, .104, .037 * s],
      [-.056, .02, .012, .112, .024 * s], [-.049, .016, .009, .112, .015 * s], [-.044, 0, 0, .105, .003 * s]], 8)
    }
  }
  if (hat) {
    const n = m.fine ? 32 : 12
    const hood = hat === 'hood', helm = hat === 'helm', cone = hat === 'cone', brim = hat === 'brim'
    const fabric: Paint = helm ? ['#a6b0bd', S.Steel] : cone ? ['#cca36b', S.Linen] : [hat === 'wrap' ? '#f0d7b2' : l.cloth, S.Linen]
    const edge: Paint = [l.trim, S.Braid]
    const r = brim ? .196 : cone ? .253 : helm ? .132 : hood ? .137 : .145
    const rows = hood ? [[.07, 1], [.085, 1.015], [.107, .99], [.136, .92], [.168, .73], [.187, .5], [.194, .24], [.197, 0]]
      : cone ? [[.045, .53], [.065, 1], [.073, 1], [.114, .73], [.22, 0]]
        : brim ? [[.047, .62], [.059, 1], [.068, 1], [.074, .68], [.108, .667], [.16, .592], [.173, .48], [.18, 0]]
          : [[.047, .97], [.069, 1], [.093, helm ? .98 : 1.04], [.124, .94], [.152, .76], [.171, .49], [.18, 0]]
    let prev: number[] = []
    if (!hood) rows.unshift([.042, .081 / r])
    for (let j = 0; j < rows.length; j++) {
      if (!m.fine && j > 2 && j % 2 && j < rows.length - 1) continue
      const [y, scale] = rows[j]
      const row = !scale ? Array(n).fill(m.point(head, 0, y, hood ? -.068 : 0, fabric, .5, 1)) :
        Array.from({ length: n }, (_, i) => {
          const a = Math.PI * 2 * i / n, c = Math.cos(a), u = Math.sin(a)
          const back = hood ? fade(.83, .23, c) : 0
          const tuck = back * (1 - j / (rows.length - 1))
          return m.point(head, u * (r * scale + .019 * tuck) + (hat === 'cap' ? .028 * j / rows.length : 0),
            y - .212 * tuck, c * (r + .026) * scale - .047 * back - .011, [l.cloth, S.Linen], i / n, j / rows.length)
        })
      if (prev.length) m.panel(prev, row, () => j === (hood ? 1 : brim || cone ? 3 : 2) ? edge : fabric, (j - 1) / rows.length, j / rows.length)
      prev = row
    }
  }
  if (f.includes('leaves')) for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, x = Math.sin(a), z = Math.cos(a)
    m.loft(head, i % 2 ? '#527337' : '#78974c', S.Linen, [[.024, 0, 0, z * .075, x * .076],
    [.11, .048, .043, z * .068, x * .066], [.17 + .045 * (i % 2), 0, 0, z * .123, x * .127]], 8)
  }
}

import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Дальние жители: те же покатые плечи, что вблизи, но без костей.
// Каждая часть собрана из колец с общими нормалями, поэтому граней не видно.

/** Кольцо: x, y, z центра, полуширина, полуглубина */
type Ring = [number, number, number, number, number]

function loft(rings: Ring[], n: number, color = '#ffffff'): T.BufferGeometry {
  const pos: number[] = [], idx: number[] = []
  for (const [x, y, z, w, d] of rings) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    pos.push(x + Math.sin(a) * w, y, z + Math.cos(a) * d)
  }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i, b = r * n + (i + 1) % n
    idx.push(a, b, b + n, a, b + n, a + n)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return paint(g, color)
}

function paint(g: T.BufferGeometry, color: string): T.BufferGeometry {
  const c = new T.Color(color), n = g.getAttribute('position').count
  g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3))
  g.deleteAttribute('uv')
  return g
}

const ball = (x: number, y: number, z: number, w: number, h: number, d: number, color = '#ffffff', n = 8): T.BufferGeometry =>
  paint(new T.SphereGeometry(1, n, Math.max(5, n - 2)).scale(w, h, d).translate(x, y, z), color)

/** Сужающийся отросток от a к b: рог, ухо, хвост, клык */
function spike(a: number[], b: number[], w: number, d: number, bend = 0, color = '#ffffff'): T.BufferGeometry {
  const from = new T.Vector3(...a), to = new T.Vector3(...b), len = from.distanceTo(to)
  const g = loft([[0, 0, 0, w, d], [0, len * .4, bend, w * .74, d * .74], [0, len * .75, bend * .8, w * .4, d * .4], [0, len, 0, .003, .003]], 6, color)
  return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), to.sub(from).normalize())).translate(from.x, from.y, from.z)
}

function join(...parts: T.BufferGeometry[]): T.BufferGeometry {
  const g = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return g
}

const pair = (f: (s: number) => T.BufferGeometry[]): T.BufferGeometry => join(...f(-1), ...f(1))

export const farTorso = (): T.BufferGeometry => join(
  // подол рубахи, пояс, грудь, скат плеч к шее
  loft([[0, .7, 0, .2, .15], [0, .84, 0, .185, .135], [0, .98, .005, .158, .115], [0, 1.14, .01, .19, .13], [0, 1.27, .005, .2, .125], [0, 1.345, 0, .15, .1], [0, 1.4, 0, .066, .062]], 10),
  ...[-1, 1].map((s) => loft([[s * .285, .8, .05, .034, .038], [s * .28, .92, .025, .044, .047], [s * .255, 1.08, 0, .053, .056], [s * .215, 1.24, 0, .064, .066], [s * .165, 1.335, 0, .05, .055], [s * .12, 1.36, 0, .003, .003]], 7, '#f1f1f1'))
)

export const farHead = (): T.BufferGeometry => join(
  loft([[0, 1.36, 0, .055, .055], [0, 1.44, .004, .05, .052]], 7),
  // подбородок уже скул, затылок круглый
  loft([[0, 1.415, .03, .003, .003], [0, 1.43, .03, .045, .045], [0, 1.475, .018, .078, .085], [0, 1.54, .006, .092, .104], [0, 1.6, 0, .09, .105], [0, 1.65, -.005, .062, .076], [0, 1.673, -.005, .003, .003]], 9),
  // кисти рук того же цвета, что лицо
  ...[-1, 1].map((s) => ball(s * .287, .755, .06, .032, .056, .04, '#ffffff', 6))
)

export const farHair = (): T.BufferGeometry =>
  loft([[0, 1.5, -.055, .07, .06], [0, 1.555, -.032, .1, .09], [0, 1.61, -.016, .102, .108], [0, 1.655, -.01, .078, .09], [0, 1.688, -.01, .003, .003]], 9)

export const farLong = (): T.BufferGeometry =>
  loft([[0, 1.16, -.13, .04, .02], [0, 1.27, -.125, .085, .035], [0, 1.42, -.095, .098, .05], [0, 1.56, -.055, .098, .07], [0, 1.64, -.03, .05, .05]], 8)

export const farSkirt = (): T.BufferGeometry =>
  loft([[0, .035, 0, .3, .27], [0, .22, 0, .272, .24], [0, .5, 0, .225, .185], [0, .74, 0, .19, .14], [0, .9, 0, .163, .12]], 12)

/** Нога подвешена в тазу: ноль сверху */
export const farLeg = (): T.BufferGeometry => join(
  loft([[0, -.76, 0, .042, .048], [0, -.56, -.008, .058, .064], [0, -.4, .004, .056, .06], [0, -.18, 0, .076, .08], [0, 0, 0, .082, .088]], 7),
  ball(0, -.785, .04, .05, .04, .115, '#8d7a68', 6)
)

export const farGear = (): T.BufferGeometry => join(
  loft([[0, 1.565, -.005, .118, .13], [0, 1.6, -.005, .112, .124], [0, 1.67, -.005, .082, .092], [0, 1.72, -.005, .003, .003]], 9, '#8a8a90'),
  loft([[.32, 0, .1, .017, .017], [.32, 2.2, .1, .015, .015]], 6, '#4a3522'),
  loft([[.32, 2.18, .1, .012, .012], [.32, 2.26, .1, .042, .014], [.32, 2.46, .1, .003, .003]], 6, '#b8b8c0'),
  ball(-.325, .98, .1, .03, .27, .2, '#7a2f2f', 9)
)

export const FAR_FEATURES: Record<string, () => T.BufferGeometry> = {
  earsLong: () => pair((s) => [spike([s * .085, 1.535, 0], [s * .27, 1.65, -.07], .034, .014)]),
  earsBig: () => pair((s) => [spike([s * .08, 1.53, 0], [s * .34, 1.58, -.04], .058, .018)]),
  earsCat: () => pair((s) => [spike([s * .062, 1.635, 0], [s * .085, 1.77, 0], .042, .022)]),
  beard: () => loft([[0, 1.31, .085, .012, .012], [0, 1.38, .085, .05, .034], [0, 1.45, .066, .076, .056], [0, 1.5, .05, .08, .06]], 8),
  beardBig: () => loft([[0, .98, .15, .012, .012], [0, 1.12, .15, .07, .035], [0, 1.3, .115, .1, .048], [0, 1.43, .072, .092, .062], [0, 1.5, .05, .082, .062]], 9),
  horns: () => pair((s) => [spike([s * .055, 1.63, .02], [s * .1, 1.84, -.03], .024, .024, .025, '#d8cdb0')]),
  hornsBig: () => pair((s) => [spike([s * .06, 1.62, 0], [s * .17, 1.95, -.06], .042, .042, .06, '#d8cdb0')]),
  tail: () => spike([0, .88, -.1], [0, .36, -.75], .04, .04, -.08),
  tailThick: () => spike([0, .86, -.06], [0, .1, -1.05], .1, .1, -.12),
  tusks: () => pair((s) => [spike([s * .036, 1.455, .1], [s * .045, 1.53, .122], .011, .011, 0, '#efe8d0')]),
  snout: () => join(ball(0, 1.5, .125, .055, .042, .115), ball(0, 1.465, .105, .046, .022, .095, '#dcdcdc')),
  beak: () => spike([0, 1.53, .075], [0, 1.47, .25], .038, .03, .012, '#d9a441'),
  wings: () => pair((s) => [0, 1, 2, 3, 4].map((i) =>
    spike([s * (.08 + i * .035), 1.3 - i * .02, -.12], [s * (.72 - i * .1), 1.2 - i * .19, -.32 + i * .015], .085, .012))),
  leaves: () => join(...[0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = i * .9
    return spike([Math.sin(a) * .05, 1.62, Math.cos(a) * .05], [Math.sin(a) * .16, 1.8 + (i % 3) * .035, Math.cos(a) * .16], .042, .014, 0, i % 2 ? '#4f8a38' : '#5f9a40')
  })),
  crab: () => join(loft([[0, .8, 0, .3, .26], [0, .92, 0, .46, .38], [0, 1.08, 0, .44, .36], [0, 1.24, 0, .24, .2], [0, 1.28, 0, .003, .003]], 12),
    ...[-1, 1].map((s) => ball(s * .5, 1, .3, .075, .075, .2, '#ececec')), ...[-1, 1].map((s) => ball(s * .5, 1.02, .52, .12, .1, .15)))
}

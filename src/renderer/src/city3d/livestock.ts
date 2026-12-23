import type { BufferGeometry } from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Bucket } from '../city3d'
type Point = [number, number, number]

function oval(b: Bucket, color: string, x: number, y: number, z: number, w: number, h: number, d: number, lean = 0): void {
  function pt(i: number, j: number): Point {
    const a = i * Math.PI / 6, l = j * Math.PI / 7
    return [x + w * Math.sin(a) * Math.sin(l), y - h * Math.cos(l), z + d * Math.cos(a) * Math.sin(l) - lean * Math.cos(l)]
  }
  for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) b.quad(pt(i,j), pt(i+1,j), pt(i+1,j+1), pt(i,j+1), color)
}

/** Мягкие бока без граней; острые кромки вроде копыт и ушей остаются */
export const soft = (g: BufferGeometry): BufferGeometry => toCreasedNormals(g, 1.05)

export function sheep(b: Bucket): void {
  oval(b, '#ffffff', 0, .56, 0, .27, .25, .43)
  // завитки руна по бокам и на загривке
  for (let i = 0; i < 9; i++) {
    const s = i % 3 - 1
    oval(b, '#f6f3ec', s * .155, .64 - Math.abs(s) * .07, (Math.floor(i / 3) - 1) * .245, .135, .14, .165)
  }
  oval(b, '#3a332c', 0, .7, .515, .082, .098, .152, .035)
  oval(b, '#ffffff', 0, .785, .45, .095, .068, .09)
  for (const s of [-1, 1]) {
    oval(b, '#3a332c', s * .125, .73, .47, .065, .025, .034)
    for (const z of [-.26, .27]) b.cyl(s * .13, 0, z, .028, .42, 7, '#3a332c', .046)
  }
}

export function cow(b: Bucket): void {
  oval(b, '#ffffff', 0, .98, 0, .345, .35, .79)
  oval(b, '#ffffff', 0, 1.06, .56, .25, .3, .36)
  oval(b, '#ffffff', 0, 1.2, .93, .148, .165, .27, .07)
  oval(b, '#c9a58f', 0, 1.115, 1.12, .108, .095, .115)
  oval(b, '#d9b0a0', 0, .68, -.33, .16, .11, .17)
  oval(b, '#4a3a30', 0, .74, -.79, .035, .31, .035)
  for (const s of [-1, 1]) {
    oval(b, '#ffffff', s * .22, 1.27, .82, .11, .035, .055)
    b.cyl(s * .115, 1.3, .84, .033, .2, 7, '#e6dcc0', 0)
    oval(b, '#201811', s * .132, 1.24, 1.01, .02, .024, .028)
    for (const z of [-.5, .52]) { b.cyl(s * .2, .09, z, .055, .74, 8, '#ffffff', .092); b.cyl(s * .2, 0, z, .068, .1, 8, '#352620', .056) }
  }
}

export function cat(b: Bucket): void {
  oval(b,'#bf7743',0,.23,0,.09,.102,.234)
  oval(b,'#c68452',0,.324,.19,.099,.096,.091)
  oval(b,'#f3d9b0',0,.296,.26,.062,.047,.045)
  for (const s of [-1,1]) {
    b.cyl(s*.058,.389,.18,.048,.077,4,'#7c4832',0)
    b.box(s*.044,.326,.266,.022,.023,.02,'#20382e')
    for (const z of [-.135,.145]) b.cyl(s*.055,0,z,.021,.214,5,'#f1dbc0',.037)
  }
  b.cyl(0,.213,-.206,.026,.29,5,'#b76638')
  b.cyl(0,.494,-.206,.024,.075,5,'#f5d6b3')
}

export function pigeon(b: Bucket): void {
  oval(b,'#82909d',0,.116,0,.073,.071,.139,.032)
  b.cyl(0,.125,.082,.062,.105,7,'#36545b',.046)
  b.cyl(0,.216,.088,.05,.058,7,'#526273',.039)
  b.box(0,.231,.151,.018,.017,.056,'#ad7f54')
  for (const s of [-1,1]) {
    b.box(s*.039,0,.02,.012,.08,.019,'#99462f')
    oval(b,'#536073',s*.055,.134,-.052,.033,.046,.138,.047)
  }
}

export function hen(b: Bucket): void {
  oval(b, '#ffffff', 0, .195, 0, .116, .117, .177)
  oval(b, '#ffffff', 0, .308, .122, .06, .105, .062, .034)
  oval(b, '#bf3220', 0, .409, .15, .023, .034, .047)
  oval(b, '#f2a638', 0, .331, .218, .022, .019, .042)
  oval(b, '#996347', 0, .284, -.155, .059, .091, .043, -.067)
  for (const s of [-1, 1]) {
    b.cyl(s * .036, 0, 0, .012, .126, 5, '#d19740')
    b.box(s * .052, .345, .169, .017, .015, .016, '#201811')
  }
}

export function quadruped(b: Bucket, horse: boolean): void {
  const hide = horse ? '#94603c' : '#ffffff', dark = horse ? '#36221a' : '#74604f'
  const y = horse ? 1.18 : .416, z = horse ? 2 : 0, k = horse ? 1 : .38
  oval(b, hide, 0, y, z, .333*k, .378*k, .889*k)
  oval(b, hide, 0, y+.422*k, z+.753*k, .209*k, .574*k, .247*k, .273*k)
  oval(b, hide, 0, y+.778*k, z+1.126*k, .172*k, .217*k, .303*k, -.078*k)
  oval(b, dark, 0, y+.632*k, z+1.341*k, .138*k, .142*k, .174*k)
  oval(b, dark, 0, y-.122*k, z-.918*k, .086*k, .412*k, .084*k, horse ? .114*k : -.235*k)
  if (horse) {
    oval(b, dark, 0, 1.72, 2.562, .094, .431, .128, .267)
    for (const s of [-1,1]) b.box(.376*s, .885, 1.488, .052, .053, 2.346, '#604629')
  }
  for (const s of [-1, 1]) {
    b.cyl(.111*s*k, y+.875*k, z+1.038*k, .065*k, .23*k, 6, hide, 0)
    oval(b, '#201811', .159*s*k, y+.835*k, z+1.16*k, .024*k, .026*k, .031*k)
  }
}

export function wheel(b: Bucket): void {
  // Диск строится в XZ, затем ставится на ребро.
  b.cyl(0, -.046, 0, .411, .092, 16, '#442e1e', .411, false)
  b.cyl(0, -.09, 0, .091, .18, 8, '#5d4127')
  for (let j = 0; j < 5; j++) b.box(0, -.031, 0, .807, .063, .043, '#97683f', j * Math.PI / 5)
}

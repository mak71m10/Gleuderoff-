import type { Bucket } from '../city3d'
type Point = [number, number, number]

function oval(b: Bucket, color: string, x: number, y: number, z: number, w: number, h: number, d: number, lean = 0): void {
  function pt(i: number, j: number): Point {
    const a = i * Math.PI / 5, l = j * Math.PI / 5
    return [x + w * Math.sin(a) * Math.sin(l), y - h * Math.cos(l), z + d * Math.cos(a) * Math.sin(l) - lean * Math.cos(l)]
  }
  for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) b.quad(pt(i,j), pt(i+1,j), pt(i+1,j+1), pt(i,j+1), color)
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

// Геральдика флагов: крупные знаки, рисунки поля, узорные каймы и обрамления. Всё — векторное, поле знака 100×100,
// поле флага w×h. Цвета приходят снаружи, поэтому один рисунок годится и флагу, и гербу, и значку на карте.
import type { ReactNode } from 'react'

const D = Math.PI / 180
const n1 = (v: number): string => v.toFixed(1)
const at = (cx: number, cy: number, r: number, a: number): string => `${n1(cx + r * Math.cos(a * D))} ${n1(cy + r * Math.sin(a * D))}`
/** перо от точки: длина, ширина, угол */
const feather = (x: number, y: number, L: number, w: number, a: number): string => {
  const c = Math.cos(a * D), s = Math.sin(a * D), P = (u: number, v: number): string => `${n1(x + u * c - v * s)} ${n1(y + u * s + v * c)}`
  return `M${P(0, -w * 0.3)}C${P(L * 0.4, -w)} ${P(L * 0.8, -w * 0.75)} ${P(L, 0)}C${P(L * 0.85, w * 0.5)} ${P(L * 0.45, w * 0.62)} ${P(0, w * 0.3)}Z`
}
const Mirror = ({ children }: { children: ReactNode }): ReactNode => <><g>{children}</g><g transform="matrix(-1 0 0 1 100 0)">{children}</g></>
const fan = (x: number, y: number, a0: number, a1: number, n: number, L0: number, L1: number, w: number): string =>
  Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return feather(x, y, L0 + (L1 - L0) * t + Math.sin(t * Math.PI) * 5, w, a0 + (a1 - a0) * t) }).join('')
const star = (cx: number, cy: number, R: number, r: number, n: number, a0 = -90): string => Array.from({ length: n * 2 }, (_, i) => `${i ? 'L' : 'M'}${at(cx, cy, i % 2 ? r : R, a0 + (i * 180) / n)}`).join('') + 'Z'
const EagleHead = ({ bg }: { bg: string }): ReactNode => <><path d="M58 38C60 27 58 19 51 15c-4-2.4-9-1.600-11 1.500-3 .5-7 2.500-9 7 3-1 5-1 7-.6-1 2-2 3-3.500 4 5 1 8-.5 9.500-2 2 5 0 9-2 13z" /><circle cx="46" cy="20.500" r="1.600" fill={bg} /></>
/** геральдическое крыло: перья свисают с поднятой «руки» и расходятся веером */
const wing = (n = 9, k = 1): string => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return feather(57 + 26 * t * k, 42 - 30 * Math.sin((t * Math.PI) / 2) * k, (25 + 12 * t) * k, 5, 84 - 128 * t ** 1.25) }).join('')
const claws = 'M58 66l6 8 7-1-4 4 6 3-7 1 1 6-5-4-4 4 0-7-6-7z'

export const CHARGES: Record<string, (fg: string, bg: string) => ReactNode> = {
  eagle: (fg, bg) => (
    <g fill={fg}>
      <Mirror>
        <path d={wing(10)} stroke={bg} strokeWidth="1" />
        <path d="M54 50C54 36 62 14 82 6c5 0 7 4 4 8C74 18 68 34 60 52z" stroke={bg} strokeWidth="1" />
        <path d="M60 40c4-10 9-18 17-24M58 46c5-11 10-20 19-27" fill="none" stroke={bg} strokeWidth="1" />
        <path d={claws} />
      </Mirror>
      <path d={fan(50, 68, 58, 122, 5, 25, 25, 5)} stroke={bg} strokeWidth="0.8" />
      <path d="M40 36c-3 12-1 26 10 38 11-12 13-26 10-38-5-4-15-4-20 0z" />
      <path d="M44 46q6 5 12 0M43.500 53q6.500 5 13 0M45 60q5 4 10 0" fill="none" stroke={bg} strokeWidth="1.300" />
      <EagleHead bg={bg} />
    </g>
  ),
  griffin: (fg, bg) => (
    <g fill={fg}>
      <path d={fan(62, 46, -98, -8, 8, 44, 30, 5.800)} stroke={bg} strokeWidth="0.900" />
      <path d="M44 30c-4 9-4 17 0 24-6 3-12 1-17-4l-9 1 5 3-4 5 7-1 2 5 4-6c5 3 10 4 15 2 1 4 4 7 8 9-2 8-7 12-14 14l-3 6h12c7-4 11-9 13-16 6 2 10 7 11 13l-4 5h11c1-9-1-17-6-23 6-8 6-17 0-23-7-8-20-8-31-10z" />
      <path d="M78 66c10-2 14-10 11-18-2-5 4-8 7-5-3 1-3 3-3 6 1 12-5 21-14 23z" />
      <path d="M60 34C60 24 56 17 49 14l2-9-7 7C36 11 31 14 28 20c-3 1-6 4-7 9 4-2 7-1 9-1-1 2-1 4-3 5 6 1 10-1 12-3 2 5 2 9 1 14z" /><circle cx="39" cy="20" r="1.800" fill={bg} />
    </g>
  ),
  wolf: (fg, bg) => (
    <g>
      <path fill={fg} d="M50 30l9-7L76 4c5 11 6 22 4 32l10 14-9-1 4 12-10-3 1 11-9-4-6 16-11 15-11-15-6-16-9 4 1-11-10 3 4-12-9 1 10-14C18 26 19 15 24 4l17 19z" />
      <Mirror>
        <path fill={bg} d="M62 45l15-7-4 9-9 3zM74 14c1 7 0 12-3 17l-6-5z" />
        <path fill="none" stroke={bg} strokeWidth="1.800" d="M55 52l4 16-4 10M69 55l-5 9" />
      </Mirror>
      <path fill={bg} d="M43 72h14l-4 8h-6zM41 84l9 5 9-5-3 7-3-2-3 6-3-6-3 2z" />
    </g>
  ),
  skull: (fg, bg) => (
    <g>
      <g fill={fg}>{[-38, 38].map((a) => <path key={a} d="M6 66c-6-1-8 7-2 9-4 5 4 10 8 5h76c4 5 12 0 8-5 6-2 4-10-2-9-1-5-8-5-9 1H15c-1-6-8-6-9-1z" transform={`rotate(${a} 50 62)`} />)}</g>
      <path fill={fg} stroke={bg} strokeWidth="2.500" d="M50 8c22 0 35 15 35 34 0 11-5 18-12 21l-2 15-8 5-13 3-13-3-8-5-2-15c-7-3-12-10-12-21C15 23 28 8 50 8z" />
      <Mirror><path fill={bg} d="M57 45c6-5 17-5 19 2 1 8-5 13-11 12-6-1-10-7-8-14z" /></Mirror>
      <path fill={bg} d="M50 54l6 12-6-2-6 2zM38 70h2v11h-2zM45 71h2v13h-2zM53 71h2v13h-2zM60 70h2v11h-2z" />
    </g>
  ),
  crown: (fg, bg) => (
    <g>
      <path fill={fg} d="M13 70L6 30l17 15 8-26 12 22 7-31 7 31 12-22 8 26 17-15-7 40zM13 74h74v14H13z" />
      <g fill={fg}><circle cx="6" cy="27" r="5" /><circle cx="31" cy="16" r="5" /><circle cx="50" cy="8" r="6" /><circle cx="69" cy="16" r="5" /><circle cx="94" cy="27" r="5" /></g>
      <path fill={bg} d="M50 76l6 5-6 5-6-5zM28 77l5 4-5 4-5-4zM72 77l5 4-5 4-5-4zM50 44l6 11-6 11-6-11zM27 53l4 7-4 6-4-6zM73 53l4 7-4 6-4-6z" />
    </g>
  ),
  sword: (fg, bg) => (
    <g>
      <path fill={fg} d="M50 2l7 10v52H43V12zM22 60c8 5 14 4 20 4h16c6 0 12 1 20-4-1 8-8 12-16 12H56v14H44V72h-6c-8 0-15-4-16-12z" /><circle cx="50" cy="91" r="7" fill={fg} />
      <path stroke={bg} strokeWidth="2" d="M50 13v46" /><path stroke={bg} strokeWidth="1.600" d="M44 76l12 3M44 81l12 3" /><circle cx="50" cy="91" r="2.600" fill={bg} />
    </g>
  ),
  swords: (fg, bg) => <g>{[40, -40].map((a) => <g key={a} transform={`rotate(${a} 50 50) translate(0 -1)`} stroke={bg} strokeWidth="1.300"><path fill={fg} d="M50 0l6 9v57H44V9zM28 63c7 4 11 4 16 4h12c5 0 9 0 16-4-1 7-7 10-13 10h-4v15H45V73h-4c-6 0-12-3-13-10z" /><circle cx="50" cy="92" r="6" fill={fg} /><path d="M50 10v50" strokeWidth="1.800" /></g>)}</g>,
  axe: (fg, bg) => <g>{[32, -32].map((a) => <g key={a} transform={`rotate(${a} 50 56)`}><path fill={fg} stroke={bg} strokeWidth="1.300" d={`M46 4h8v90h-8zM${a > 0 ? '54 12c9 1 17-2 23-8 7 14 7 30 0 44-6-6-14-9-23-8z' : '46 12c-9 1-17-2-23-8-7 14-7 30 0 44 6-6 14-9 23-8z'}`} /><path d="M46 60h8M46 66h8M46 72h8" stroke={bg} strokeWidth="2" /></g>)}</g>,
  hammer: (fg, bg) => (
    <g>
      <path fill={fg} d="M8 14l12-8h60l12 8v26l-12 8H58v36h4v10H38V84h4V48H20L8 40z" />
      <path fill="none" stroke={bg} strokeWidth="2.400" d="M22 14h56v26H22zM50 14v26M36 14l14 13 14-13M36 40l14-13 14 13M43 58l14 7M43 67l14 7M43 76l14 7" />
    </g>
  ),
  tower: (fg, bg) => (
    <g>
      <path fill={fg} d="M8 92V44H5V32h7v5h6v-5h7v5h3V26h-4V10h8v7h7v-7h6V4h10v6h6v7h7v-7h8v16h-4v11h3v-5h7v5h6v-5h7v12h-3v48z" />
      <path fill={bg} d="M39 92V70c0-15 22-15 22 0v22zM47 33c0-6 6-6 6 0v11h-6zM16 54c0-5 5-5 5 0v10h-5zM79 54c0-5 5-5 5 0v10h-5zM28 40h44v2.500H28z" />
      <path stroke={fg} strokeWidth="2" d="M45 62v30M50 60v32M55 62v30M39 74h22M39 82h22" />
    </g>
  ),
  tree: (fg, bg) => (
    <g>
      <path fill={fg} d="M46 90c1-14 0-22-4-32C36 54 30 52 24 52l1-4c7 0 12 1 17 4-1-7-4-14-9-20l3-3c5 5 8 11 10 17l2-20h4l2 20c2-6 5-12 10-17l3 3c-5 6-8 13-9 20 5-3 10-4 17-4l1 4c-6 0-12 2-18 6-4 10-5 18-4 32 6 0 12 1 19 6-9-2-15-2-19 0l-4 2-4-2c-4-2-10-2-19 0 7-5 13-6 19-6z" />
      {[[50, 14, 12], [33, 20, 11], [67, 20, 11], [20, 34, 11], [80, 34, 11], [19, 51, 9], [81, 51, 9], [42, 31, 8], [58, 31, 8], [32, 42, 7], [68, 42, 7]].map(([x, y, r], i) => <g key={i}><path d={star(x, y, r, r * 0.72, 8, i * 11)} fill={fg} stroke={bg} strokeWidth="1" strokeLinejoin="round" /><path d={`M${x} ${y + r * 0.6}V${y - r * 0.5}`} stroke={bg} strokeWidth="1" /></g>)}
    </g>
  ),
  ship: (fg, bg) => (
    <g>
      <path fill={fg} d="M4 64c8 3 14 3 20 3h54c8 0 14-4 18-14l2 1c0 20-8 36-22 38H28C16 90 7 80 4 64zM48 2h4v66h-4zM26 14h3v54h-3zM75 20h3v48h-3z" />
      <path fill={fg} stroke={bg} strokeWidth="1.200" d="M36 10h30c5 14 5 32 0 48H36c5-16 5-34 0-48zM17 24h20c3 10 3 22 0 32H17c4-10 4-22 0-32zM69 28h16c3 8 3 18 0 26H69c3-8 3-18 0-26zM52 2l14 3-14 4z" />
      <path fill="none" stroke={bg} strokeWidth="1.800" d="M43 11c4 14 4 32 0 47M54 11c4 14 4 32 0 47M10 74h80M16 82h66" /><g fill={bg}>{[30, 42, 54, 66].map((x) => <circle key={x} cx={x} cy="78" r="2" />)}</g>
    </g>
  ),
  mountain: (fg, bg) => (
    <g>
      <path fill={fg} d="M2 88l24-44 10 14 16-46 18 42 8-12 20 46zM2 91h96v4H2z" />
      <path fill={bg} d="M52 24l8 20-6-4-3 9-4-8-5 5zM26 54l5 9-4-2-3 5-3-3zM78 51l5 9-4-2-2 5-4-4z" opacity=".9" />
      <path fill="none" stroke={bg} strokeWidth="1.800" d="M52 52l-6 14 6 8-5 14M70 60l-5 12 5 16M32 68l-6 8 2 12" /><path d={star(80, 18, 11, 4.500, 8)} fill={fg} />
    </g>
  ),
  sun: (fg, bg) => (
    <g>
      <g fill={fg}>{Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5} 50 50)`} d={i % 2 ? 'M46 28c-3-7 5-10 1-18 9 5 5 12 7 18z' : 'M44.500 29L50 1l5.500 28z'} />)}</g>
      <circle cx="50" cy="50" r="21" fill={fg} stroke={bg} strokeWidth="2.200" /><circle cx="50" cy="50" r="15" fill="none" stroke={bg} strokeWidth="1.800" /><path d={star(50, 50, 12, 5, 8)} fill={bg} />
    </g>
  ),
  star: (fg, bg) => <g><path d={star(50, 50, 48, 17, 8)} fill={fg} /><path fill={bg} opacity=".34" d={Array.from({ length: 8 }, (_, i) => `M50 50L${at(50, 50, 48, -90 + i * 45)}L${at(50, 50, 17, -67.5 + i * 45)}Z`).join('')} /><circle cx="50" cy="50" r="6" fill={bg} /></g>,
  moon: (fg, bg) => <g><path fill={fg} d="M62 4A46 46 0 1 0 94 66 37 37 0 1 1 62 4z" /><path fill="none" stroke={bg} strokeWidth="1.600" d="M42 14A40 40 0 0 0 76 86" opacity=".7" /><path d={star(68, 40, 19, 7.500, 5)} fill={fg} /></g>,
  key: (fg, bg) => <g>{[36, -36].map((a) => <g key={a} transform={`rotate(${a} 50 52)`} fill={fg} stroke={bg} strokeWidth="1.200"><path d={a > 0 ? 'M46 30h8v64h-8zM54 74h16v6h-5v5h5v7H54z' : 'M46 30h8v64h-8zM46 74H30v6h5v5h-5v7h16z'} /><path fillRule="evenodd" d="M50 0c6 0 10 4 10 9 6-2 13 2 13 9s-7 11-13 9c0 5-4 9-10 9s-10-4-10-9c-6 2-13-2-13-9s7-11 13-9c0-5 4-9 10-9zM50 6a4 4 0 100 9 4 4 0 000-9zM36 13a4 4 0 100 9 4 4 0 000-9zM64 13a4 4 0 100 9 4 4 0 000-9z" /></g>)}</g>,
  scales: (fg, bg) => (
    <g>
      <path fill={fg} d="M46 14h8v66l14 8v6H32v-6l14-8zM10 24c14-7 26-4 36 0h8c10-4 22-7 36 0l-1 5c-13-5-24-3-35 1h-8c-11-4-22-6-35-1z" /><circle cx="50" cy="10" r="7" fill={fg} />
      <Mirror><path fill="none" stroke={fg} strokeWidth="2.200" d="M85 27L72 58M85 27l13 31" /><path fill={fg} d="M68 58h34c-2 11-9 15-17 15s-15-4-17-15z" /></Mirror><path stroke={bg} strokeWidth="1.700" d="M50 22v56" />
    </g>
  ),
  flame: (fg, bg) => <g><path fill={fg} d="M54 2c-2 14 8 20 14 30 3-4 4-8 3-14 12 13 19 27 17 44-2 20-18 34-38 34S13 82 12 62c-1-12 5-22 13-30 0 8 2 12 6 15 0-18 9-34 23-45z" /><path fill={bg} opacity=".85" d="M52 42c-1 9 5 12 9 19 2-3 3-5 3-9 6 7 9 13 8 20-1 10-10 17-21 17S31 82 30 72c0-7 3-12 8-17 0 5 1 7 4 9 0-10 4-17 10-22z" /><path fill={fg} d="M50 66c0 5 7 8 7 14 0 4-3 7-7 7s-7-3-7-7c0-5 5-8 7-14z" /></g>,
  anchor: (fg, bg) => <g><path fill={fg} fillRule="evenodd" d="M50 2a11 11 0 014 21v7h18v8H54v45c13-2 23-9 27-20l-8 2 14-19 9 21-7-3c-6 18-22 29-39 32C33 93 17 82 11 64l-7 3 9-21 14 19-8-2c4 11 14 18 27 20V38H28v-8h18v-7a11 11 0 014-21zm0 6a5 5 0 100 10 5 5 0 000-10z" /><path fill="none" stroke={bg} strokeWidth="4.500" d="M36 34c10 12 28 12 24 26S38 70 42 84" /><path fill="none" stroke={fg} strokeWidth="2.600" d="M36 34c10 12 28 12 24 26S38 70 42 84" /></g>,
  book: (fg, bg) => <g><path fill={fg} d="M4 20c16-7 32-6 46 4 14-10 30-11 46-4v64c-16-6-32-5-46 5-14-10-30-11-46-5z" /><path fill="none" stroke={bg} strokeWidth="2" d="M50 26v60M12 32c10-3 21-2 31 3M12 42c10-3 21-2 31 3M12 52c10-3 21-2 31 3M12 62c10-3 21-2 31 3" /><path d={star(72, 49, 15, 6, 8)} fill={bg} /></g>,
  chain: (fg, bg) => <g>{[0, 90, 180, 270].map((a) => <g key={a} transform={`rotate(${a + 45} 50 50)`}><rect x="66" y="41" width="30" height="18" rx="9" fill="none" stroke={bg} strokeWidth="9" /><rect x="66" y="41" width="30" height="18" rx="9" fill="none" stroke={fg} strokeWidth="6.500" /></g>)}<path d={star(50, 50, 30, 13, 8)} fill={fg} stroke={bg} strokeWidth="1.500" /></g>,
  ring: (fg, bg) => <g fill="none">{Array.from({ length: 7 }, (_, i) => { const [x, y] = at(50, 50, 33, i * (360 / 7) - 90).split(' '); return <g key={i}><circle cx={x} cy={y} r="13" stroke={bg} strokeWidth="8" /><circle cx={x} cy={y} r="13" stroke={fg} strokeWidth="5" /></g> })}<path d={star(50, 50, 14, 6, 7)} fill={fg} /></g>,
  wheel: (fg, bg) => <g><circle cx="50" cy="50" r="40" fill="none" stroke={fg} strokeWidth="9" /><circle cx="50" cy="50" r="40" fill="none" stroke={bg} strokeWidth="1.400" strokeDasharray="4 6" />{Array.from({ length: 8 }, (_, i) => <path key={i} fill={fg} transform={`rotate(${i * 45} 50 50)`} d="M47 50l-1.500-22L44 12h12l-1.500 16L53 50z" />)}<circle cx="50" cy="50" r="12" fill={fg} stroke={bg} strokeWidth="2" /><circle cx="50" cy="50" r="4" fill={bg} /></g>,
  wheat: (fg, bg) => <g>{[0, -32, 32].map((a) => <g key={a} transform={`rotate(${a} 50 94)`} fill={fg} stroke={bg} strokeWidth=".9"><path d="M48.600 26h2.800v68h-2.800z" />{[0, 1, 2, 3, 4].map((i) => <g key={i}><path d={feather(50, 34 + i * 9, 17, 4.500, -58)} /><path d={feather(50, 34 + i * 9, 17, 4.500, -122)} /></g>)}<path d={feather(50, 26, 20, 4.500, -90)} /></g>)}<path fill={fg} stroke={bg} d="M32 74h36v8H32z" /></g>
}

/** рисунок поля: крупные геральдические деления, которых нет среди простых полос */
export function richField(layout: string, a: string, b: string, c: string, w: number, h: number): ReactNode | null {
  const cx = w / 2, cy = h / 2, R = Math.hypot(w, h), base = <rect width={w} height={h} fill={a} />
  const wedge = (n: number): string => Array.from({ length: n }, (_, i) => `M${cx} ${cy}L${at(cx, cy, R, (i * 360) / n)}L${at(cx, cy, R, ((i + 0.5) * 360) / n)}Z`).join('')
  const zig = (y: number, amp: number, n: number, curve = false): string => { let d = `M0 ${y}`; for (let i = 0; i < n; i++) { const x0 = (w * i) / n, s = w / n; d += curve ? `Q${n1(x0 + s / 4)} ${y - amp} ${n1(x0 + s / 2)} ${y}T${n1(x0 + s)} ${y}` : `L${n1(x0 + s / 2)} ${y - amp}L${n1(x0 + s)} ${y}` } return d }
  switch (layout) {
    case 'rays': return <>{base}<path d={wedge(16)} fill={b} /></>
    case 'gyronny': return <>{base}<path d={wedge(4)} fill={b} /><path d={`M0 0L${w} ${h}M${w} 0L0 ${h}M${cx} 0V${h}M0 ${cy}H${w}`} stroke={c} strokeWidth={h * 0.012} /></>
    case 'nordic': return <>{base}<path d={`M${w * 0.36} 0V${h}M0 ${cy}H${w}`} stroke={c} strokeWidth={h * 0.27} /><path d={`M${w * 0.36} 0V${h}M0 ${cy}H${w}`} stroke={b} strokeWidth={h * 0.17} /></>
    case 'bend': return <>{base}<path d={`M${-w * 0.1} ${-h * 0.1}L${w * 1.1} ${h * 1.1}`} stroke={c} strokeWidth={h * 0.42} /><path d={`M${-w * 0.1} ${-h * 0.1}L${w * 1.1} ${h * 1.1}`} stroke={b} strokeWidth={h * 0.34} /></>
    case 'pall': return <>{base}<path d={`M0 0L${w * 0.42} ${cy}L0 ${h}Z`} fill={b} /><path d={`M0 0L${w * 0.42} ${cy}L0 ${h}M${w * 0.42} ${cy}H${w}`} fill="none" stroke={c} strokeWidth={h * 0.09} /></>
    case 'pile': return <>{base}<path d={`M0 0H${w}L${cx} ${h}Z`} fill={b} /><path d={`M0 0L${cx} ${h}L${w} 0`} fill="none" stroke={c} strokeWidth={h * 0.03} /></>
    case 'lozenge': return <>{base}<path d={`M${cx} ${-h * 0.02}L${w * 1.01} ${cy}L${cx} ${h * 1.02}L${-w * 0.01} ${cy}Z`} fill={b} stroke={c} strokeWidth={h * 0.03} /></>
    case 'fusily': return <>{base}<path d={Array.from({ length: 45 }, (_, i) => { const x = ((i % 9) * w) / 8, y = (Math.floor(i / 9) * h) / 4; return `M${n1(x)} ${n1(y - h / 8)}L${n1(x + w / 16)} ${n1(y)}L${n1(x)} ${n1(y + h / 8)}L${n1(x - w / 16)} ${n1(y)}Z` }).join('')} fill={b} /></>
    case 'chequy': return <>{base}<path d={Array.from({ length: 24 }, (_, i) => { const x = i % 6, y = Math.floor(i / 6); return (x + y) % 2 ? '' : `M${(x * w) / 6} ${(y * h) / 4}h${w / 6}v${h / 4}h${-w / 6}z` }).join('')} fill={b} /></>
    case 'sea': return <>{base}{[0.66, 0.78, 0.9].map((y, i) => <path key={y} d={`${zig(h * y, h * 0.05, 6, true)}V${h}H0Z`} fill={i % 2 ? a : b} stroke={c} strokeWidth={h * 0.014} />)}</>
    case 'peaks': return <>{base}<path d={`M0 ${h}V${h * 0.72}L${w * 0.13} ${h * 0.5}L${w * 0.25} ${h * 0.7}L${w * 0.4} ${h * 0.42}L${cx} ${h * 0.6}L${w * 0.6} ${h * 0.42}L${w * 0.75} ${h * 0.7}L${w * 0.87} ${h * 0.5}L${w} ${h * 0.72}V${h}Z`} fill={b} stroke={c} strokeWidth={h * 0.018} /></>
    case 'indented': return <>{base}<path d={`${zig(h * 0.56, h * 0.13, 9)}V${h}H0Z`} fill={b} stroke={c} strokeWidth={h * 0.018} /></>
    case 'embattled': return <>{base}<path d={`M0 ${h * 0.6}${Array.from({ length: 7 }, () => `v${-h * 0.12}h${w / 14}v${h * 0.12}h${w / 14}`).join('')}V${h}H0Z`} fill={b} stroke={c} strokeWidth={h * 0.018} /></>
    case 'wavy': return <>{base}{[0.2, 0.5, 0.8].map((y) => <path key={y} d={zig(h * y, h * 0.09, 3, true)} fill="none" stroke={b} strokeWidth={h * 0.13} />)}</>
    case 'pales': return <>{base}{[0, 2].map((i) => <rect key={i} x={i ? w * 0.75 : 0} width={w * 0.25} height={h} fill={b} />)}<path d={`M${w * 0.25} 0V${h}M${w * 0.75} 0V${h}`} stroke={c} strokeWidth={h * 0.03} /></>
    case 'fess': return <>{base}<rect y={h * 0.25} width={w} height={h * 0.5} fill={b} /><path d={`M0 ${h * 0.25}H${w}M0 ${h * 0.75}H${w}`} stroke={c} strokeWidth={h * 0.03} /></>
    case 'roundel': return <>{base}<path d={wedge(24)} fill={b} opacity=".55" /><circle cx={cx} cy={cy} r={h * 0.43} fill={b} stroke={c} strokeWidth={h * 0.03} /></>
    case 'barry': return <>{base}{[1, 3, 5].map((i) => <rect key={i} y={(h * i) / 7} width={w} height={h / 7} fill={b} />)}</>
    default: return null
  }
}

/** кайма по краю полотнища */
export function edgeArt(kind: string | undefined, col: string, dark: string, w: number, h: number): ReactNode {
  if (!kind || kind === 'none') return null
  const m = h * 0.055, rim = (o: number, sw: number): ReactNode => <rect x={o} y={o} width={w - o * 2} height={h - o * 2} fill="none" stroke={col} strokeWidth={sw} />
  const step = (n: number, len: number): number[] => Array.from({ length: n }, (_, i) => (len * (i + 0.5)) / n)
  const around = (n: number, f: (x: number, y: number, a: number, i: number) => string): string => { const k = Math.round((n * h) / w); return [...step(n, w).map((x, i) => f(x, 0, 0, i)), ...step(k, h).map((y, i) => f(w, y, 90, i)), ...step(n, w).map((x, i) => f(x, h, 180, i)), ...step(k, h).map((y, i) => f(0, y, 270, i))].join('') }
  const rot = (x: number, y: number, a: number) => (u: number, v: number): string => { const c = Math.cos(a * D), s = Math.sin(a * D); return `${n1(x + u * c - v * s)} ${n1(y + u * s + v * c)}` }
  switch (kind) {
    case 'gold': return <>{rim(m * 0.5, m)}<rect x={m * 1.7} y={m * 1.7} width={w - m * 3.4} height={h - m * 3.4} fill="none" stroke={col} strokeWidth={m * 0.28} /></>
    case 'teeth': return <><path fill={col} d={around(15, (x, y, a) => { const P = rot(x, y, a), s = w / 30; return `M${P(-s, 0)}L${P(0, m * 2.3)}L${P(s, 0)}Z` })} />{rim(m * 0.25, m * 0.5)}</>
    case 'braid': return <><rect x={m * 0.8} y={m * 0.8} width={w - m * 1.6} height={h - m * 1.6} fill="none" stroke={dark} strokeWidth={m * 1.6} /><path fill="none" stroke={col} strokeWidth={m * 0.42} d={around(18, (x, y, a) => { const P = rot(x, y, a), s = w / 36; return `M${P(-s, m * 0.3)}C${P(-s * 0.3, m * 0.3)} ${P(s * 0.3, m * 1.4)} ${P(s, m * 1.4)}M${P(-s, m * 1.4)}C${P(-s * 0.3, m * 1.4)} ${P(s * 0.3, m * 0.3)} ${P(s, m * 0.3)}` })} />{rim(m * 1.75, m * 0.25)}</>
    case 'meander': return <><path fill="none" stroke={col} strokeWidth={m * 0.36} d={around(15, (x, y, a) => { const P = rot(x, y, a), s = w / 30; return `M${P(-s, m * 1.6)}L${P(-s, m * 0.45)}L${P(s * 0.6, m * 0.45)}L${P(s * 0.6, m * 1.25)}L${P(-s * 0.3, m * 1.25)}L${P(-s * 0.3, m * 0.85)}` })} />{rim(m * 1.95, m * 0.25)}</>
    case 'scallop': return <><path fill={col} d={around(18, (x, y, a) => { const P = rot(x, y, a), s = w / 36; return `M${P(-s, 0)}C${P(-s, m * 1.9)} ${P(s, m * 1.9)} ${P(s, 0)}Z` })} />{rim(m * 1.9, m * 0.22)}</>
    case 'studs': return <><rect x={m * 0.75} y={m * 0.75} width={w - m * 1.5} height={h - m * 1.5} fill="none" stroke={dark} strokeWidth={m * 1.5} /><path fill={col} d={around(15, (x, y, a) => { const P = rot(x, y, a), r = m * 0.5; return `M${P(-r, m * 0.75)}L${P(0, m * 0.25)}L${P(r, m * 0.75)}L${P(0, m * 1.25)}Z` })} />{rim(m * 1.6, m * 0.22)}</>
    default: return null
  }
}

/** обрамление знака: венок, лучи, кольцо, крылья — в тех же 100×100, что и знак, но шире */
export function frameArt(kind: string | undefined, fg: string, bg: string): ReactNode {
  switch (kind) {
    case 'laurel': return <Mirror><path d={Array.from({ length: 9 }, (_, i) => { const a = 82 - i * 17, [x, y] = at(50, 50, 60, a).split(' ').map(Number); return feather(x, y, 17, 4.2, a - 62) + feather(x, y, 15, 3.8, a - 118) }).join('')} fill={fg} stroke={bg} strokeWidth=".6" /><path d={`M50 111A61 61 0 0 0 ${at(50, 50, 61, -54)}`} fill="none" stroke={fg} strokeWidth="1.800" /></Mirror>
    case 'glory': return <g fill={fg} opacity=".9">{Array.from({ length: 32 }, (_, i) => <path key={i} transform={`rotate(${i * 11.25} 50 50)`} d={i % 2 ? 'M48.600 -6h2.800L50 -17z' : 'M47.500 -4h5L50 -26z'} />)}</g>
    case 'ring': return <g fill="none" stroke={fg}><circle cx="50" cy="50" r="63" strokeWidth="3.200" /><circle cx="50" cy="50" r="57.500" strokeWidth="1.200" />{Array.from({ length: 24 }, (_, i) => <circle key={i} cx={at(50, 50, 60.300, i * 15).split(' ')[0]} cy={at(50, 50, 60.300, i * 15).split(' ')[1]} r="1.300" fill={fg} stroke="none" />)}</g>
    case 'wings': return <Mirror><g transform="translate(24 8) scale(1.05)"><path d={wing(9)} fill={fg} stroke={bg} strokeWidth=".9" /></g></Mirror>
    case 'stars': return <g fill={fg}>{[-1, 1].flatMap((s) => [[72, 14], [78, 50], [72, 86]].map(([dx, y], i) => <path key={`${s}${i}`} d={star(50 + s * dx, y, 9, 3.800, 5)} />))}</g>
    case 'crowned': return <g transform="translate(31 -22) scale(.38)">{CHARGES.crown(fg, bg)}</g>
    case 'blades': return <g transform="translate(-22 -22) scale(1.440)" opacity=".92">{CHARGES.swords(fg, bg)}</g>
    default: return null
  }
}
/** с обрамлением знак рисуем мельче, чтобы всё поместилось */
export const frameScale: Record<string, [number, number]> = { laurel: [0.82, 0], glory: [0.8, 0], ring: [0.84, 0], wings: [0.8, 0], stars: [0.95, 0], crowned: [0.86, 10], blades: [0.72, 0] }

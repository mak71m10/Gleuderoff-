// Рисованный воин: слои доспеха, шлем по доспеху, оружие в руке, щит с гербом, конь или зверь, машина с расчётом.
// Те же рисунки деталей служат значками в конструкторе (PartArt).
import { useId, type ReactNode } from 'react'
import { PART, type CompanyTemplate } from '../military'
import type { Heraldry } from '../types'
import { EMBLEMS } from './Heraldry'

const mix = (hex: string, k: number): string => {
  const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#886644', t = k > 0 ? 255 : 0, q = Math.abs(k)
  return '#' + [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(v + (t - v) * q).toString(16).padStart(2, '0') }).join('')
}
const INK = '#1b130d'
interface Ink { steel: string; dark: string; wood: string; gold: string; leather: string; cloth: string; trim: string; glow: string; fire: string; bone: string; emblem: (x: number, y: number, s: number) => ReactNode }

/** краски и фактуры одного рисунка */
function Paints({ u, c1, c2, skin, metal, hide }: { u: string; c1: string; c2: string; skin: string; metal: string; hide: string }) {
  const mat = (n: string, c: string, up = 0.4, down = 0.42) => (
    <linearGradient key={n} id={u + n} x1="0" y1="0" x2="1" y2=".55">
      <stop offset="0" stopColor={mix(c, up)} /><stop offset=".38" stopColor={c} /><stop offset=".82" stopColor={mix(c, -down)} /><stop offset="1" stopColor={mix(c, -down / 2)} />
    </linearGradient>
  )
  return (
    <defs>
      {mat('steel', metal, 0.7, 0.5)}{mat('dark', '#4b5058', 0.4, 0.5)}{mat('wood', '#7c5230', 0.3, 0.45)}{mat('gold', '#d5a63c', 0.55, 0.45)}{mat('leather', '#6b4429', 0.28, 0.45)}
      {mat('cloth', c1, 0.2, 0.45)}{mat('trim', c2, 0.3, 0.4)}{mat('skin', skin, 0.25, 0.3)}{mat('hide', hide, 0.24, 0.5)}{mat('bone', '#e6dcc2', 0.4, 0.35)}{mat('linen', '#c9b88f', 0.3, 0.35)}{mat('hose', '#6b5b45', 0.25, 0.45)}{mat('bark', '#6d5638', 0.25, 0.5)}{mat('leaf', '#5d8a43', 0.3, 0.45)}{mat('blue', '#6f93b8', 0.55, 0.5)}
      <pattern id={u + 'mail'} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 2.5a2.5 2 0 0 0 5 0M-2.5 5a2.5 2 0 0 0 5 0M2.5 5a2.5 2 0 0 0 5 0" fill="none" stroke="#14181d" strokeWidth=".9" opacity=".62" /></pattern>
      <pattern id={u + 'scale'} width="8" height="9" patternUnits="userSpaceOnUse"><path d="M0 0q0 7 4 7t4-7M-4 4.5q0 7 4 7t4-7M4 4.5q0 7 4 7t4-7" fill="none" stroke="#14100a" strokeWidth="1" opacity=".6" /></pattern>
      <pattern id={u + 'lamel'} width="6" height="11" patternUnits="userSpaceOnUse"><path d="M0 0v11M0 10.5h6" stroke="#170f08" strokeWidth="1.1" opacity=".62" fill="none" /><circle cx="3" cy="2.6" r=".8" fill="#170f08" opacity=".6" /></pattern>
      <pattern id={u + 'quilt'} width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 0l9 9M9 0l-9 9" stroke="#3a2a16" strokeWidth=".8" opacity=".5" /></pattern>
      <pattern id={u + 'rivet'} width="8" height="10" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.15" fill="#e6c36a" /><path d="M0 9.5h8" stroke="#120c08" strokeWidth=".9" opacity=".6" /></pattern>
      <pattern id={u + 'fur'} width="7" height="8" patternUnits="userSpaceOnUse"><path d="M1 0l1 5M4 2l-1 5M6 0l.4 4" stroke="#20140b" strokeWidth=".9" opacity=".55" /></pattern>
      <pattern id={u + 'grain'} width="9" height="22" patternUnits="userSpaceOnUse"><path d="M2 0q3 11 0 22M6 0q-2 9 1 22" stroke="#20160c" strokeWidth=".9" fill="none" opacity=".5" /></pattern>
      <radialGradient id={u + 'halo'}><stop offset="0" stopColor="#f3d893" stopOpacity=".3" /><stop offset="1" stopColor="#f3d893" stopOpacity="0" /></radialGradient>
      <radialGradient id={u + 'fire'}><stop offset="0" stopColor="#fffbd2" /><stop offset=".35" stopColor="#ffb545" /><stop offset="1" stopColor="#f0561e" stopOpacity="0" /></radialGradient>
      <radialGradient id={u + 'arc'}><stop offset="0" stopColor="#e9fbff" /><stop offset=".4" stopColor="#74cdf6" /><stop offset="1" stopColor="#3d86d8" stopOpacity="0" /></radialGradient>
      <linearGradient id={u + 'form'} x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".17" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".38" /></linearGradient>
    </defs>
  )
}

// ---------- оружие: рука в (0,0), остриё вверх ----------
const shaft = (k: Ink, top: number, bottom: number, w = 4.4) => <rect x={-w / 2} y={top} width={w} height={bottom - top} rx={w / 2} fill={k.wood} />
const hilt = (k: Ink, w: number) => <><path d={`M${-w} -9q${w} 5 ${w * 2} 0l1 4q${-w - 1} 5 ${-w * 2 - 2} 0z`} fill={k.gold} /><rect x="-2" y="-5" width="4" height="15" rx="1.6" fill={k.leather} /><circle cy="12" r="3.3" fill={k.gold} /></>
const blade = (k: Ink, len: number, w: number) => <><path d={`M${-w} -8L${-w * 0.8} ${-len + 12}L0 ${-len}L${w * 0.8} ${-len + 12}L${w} -8z`} fill={k.steel} /><path d={`M0 -10V${-len + 14}`} stroke="#39414b" strokeWidth="1" opacity=".7" /></>
const bow = (k: Ink, h: number, curve: number, wood: string, recurve = false) => {
  const d = recurve ? `M-9 ${-h}q6 4 5 16C16 ${-h * 0.5} 9 -14 2 0C9 14 16 ${h * 0.5} -4 ${h - 16}q1 12 -5 16` : `M-4 ${-h}C${curve} ${-h * 0.55} ${curve * 0.8} -18 3 0C${curve * 0.8} 18 ${curve} ${h * 0.55} -4 ${h}`
  return <><path d={d} fill="none" stroke={INK} strokeWidth="6.4" strokeLinecap="round" /><path d={d} fill="none" stroke={wood} strokeWidth="4" strokeLinecap="round" /><path d={recurve ? `M-9 ${-h}V${h}` : `M-4 ${-h}V${h}`} stroke="#efe7d2" strokeWidth=".9" /><rect x="1" y="-8" width="5" height="16" rx="2" fill={k.leather} /></>
}
const gun = (k: Ink, len: number, bell = 0) => (
  <><path d={`M-44 -6q-6 9 2 13q12 1 22 -6L${len - 16} 3V-3L-20 -5z`} fill={k.wood} /><rect x="-18" y="-7.5" width={len + 16} height="5.4" rx="2" fill={k.dark} />
    {bell > 0 && <path d={`M${len - 6} -7.5L${len + 6} ${-5 - bell}V${bell - 4}L${len - 6} -2z`} fill={k.gold} />}
    <path d="M-16 -8q-4 -7 3 -9l3 6h6v5z" fill={k.steel} /><path d="M-14 4q2 6 7 4" fill="none" stroke={k.steel} strokeWidth="2" />{[12, 34].filter((x) => x < len - 8).map((x) => <rect key={x} x={x} y="-8.4" width="4" height="11" fill={k.gold} />)}</>
)
const xbow = (k: Ink, big: number, gear = false) => {
  const d = `M30 ${-24 * big}q16 ${24 * big} 0 ${48 * big}`
  return <><path d="M-34 -4q-8 5 -2 10l70 -3v-6z" fill={k.wood} /><path d={d} fill="none" stroke={INK} strokeWidth="7.4" strokeLinecap="round" /><path d={d} fill="none" stroke={k.steel} strokeWidth="5" strokeLinecap="round" />
    <path d={`M30 ${-24 * big}L4 -4L30 ${24 * big}`} fill="none" stroke="#efe7d2" strokeWidth="1" /><path d="M4 -6h36l5 2l-5 2H4z" fill={k.bone} />{big > 1 && <path d="M-34 -4v-10M-39 -14h10" stroke={k.steel} strokeWidth="3" />}
    {gear && <g fill={k.gold}><circle cx="-10" r="9" /><circle cx="6" cy="5" r="6" /><circle cx="-10" r="3" fill={INK} /><circle cx="6" cy="5" r="2" fill={INK} /></g>}</>
}
const WEAPON: Record<string, (k: Ink) => ReactNode> = {
  club: (k) => <><path d="M-3 24L-2 -30C-12 -44 -10 -66 0 -68C12 -66 11 -44 3 -30L4 24z" fill={k.wood} />{[[-7, -52], [7, -56], [-4, -40], [6, -42]].map(([x, y]) => <path key={x + '' + y} d={`M${x} ${y}l${x < 0 ? -8 : 8} -3l${x < 0 ? 6 : -6} 7z`} fill={k.steel} />)}</>,
  spear: (k) => <>{shaft(k, -106, 104)}<path d="M0 -140q9 18 4 34h-8q-5 -16 4 -34z" fill={k.steel} /><path d="M-4 -101h8v9h-8z" fill={k.trim} /></>,
  pike: (k) => <>{shaft(k, -124, 112, 4)}<path d="M0 -150l4.6 24h-9.2z" fill={k.steel} /><path d="M3 -120l20 5l-20 10z" fill={k.cloth} /></>,
  sword: (k) => <>{blade(k, 76, 4.8)}{hilt(k, 11)}</>,
  gladius: (k) => <>{blade(k, 54, 6)}{hilt(k, 8)}</>,
  axe: (k) => <>{shaft(k, -62, 32)}<path d="M-3 -58C10 -64 22 -68 28 -58C31 -46 28 -36 22 -30C16 -40 8 -42 -3 -42z" fill={k.steel} /></>,
  daneaxe: (k) => <>{shaft(k, -106, 76)}<path d="M-3 -102C12 -108 26 -116 34 -104C39 -88 34 -72 26 -64C20 -78 10 -82 -3 -82z" fill={k.steel} /><path d="M27 -104q7 16 -1 34" fill="none" stroke="#fff" strokeWidth="1.4" opacity=".7" /></>,
  halberd: (k) => <>{shaft(k, -112, 104)}<path d="M0 -146l5 34h-10z" fill={k.steel} /><path d="M2 -112C14 -118 26 -114 29 -102C28 -90 22 -84 15 -80L2 -88z" fill={k.steel} /><path d="M-2 -106l-18 6l18 6z" fill={k.steel} /></>,
  glaive: (k) => <>{shaft(k, -90, 104)}<path d="M-4 -90C-6 -116 2 -136 18 -148C22 -126 14 -106 5 -90z" fill={k.steel} /><path d="M-6 -92h12v6h-12z" fill={k.gold} /></>,
  zweih: (k) => <>{blade(k, 116, 6)}<path d="M-6 -26l-7 -6l7 -5zM6 -26l7 -6l-7 -5z" fill={k.steel} /><path d="M-19 -9q19 6 38 0v5q-19 6 -38 0z" fill={k.gold} /><rect x="-2.4" y="-4" width="4.8" height="30" rx="2" fill={k.leather} /><circle cy="29" r="4.4" fill={k.gold} /></>,
  mace: (k) => <>{shaft(k, -48, 28)}{[-60, 0, 60].map((r) => <path key={r} d="M-13 -58q13 -14 26 0q-13 14 -26 0z" transform={`rotate(${r} 0 -58)`} fill={k.steel} />)}<circle cy="-58" r="5" fill={k.gold} /></>,
  flail: (k) => <>{shaft(k, -50, 36)}<path d="M0 -50q14 -12 20 4" fill="none" stroke={k.dark} strokeWidth="3" strokeDasharray="4 2" />{[0, 60, 120, 180, 240, 300].map((r) => <path key={r} d="M18 -43l3 -9l3 9z" transform={`rotate(${r} 21 -34)`} fill={k.steel} />)}<circle cx="21" cy="-34" r="10" fill={k.steel} /></>,
  scythe: (k) => <>{shaft(k, -104, 92)}<path d="M-3 -104C2 -140 14 -152 30 -156C20 -138 12 -120 5 -100z" fill={k.steel} /></>,
  elfblade: (k) => <><path d="M-4 -8C-8 -40 0 -66 14 -88C12 -60 8 -34 4 -8z" fill={k.steel} /><path d="M-1 -14Q0 -46 10 -74" stroke={k.glow} strokeWidth="1.6" fill="none" /><path d="M-14 -10q8 8 14 2q6 6 14 -2q-6 12 -14 8q-8 4 -14 -8z" fill={k.gold} /><rect x="-2" y="-3" width="4" height="18" rx="2" fill={k.leather} /></>,
  runeaxe: (k) => <>{shaft(k, -76, 60, 5.4)}<path d="M-3 -74C12 -82 26 -84 33 -70C35 -54 30 -42 23 -36C16 -48 8 -50 -3 -50zM-3 -72l-20 -6q-8 14 0 28l20 -4z" fill={k.steel} /><path d="M10 -70l6 8l-6 8M19 -72v18" stroke={k.glow} strokeWidth="2.2" fill="none" /></>,
  sabre: (k) => <><path d="M-4 -7C-6 -36 6 -62 24 -80C20 -52 10 -28 4 -7z" fill={k.steel} /><path d="M-9 -8h18v4h-18zM9 -6q7 14 -7 20" fill="none" stroke={k.gold} strokeWidth="3" /><rect x="-2" y="-5" width="4" height="18" rx="2" fill={k.leather} /></>,
  lance: (k) => <>{shaft(k, -128, 66)}<path d="M0 -152l5 26h-10z" fill={k.steel} /><path d="M3 -122l30 6l-12 7l12 8l-30 3z" fill={k.cloth} /></>,
  warlance: (k) => <><path d="M-3 -136h6L7 -14h-14z" fill={k.wood} />{[-30, -58, -86, -112].map((y) => <path key={y} d={`M-6 ${y}l12 -10v7l-12 10z`} fill={k.cloth} />)}<path d="M0 -158l5 24h-10z" fill={k.steel} /><path d="M-13 -14q13 -12 26 0l-4 8h-18z" fill={k.gold} /><rect x="-3.4" y="-6" width="6.8" height="52" rx="3" fill={k.wood} /></>,
  javelin: (k) => <>{[-9, 0, 9].map((r) => <g key={r} transform={`rotate(${r})`}>{shaft(k, -72, 50, 3)}<path d="M0 -92l4 20h-8z" fill={k.steel} /></g>)}</>,
  shortbow: (k) => bow(k, 46, 24, k.wood), longbow: (k) => bow(k, 84, 32, k.wood), compbow: (k) => bow(k, 48, 24, k.bone, true),
  elfbow: (k) => <>{bow(k, 82, 34, k.bone, true)}<path d="M8 -34q12 -6 10 -16q-10 4 -10 16zM8 34q12 6 10 16q-10 -4 -10 -16z" fill="#7fb35c" /></>,
  sling: (k) => <><path d="M0 0Q-14 34 0 52Q12 36 3 0" fill="none" stroke={k.leather} strokeWidth="2.6" /><ellipse cx="0" cy="52" rx="8" ry="6" fill={k.steel} /></>,
  xbow: (k) => xbow(k, 1), heavyxbow: (k) => xbow(k, 1.35), gnomexbow: (k) => xbow(k, 1.15, true),
  handgonne: (k) => <><rect x="-44" y="-3" width="52" height="6" rx="3" fill={k.wood} /><rect x="4" y="-7" width="38" height="13" rx="3" fill={k.dark} /><path d="M8 -8h5v15h-5zM34 -8h6v15h-6z" fill={k.gold} /></>,
  arquebus: (k) => gun(k, 52), musket: (k) => gun(k, 70), blunder: (k) => gun(k, 40, 9),
  rockets: (k) => <>{[-14, 0, 14].map((r) => <g key={r} transform={`rotate(${r})`}>{shaft(k, -70, 30, 2.6)}<rect x="-5" y="-86" width="10" height="26" rx="2" fill={k.cloth} /><path d="M-5 -86L0 -98L5 -86z" fill={k.gold} /></g>)}</>,
  firestaff: (k) => <>{shaft(k, -92, 104, 5)}<path d="M-3 -92q-16 -14 -2 -32M3 -92q16 -14 2 -32" fill="none" stroke={k.wood} strokeWidth="4.6" strokeLinecap="round" /><circle cy="-108" r="24" fill={k.fire} stroke="none" /><circle cy="-108" r="7" fill="#ffdf83" /></>,
  wards: (k) => <>{shaft(k, -92, 104, 4.6)}<path d="M0 -128l10 18l-10 18l-10 -18z" fill={k.glow} /><path d="M-16 -96q16 12 32 0" stroke={k.gold} strokeWidth="4" fill="none" /></>
}
const LONG = new Set(['xbow', 'heavyxbow', 'gnomexbow', 'handgonne', 'arquebus', 'musket', 'blunder'])
const BOWS = new Set(['shortbow', 'longbow', 'compbow', 'elfbow'])
const HEAVY2 = new Set(['zweih', 'daneaxe'])
const MACHINES = new Set(['ballista', 'trebuchet', 'bombard', 'culverin', 'falconet'])

// ---------- щиты: середина в (0,0) ----------
const SHIELD: Record<string, (k: Ink, f: string) => ReactNode> = {
  buckler: (k, f) => <><circle r="14" fill={k.steel} /><circle r="14" fill={f} stroke="none" /><circle r="5" fill={k.gold} /></>,
  round: (k, f) => <><circle r="28" fill={k.cloth} />{k.emblem(-15, -15, 30)}<circle r="28" fill={f} /><circle r="26" fill="none" stroke={k.steel} strokeWidth="4" /><circle r="6" fill={k.steel} /></>,
  runeshield: (k, f) => <><circle r="30" fill={k.dark} /><circle r="22" fill={k.cloth} />{k.emblem(-13, -13, 26)}{Array.from({ length: 8 }, (_, i) => <path key={i} d={i % 2 ? 'M-2 -29l4 3l-4 3' : 'M0 -29v6M0 -26l3 -2'} transform={`rotate(${i * 45})`} stroke={k.glow} strokeWidth="1.8" fill="none" />)}<circle r="30" fill={f} /></>,
  wicker: (k, f) => <><ellipse rx="22" ry="28" fill={k.wood} />{[-18, -9, 0, 9, 18].map((y) => { const w = 22 * Math.sqrt(1 - (y / 29) ** 2) / 2; return <path key={y} d={`M${-w * 2} ${y}q${w / 2} -6 ${w} 0t${w} 0t${w} 0t${w} 0`} fill="none" stroke="#d3b27c" strokeWidth="3.4" /> })}<ellipse rx="22" ry="28" fill={f} /><ellipse rx="22" ry="28" fill="none" stroke={k.leather} strokeWidth="4" /></>,
  kite: (k, f) => <><path d="M-24 -30Q0 -44 24 -30Q26 6 0 46Q-26 6 -24 -30z" fill={k.cloth} />{k.emblem(-15, -26, 30)}<path d="M-24 -30Q0 -44 24 -30Q26 6 0 46Q-26 6 -24 -30z" fill={f} stroke={k.gold} strokeWidth="3" /></>,
  scutum: (k, f) => <><path d="M-24 -42Q0 -50 24 -42V42Q0 50 -24 42z" fill={k.cloth} />{k.emblem(-17, -17, 34)}<path d="M-24 -42Q0 -50 24 -42V42Q0 50 -24 42z" fill={f} stroke={k.gold} strokeWidth="3.4" /><path d="M-18 -34l8 8M18 -34l-8 8M-18 34l8 -8M18 34l-8 -8" stroke={k.gold} strokeWidth="2.6" /></>,
  pavise: (k, f) => <><path d="M-26 -52H26V52H-26z" fill={k.cloth} /><path d="M-8 -52H8V52H-8z" fill={k.trim} />{k.emblem(-16, -34, 32)}<path d="M-26 -52H26V52H-26z" fill={f} stroke={k.wood} strokeWidth="4" /></>,
  tower: (k, f) => <><path d="M-28 -46Q0 -64 28 -46V54H-28z" fill={k.steel} /><path d="M-20 -38Q0 -50 20 -38V46H-20z" fill={k.cloth} />{k.emblem(-16, -20, 32)}<path d="M-28 -46Q0 -64 28 -46V54H-28z" fill={f} />{[-40, -10, 20, 48].map((y) => [-24, 24].map((x) => <circle key={x + '' + y} cx={x} cy={y} r="1.9" fill={k.gold} />))}</>
}

// ---------- звери: идут вправо, копыта на y=262, седло около (138,150) ----------
const HORSE = 'M76 164C80 144 104 141 128 148C154 153 176 149 191 138C205 126 214 106 229 91L236 77L243 88C255 95 267 109 277 122C281 130 275 138 266 136C255 133 246 131 239 134C234 146 229 160 220 173C216 187 206 195 189 196C160 202 130 200 107 193C88 193 72 184 76 164z'
const legs = (f: string, far: string) => <>
  <path d="M104 176C104 196 116 202 114 214C108 224 106 232 109 242L108 252L116 262H100L99 250C97 236 98 224 101 214C98 204 88 194 88 178zM204 170C214 186 228 192 232 204C230 214 224 222 216 230L208 238L200 232L210 222C216 214 217 210 215 206C204 200 192 194 190 180z" fill={far} />
  <path d="M80 160C68 184 84 196 82 210C75 220 73 230 77 240L79 252L74 262H91L92 250C90 238 90 228 95 219C104 208 112 198 114 182zM182 178C186 196 192 206 190 220C189 232 191 242 192 251L188 262H206L203 250C203 238 203 228 204 218C208 204 208 192 206 178z" fill={f} />
  <path d="M75 256h17l1 6H73zM189 256h16l2 6h-19zM101 256h11l5 6h-17zM199 230l9 8l-5 5l-8 -9z" fill="#241a12" />
</>
interface Hide { hide: string; far: string; mane: string; trap: ReactNode }
const horse = (k: Hide, head?: ReactNode, tail = true) => <>
  {tail && <path d="M80 152C58 152 52 184 58 216C64 226 68 214 72 200C76 184 82 176 88 166z" fill={k.mane} />}
  {legs(k.hide, k.far)}<path d={HORSE} fill={k.hide} />
  <path d="M190 141C204 126 212 105 229 91L236 78C226 80 214 90 205 104C198 116 188 126 178 133z" fill={k.mane} />
  {head}<path d="M208 160Q222 144 236 134" stroke="#fff" opacity=".18" strokeWidth="4" fill="none" /><circle cx="253" cy="106" r="2.7" fill="#120c08" /><circle cx="273" cy="127" r="1.6" fill="#120c08" />{k.trap}
</>
const bridle = <g fill="none" stroke="#3a2415" strokeWidth="2.6"><path d="M243 95L258 133M262 103L252 131M256 131Q216 150 168 146" /></g>
const antler = (c: string, big: boolean) => <g fill="none" stroke={c} strokeWidth={big ? 6 : 4} strokeLinecap="round" strokeLinejoin="round"><path d={big ? 'M240 86C226 66 226 50 238 34M232 58L214 52M231 48L216 36M244 86C262 70 270 54 266 34M262 62L280 58M267 48L284 40' : 'M238 86C224 64 222 44 234 24M227 60L212 50M226 46L214 32M243 86C252 64 262 48 260 26M254 62L270 52M259 46L274 34'} /></g>
const BEAST: Record<string, { c: string; mane: string; draw: (k: Hide) => ReactNode }> = {
  pony: { c: '#a87b4d', mane: '#e8d5ad', draw: (k) => <g transform="translate(18 48) scale(.88 .82)">{horse(k, bridle)}</g> },
  steppe: { c: '#a8743f', mane: '#3a2618', draw: (k) => horse(k, bridle) }, riding: { c: '#7b4b2a', mane: '#2a1a10', draw: (k) => horse(k, bridle) },
  warhorse: { c: '#5b4030', mane: '#1d130d', draw: (k) => horse(k, bridle) }, destrier: { c: '#38302e', mane: '#0f0b0a', draw: (k) => horse(k, bridle) },
  elk: { c: '#6d4e33', mane: '#40291a', draw: (k) => horse(k, <>{antler('#b89a6c', true)}<path d="M236 136q-4 20 4 28q8 -12 8 -30z" fill={k.mane} /></>, false) },
  stag: { c: '#e2ddd0', mane: '#fffdf4', draw: (k) => horse(k, <>{antler('#d9bd74', false)}{bridle}</>, false) },
  camel: { c: '#c79d62', mane: '#8d6636', draw: (k) => <><path d="M80 158q-14 22 -10 44l7 6q0 -26 12 -40z" fill={k.mane} />{legs(k.hide, k.far)}<path d="M76 166C78 146 92 148 100 136C108 116 124 116 130 138C136 148 146 148 152 136C160 116 176 118 184 142C196 152 206 160 218 150C230 136 228 112 236 96C238 84 246 78 256 80L282 90C288 96 284 104 276 104L256 106C250 126 250 150 236 172C222 192 206 196 188 197C158 202 130 201 107 194C86 194 72 186 76 166z" fill={k.hide} /><path d="M100 136C108 116 124 116 130 138zM152 136C160 116 176 118 184 142zM214 152q14 18 24 8q-8 16 -28 12z" fill={k.mane} /><circle cx="258" cy="90" r="2.7" fill="#120c08" /><path d="M244 82l-6 -10l12 6z" fill={k.hide} /><path d="M262 82L266 104M264 98Q220 150 168 148" fill="none" stroke="#7c1f1f" strokeWidth="3" />{k.trap}</> },
  wolf: { c: '#8b8f96', mane: '#545a64', draw: (k) => <><path d="M80 168C52 160 36 178 26 206C50 214 74 204 92 186z" fill={k.mane} /><path d="M106 186C110 206 124 210 118 226L110 246L118 262H98L96 246C98 230 96 216 86 196zM214 184C228 198 240 206 242 220L246 246L256 260H236L230 246C228 232 216 220 200 206z" fill={k.far} /><path d="M84 176C72 200 88 208 84 224L70 244L74 262H96L92 248L106 226C112 212 120 206 122 190zM186 188C190 210 194 220 192 238L186 262H210L208 246C212 226 214 208 212 190z" fill={k.hide} /><path d="M78 178C82 152 110 146 138 152C162 156 184 150 200 138C212 126 224 118 238 118L240 100L252 114L262 102L264 122C276 128 288 136 298 144C300 152 292 158 282 158C268 160 256 164 248 172C240 188 222 200 200 202C168 206 132 200 108 200C88 198 74 194 78 178z" fill={k.hide} /><path d="M176 148C196 138 212 122 238 118C234 136 238 154 250 170C240 188 226 196 212 198C206 180 194 164 176 148z" fill={k.mane} /><path d="M298 145l-9 -4l-3 8z" fill="#17110d" /><path d="M258 156l4 8l4 -7l4 7l4 -7l4 5l2 -5" fill="#f5f0e2" /><path d="M259 131l10 3l-9 3z" fill="#ffc94a" />{k.trap}</> },
  boar: { c: '#5e4636', mane: '#2b1f18', draw: (k) => <><path d="M106 196L112 240L108 262H92L88 220zM206 196L224 238L228 262H212L200 226z" fill={k.far} /><path d="M80 190L76 236L70 262H92L98 236L112 206zM184 200L190 240L186 262H208L210 236L214 200z" fill={k.hide} /><path d="M70 184C70 150 110 136 146 140C178 138 206 134 228 144C250 150 272 166 290 176L294 192C284 198 268 198 256 200C240 214 214 216 190 214C150 220 112 216 90 212C74 206 68 198 70 184z" fill={k.hide} /><path d="M92 150C126 126 190 118 238 146L228 156C190 142 140 140 98 162z" fill={k.mane} /><path d="M232 146l2 -16l14 18z" fill={k.hide} /><path d="M284 173q12 6 11 20l-9 2z" fill="#b98672" /><path d="M264 196q2 -20 16 -28q-4 16 -2 28z" fill="#f3ead2" /><circle cx="253" cy="166" r="3" fill="#e0692c" /><path d="M70 172q-14 -2 -14 12" fill="none" stroke={k.mane} strokeWidth="5" />{k.trap}</> },
  lizard: { c: '#6f8c4c', mane: '#c0a24a', draw: (k) => <>{[20, 48, 76, 100, 178, 198, 218, 238].map((x, i) => <path key={x} d={`M${x} ${[192, 192, 180, 160, 154, 150, 138, 125][i]}l8 -18l8 14z`} fill={k.mane} />)}<path d="M92 170C62 172 34 192 4 188C30 214 70 214 104 202z" fill={k.hide} /><path d="M112 192L126 226L112 250L122 262H96L98 246L104 226L94 202zM208 192L232 218L226 246L240 260H214L212 242L210 224L194 206z" fill={k.far} /><path d="M80 184L70 218L84 244L72 262H104L100 240L98 220L116 200zM180 196L188 222L178 246L170 262H204L200 244L208 222L210 196z" fill={k.hide} /><path d="M78 184C82 156 114 148 144 152C172 154 196 150 214 140C228 128 244 118 264 118L296 134C302 142 296 150 286 152L254 156C244 170 236 190 214 200C180 210 128 210 102 204C86 200 76 196 78 184z" fill={k.hide} /><path d="M250 156q20 2 44 -10l-6 6l-4 5l-6 -5l-6 6l-6 -4l-6 5z" fill="#f1ead2" /><path d="M260 128l10 1l-6 6z" fill="#ffd34a" /><path d="M110 200q50 10 104 -2q-50 0 -104 2z" fill="#d6c68a" opacity=".8" />{k.trap}</> }
}

// ---------- машины: земля на y=100, ширина около 170 ----------
const wheel = (k: Ink, x: number, r: number) => <g key={x} transform={`translate(${x} ${100 - r})`}><circle r={r} fill={k.wood} /><circle r={r - 5} fill="#17110c" />{[0, 45, 90, 135].map((a) => <rect key={a} x={-r + 2} y="-2" width={r * 2 - 4} height="4" transform={`rotate(${a})`} fill={k.wood} />)}<circle r="5.4" fill={k.steel} /></g>
const beam = (k: Ink, d: string, w: number) => <><path d={d} fill="none" stroke={INK} strokeWidth={w + 2.6} strokeLinejoin="round" /><path d={d} fill="none" stroke="#7c5230" strokeWidth={w} strokeLinejoin="round" /></>
const MACHINE: Record<string, (k: Ink) => ReactNode> = {
  ballista: (k) => <>{beam(k, 'M34 94L78 50L124 94M78 50V94M28 94H130', 8)}<g transform="rotate(-12 78 42)"><rect x="4" y="36" width="150" height="10" fill={k.wood} /><path d="M112 -14Q150 40 112 96" fill="none" stroke={INK} strokeWidth="11" /><path d="M112 -14Q150 40 112 96" fill="none" stroke={k.steel} strokeWidth="8" /><path d="M112 -14L34 40L112 96" fill="none" stroke="#efe4c8" strokeWidth="1.8" /><path d="M34 37h132l12 4l-12 4H34z" fill={k.bone} /><rect x="102" y="26" width="16" height="30" fill={k.gold} /><circle cx="18" cy="41" r="11" fill={k.steel} /></g></>,
  trebuchet: (k) => <>{beam(k, 'M14 92H158M44 92L84 6L124 92M84 6V92M60 58H108', 8)}{beam(k, 'M150 40L4 -62', 7)}<path d="M132 32h34l-5 38h-25z" fill={k.leather} /><path d="M134 44h30" stroke={k.steel} strokeWidth="4" /><path d="M4 -62Q-22 -28 -8 4" fill="none" stroke="#e8dcc0" strokeWidth="2" /><circle cx="-7" cy="9" r="9" fill={k.steel} /><circle cx="84" cy="-6" r="6" fill={k.gold} />{wheel(k, 24, 15)}{wheel(k, 146, 15)}</>,
  bombard: (k) => <><path d="M8 86H160V100H8z" fill={k.wood} />{beam(k, 'M20 86l12 -20M146 86l-10 -22', 8)}<g transform="rotate(-9 84 56)"><path d="M12 38H64V74H12zM60 28H166V84H60z" fill={k.dark} />{[12, 60, 86, 114, 140, 158].map((x) => <rect key={x} x={x} y={x < 60 ? 35 : 25} width="9" height={x < 60 ? 42 : 62} rx="2" fill={k.gold} />)}<ellipse cx="167" cy="56" rx="7" ry="28" fill="#0d0a09" /></g></>,
  culverin: (k) => <><path d="M96 74L6 98L4 90L70 56z" fill={k.wood} /><g transform="rotate(-10 90 54)"><path d="M34 40L176 46V62L34 68q-10 -14 0 -28z" fill={k.gold} />{[36, 70, 108, 146].map((x) => <rect key={x} x={x} y={39 + (x - 36) * 0.045} width="6" height={30 - (x - 36) * 0.09} fill={k.dark} />)}<circle cx="25" cy="54" r="6" fill={k.gold} /><ellipse cx="177" cy="54" rx="4" ry="9" fill="#0d0a09" /></g>{wheel(k, 92, 27)}</>,
  falconet: (k) => <><path d="M92 78L16 98L14 91L70 62z" fill={k.wood} /><g transform="rotate(-8 88 62)"><path d="M46 52L150 56V68L46 73q-7 -10 0 -21z" fill={k.dark} /><path d="M46 51h6v23h-6zM96 53h5v18h-5zM144 54h6v16h-6z" fill={k.gold} /></g>{wheel(k, 88, 21)}</>
}

// ---------- человек: центр x=100, земля y=248, голова около (100,47) ----------
const TORSO = 'M75 76C84 70 92 69 100 69C108 69 116 70 125 76C129 92 125 108 121 120C121 130 123 138 125 148C109 154 91 154 75 148C77 138 79 130 79 120C75 108 71 92 75 76z'
const SKIRT = 'M77 140C91 146 109 146 123 140L132 178C112 187 88 187 68 178z'
const LEG = 'M76 142C73 164 77 182 80 196C78 212 79 226 80 238H97C98 224 98 210 97 196C101 180 101 160 101 144z'
const BOOT = 'M78 200C77 216 78 228 78 236L66 243C62 248 67 251 74 250L97 249L99 236C99 222 99 210 98 200C92 204 84 204 78 200z'
const ARM = 'M117 77C131 73 140 84 142 98C148 108 152 116 153 126L142 131C137 119 128 111 124 101C119 94 117 86 117 77z'
const BENT = 'M117 77C131 73 141 85 141 100C143 114 134 124 120 129L112 119C120 115 125 108 124 101C119 94 117 86 117 77z'
const flip = 'translate(200 0) scale(-1 1)'
interface Dress { fill: string; pat?: string; skirt?: boolean; plate?: boolean; helm: string }
const DRESS: Record<string, Dress> = {
  none: { fill: 'cloth', helm: 'hair' }, hide: { fill: 'leather', pat: 'fur', skirt: true, helm: 'fur' }, gambeson: { fill: 'linen', pat: 'quilt', skirt: true, helm: 'kettle' }, lamellar: { fill: 'steel', pat: 'lamel', skirt: true, helm: 'cone' },
  mail: { fill: 'steel', pat: 'mail', skirt: true, helm: 'nasal' }, scale: { fill: 'steel', pat: 'scale', skirt: true, helm: 'cone' }, lorica: { fill: 'steel', helm: 'galea' }, brigandine: { fill: 'cloth', pat: 'rivet', skirt: true, helm: 'sallet' },
  halfplate: { fill: 'steel', helm: 'morion', plate: true }, plate: { fill: 'steel', plate: true, helm: 'bascinet' }, gothic: { fill: 'steel', plate: true, helm: 'gothic' }, runeplate: { fill: 'blue', plate: true, helm: 'rune' },
  elfmail: { fill: 'steel', pat: 'scale', skirt: true, helm: 'leaf' }, barding: { fill: 'steel', pat: 'mail', helm: 'nasal' }, robes: { fill: 'cloth', helm: 'hood' }, bark: { fill: 'bark', pat: 'grain', skirt: true, helm: 'wood' }
}
type Folk = { skin: string; hair: string; sx: number; sy: number; ears?: number; tusks?: boolean; beard?: boolean; name: string }
export function folkOf(race = ''): Folk {
  const r = race.toLowerCase(), f = (name: string, skin: string, hair: string, sx = 1, sy = 1, x: Partial<Folk> = {}): Folk => ({ name, skin, hair, sx, sy, ...x })
  if (/орк|зирог/.test(r)) return f('орк', '#7d9a5a', '#1c1712', 1.15, 1, { tusks: true, ears: 9 })
  if (/тролл/.test(r)) return f('тролль', '#7f9a98', '#b4502e', 1.2, 1.07, { tusks: true, ears: 16 })
  if (/дварф|гном/.test(r)) return f('дварф', '#d9a581', '#a5582a', 1.2, 0.83, { beard: true })
  if (/дроу|т[её]мные эльф|скугга|сумереч/.test(r)) return f('тёмный эльф', '#807a96', '#ece9f5', 0.94, 1.02, { ears: 14 })
  if (/эльф|элуин|валлин|элеон/.test(r)) return f('эльф', '#edc9aa', '#e2c57e', 0.94, 1.03, { ears: 14 })
  if (/сильва/.test(r)) return f('сильва', '#a3b276', '#4d7a34', 0.95, 1.02, { ears: 12 })
  if (/норд|яна/.test(r)) return f('норд', '#eec6a8', '#d2a355', 1.05, 1.02, { beard: true })
  return f('человек', '#e6b996', '#5b3b24')
}
type Fill = (n: string) => string

function Head({ d, k, F, folk }: { d: Dress; k: Ink; F: Fill; folk: Folk }) {
  const h = d.helm, shut = ['bascinet', 'gothic'].includes(h)
  const dome = 'M85 47C83 27 92 21 100 21C108 21 117 27 115 47C106 42 94 42 85 47z'
  return (
    <g>
      <path d="M93 58h14v14q-7 5 -14 0z" fill={F('skin')} />
      {!shut && folk.ears && <path d={`M88 47l${-folk.ears} ${-folk.ears * 0.62}l${folk.ears * 0.8} ${folk.ears * 0.95}zM112 47l${folk.ears} ${-folk.ears * 0.62}l${-folk.ears * 0.8} ${folk.ears * 0.95}z`} fill={F('skin')} />}
      {h === 'hair' && <path d="M85 50C80 28 90 21 100 21C111 21 120 28 115 50L118 66C111 68 89 68 82 66z" fill={folk.hair} />}
      <path d="M88 44C88 33 93 29 100 29C107 29 112 33 112 44C112 56 107 64 100 64C93 64 88 56 88 44z" fill={F('skin')} />
      <g stroke="none"><path d="M91.5 46.5q3 -2.400 6 0q-3 1.800 -6 0zM102.500 46.500q3 -2.400 6 0q-3 1.800 -6 0z" fill="#fbf6ea" /><circle cx="94.7" cy="46.5" r="1.3" fill="#23303c" /><circle cx="105.6" cy="46.5" r="1.3" fill="#23303c" /></g>
      <path d="M90.8 43.2q3.400 -2 6.700 -.2M102.500 43q3.300 -1.800 6.700 .2" stroke={mix(folk.hair, -0.35)} strokeWidth="1.5" fill="none" /><path d="M100.4 46l1.800 6.600q-1.600 1.200 -3.400 .3M96.600 57.200q3.400 1.300 6.800 0" stroke="#7a4632" strokeWidth="1" fill="none" />
      {folk.beard && <path d={folk.sy < 0.9 ? 'M88 50C86 70 92 88 100 92C108 88 114 70 112 50C109 56 105 55 100 55C95 55 91 56 88 50z' : 'M88 50C88 63 94 71 100 72C106 71 112 63 112 50C109 56 105 55 100 55C95 55 91 56 88 50z'} fill={folk.hair} />}
      {folk.tusks && <path d="M94 59l-1.600 -6.500l3.600 5.200zM106 59l1.600 -6.500l-3.600 5.200z" fill="#f8f1dc" />}
      {h === 'hair' && <path d="M86 46C85 31 92 25 101 25C110 25 115 33 114 46C110 40 108 36 104 35C98 38 90 39 86 46z" fill={folk.hair} />}
      {h === 'fur' && <><path d="M82 50C78 28 90 17 100 17C110 17 122 28 118 50L122 68L112 62C115 46 112 36 100 35C88 36 85 46 88 62L78 68z" fill={k.leather} /><path d="M82 50C78 28 90 17 100 17C110 17 122 28 118 50L112 56C114 44 110 36 100 35C90 36 86 44 88 56z" fill={F('fur')} stroke="none" /><path d="M86 24l-5 -11l12 6zM114 24l5 -11l-12 6z" fill={k.leather} /></>}
      {h === 'kettle' && <><path d="M88 40C88 24 94 19 100 19C106 19 112 24 112 40z" fill={k.steel} /><path d="M76 43Q100 31 124 43Q100 48 76 43z" fill={k.steel} /></>}
      {h === 'cone' && <><path d="M86 44C87 32 95 24 100 9C105 24 113 32 114 44Q100 37 86 44z" fill={k.steel} /><path d="M86 44q-2 14 2 22l6 -3q-4 -9 -3 -19zM114 44q2 14 -2 22l-6 -3q4 -9 3 -19z" fill={F(d.fill)} /><path d="M100 10v28M85 42q15 -8 30 0" stroke={k.gold} strokeWidth="2.6" fill="none" /><path d="M100 10q-3 -10 10 -12q-3 7 -6 12z" fill={k.cloth} /></>}
      {h === 'nasal' && <><path d="M84 44C80 58 82 70 78 76Q100 84 122 76C118 70 120 58 116 44L111 44Q113 60 100 65Q87 60 89 44z" fill={k.steel} /><path d="M84 44C80 58 82 70 78 76Q100 84 122 76C118 70 120 58 116 44L111 44Q113 60 100 65Q87 60 89 44z" fill={F('mail')} /><path d="M85 44C86 28 94 20 100 15C106 20 114 28 115 44Q100 38 85 44z" fill={k.steel} /><path d="M98 38h4v14h-4z" fill={k.steel} /><path d="M100 16v22M85 43q15 -7 30 0" stroke={k.gold} strokeWidth="2.2" fill="none" /></>}
      {h === 'galea' && <><path d="M76 26C80 4 120 4 124 26C116 15 84 15 76 26z" fill={k.cloth} /><path d="M80 22l3 -8M88 17l1 -9M96 15v-9M104 15v-9M112 17l-1 -9M120 22l-3 -8" stroke={INK} opacity=".5" /><path d={dome} fill={k.gold} /><path d="M85 46q-3 12 4 20l5 -4q-3 -8 -2 -18zM115 46q3 12 -4 20l-5 -4q3 -8 2 -18z" fill={k.gold} /><path d="M83 45q17 -10 34 0l-1 4q-16 -9 -32 0z" fill={k.gold} /></>}
      {h === 'sallet' && <><path d="M83 46C82 26 92 20 100 20C110 20 118 28 119 44L132 56Q118 56 112 50Q100 42 83 46z" fill={k.steel} /><path d="M83 46q15 -8 30 3" stroke={k.gold} strokeWidth="2" fill="none" /></>}
      {h === 'morion' && <><path d="M88 40C90 28 94 24 100 23C106 24 110 28 112 40z" fill={k.steel} /><path d="M91 30Q100 4 109 30Q100 22 91 30z" fill={k.steel} /><path d="M72 36Q82 46 100 42Q118 46 128 36Q120 52 100 47Q80 52 72 36z" fill={k.steel} /><path d="M112 34q14 -14 22 -4q-10 2 -18 9z" fill={k.cloth} /></>}
      {h === 'bascinet' && <><path d="M84 46C82 28 92 22 100 12C108 22 118 28 116 46C120 60 114 70 100 72C86 70 80 60 84 46z" fill={k.steel} /><path d="M86 42Q100 38 114 42L112 56L100 68L88 56z" fill={k.steel} /><path d="M89 47h9M102 47h9" stroke="#0b0806" strokeWidth="2.6" /><path d="M94 56v5M100 57v7M106 56v5" stroke="#0b0806" strokeWidth="1.6" /><path d="M100 13C92 -4 112 -8 120 6C112 2 106 6 102 14z" fill={k.cloth} /></>}
      {h === 'gothic' && <><path d="M83 46C82 26 92 19 100 19C109 19 118 27 119 43L136 58Q120 60 112 54L83 54z" fill={k.steel} /><path d="M85 56H115C114 70 108 78 100 80C92 78 86 70 85 56z" fill={k.steel} /><path d="M86 48h26" stroke="#0b0806" strokeWidth="2.8" /><path d="M100 20v24M91 25q-3 10 -2 20M109 25q4 8 5 18" stroke="#39414b" fill="none" /><path d="M96 21C78 6 88 -14 104 -10C98 -4 100 6 106 18z" fill={k.cloth} /></>}
      {h === 'rune' && <><path d={dome} fill={F('blue')} /><path d="M85 38C70 34 66 20 70 8C74 20 80 24 88 26zM115 38C130 34 134 20 130 8C126 20 120 24 112 26z" fill={k.bone} /><path d="M83 46q17 -9 34 0v5q-17 -9 -34 0z" fill={k.gold} /><path d="M97 26l6 6l-6 6" stroke={k.glow} strokeWidth="2.2" fill="none" /><path d="M85 48q-2 12 4 18l4 -4q-3 -6 -2 -14zM115 48q2 12 -4 18l-4 -4q3 -6 2 -14z" fill={F('blue')} /></>}
      {h === 'leaf' && <><path d="M84 50C80 32 90 24 100 4C110 24 120 32 116 50C112 42 106 38 100 46C94 38 88 42 84 50z" fill={k.steel} /><path d="M100 8V40M88 40q4 -14 12 -24M112 40q-4 -14 -12 -24" stroke={k.gold} strokeWidth="1.6" fill="none" /><circle cx="100" cy="36" r="3" fill={k.glow} /><path d="M84 44q-14 -8 -16 -22q14 6 20 14zM116 44q14 -8 16 -22q-14 6 -20 14z" fill={k.steel} /></>}
      {h === 'hood' && <><path d="M78 76C76 42 84 16 102 14C118 18 124 44 122 76C116 70 116 60 114 46C110 34 90 34 86 46C84 60 84 70 78 76z" fill={k.cloth} /><path d="M86 46C90 34 110 34 114 46C116 60 116 70 122 76" stroke={k.trim} strokeWidth="2.6" fill="none" /></>}
      {h === 'wood' && <><path d={dome} fill={F('bark')} /><path d="M90 26C84 14 76 12 72 4M80 13l-10 -1M110 26C116 14 124 12 128 4M120 13l10 -1M100 22V6" stroke="#6d5638" strokeWidth="4" fill="none" strokeLinecap="round" />{[[72, 5], [68, 13], [128, 5], [131, 13], [100, 5], [84, 21], [116, 21]].map(([x, y]) => <path key={x} d={`M${x} ${y + 6}q-8 -6 0 -14q8 8 0 14z`} fill={F('leaf')} />)}</>}
    </g>
  )
}

function Body({ armor, k, F, only }: { armor: string; k: Ink; F: Fill; only?: boolean }) {
  const d = DRESS[armor] ?? DRESS.none
  const over = (p: string) => <><path d={p} fill={F(d.fill)} />{d.pat && <path d={p} fill={F(d.pat)} stroke="none" />}<path d={p} fill={F('form')} stroke="none" /></>
  const robe = 'M76 74Q100 66 124 74C130 110 136 180 146 240Q100 254 54 240C64 180 70 110 76 74z'
  if (armor === 'robes') return <g><path d={robe} fill={k.cloth} /><path d="M92 71L96 246M108 71L104 246" stroke={k.trim} strokeWidth="4" fill="none" /><path d={robe} fill={F('form')} stroke="none" /><path d="M72 134Q100 142 128 134v8Q100 150 72 142z" fill={k.gold} />{k.emblem(88, 86, 24)}<path d="M68 190l10 42M130 186l-10 46" stroke="#000" opacity=".28" strokeWidth="3" /></g>
  const tabard = !d.plate && !['none', 'hide', 'brigandine', 'lorica', 'bark'].includes(armor)
  return (
    <g>
      {d.skirt && over(SKIRT)}
      {d.plate && <path d="M78 140Q100 150 122 140L130 170L116 180L104 158H96L84 180L70 170z" fill={F(d.fill)} />}
      {armor === 'lorica' && [78, 88, 98, 108, 118].map((x, i) => <path key={x} d={`M${x - 3} 146h9v30l-4.5 4l-4.5 -4z`} fill={i % 2 ? k.leather : k.cloth} />)}
      {over(TORSO)}
      {armor === 'none' && <path d="M91 70l9 16l9 -16M100 86v18" stroke="#e8dcc0" strokeWidth="2.2" fill="none" />}
      {armor === 'lorica' && [84, 95, 106, 117].map((y) => <path key={y} d={`M75 ${y}Q100 ${y + 7} 125 ${y}`} stroke="#2a2f36" strokeWidth="2" fill="none" />)}
      {d.plate && <><path d="M100 70V118M79 118Q100 132 121 118M78 92Q88 104 98 96M122 92Q112 104 102 96" stroke="#2c333c" strokeWidth="1.5" fill="none" /><path d="M85 80Q92 74 94 90" stroke="#fff" strokeWidth="3" opacity=".6" fill="none" /></>}
      {armor === 'gothic' && <path d="M84 116L100 82L116 116M90 118L100 96L110 118M74 172l10 -26M126 172l-10 -26" stroke="#2c333c" strokeWidth="1.3" fill="none" />}
      {armor === 'runeplate' && <path d="M92 86l8 10l-8 10M104 84v24M108 90l-4 4" stroke={k.glow} strokeWidth="2.6" fill="none" />}
      {armor === 'halfplate' && <path d="M79 122Q100 132 121 122L124 134Q100 144 76 134z" fill={k.cloth} />}
      {tabard && <><path d="M86 82H114L116 172L100 180L84 172z" fill={k.cloth} opacity=".94" />{k.emblem(88, 90, 24)}</>}
      {armor === 'bark' && <path d="M82 84q-8 -8 -2 -16q8 6 2 16zM116 104q10 -4 8 -14q-10 2 -8 14zM86 126q-10 0 -10 -10q10 0 10 10z" fill={F('leaf')} />}
      {!tabard && !d.plate && armor !== 'none' && !only && <path d="M80 76Q90 90 122 124" stroke={k.leather} strokeWidth="5" fill="none" />}
      <path d="M77 134Q100 142 123 134V142Q100 150 77 142z" fill={k.leather} /><rect x="94" y="136" width="12" height="11" rx="2" fill={k.gold} />
    </g>
  )
}
const Pauldrons = ({ armor, k, F }: { armor: string; k: Ink; F: Fill }) => {
  const d = DRESS[armor] ?? DRESS.none
  const one = d.plate || armor === 'lorica' ? <><path d="M112 72C130 64 146 76 146 96C136 98 124 94 116 88z" fill={F(d.fill)} /><path d="M116 80Q132 78 143 90" stroke="#2c333c" strokeWidth="1.5" fill="none" />{armor !== 'halfplate' && <path d="M143 95q4 8 3 14l-14 -4q-3 -6 -6 -11z" fill={F(d.fill)} />}</>
    : armor === 'hide' ? <path d="M110 70C132 62 148 76 148 98L138 92L134 102L126 92L118 98z" fill={k.leather} /> : armor === 'elfmail' ? <path d="M112 74C128 66 152 74 158 86C144 88 126 96 116 90z" fill={k.gold} /> : armor === 'bark' ? <path d="M112 74C122 60 138 64 154 60C152 78 146 94 132 96L116 90z" fill={F('bark')} /> : null
  return one ? <g>{one}<g transform={flip}>{one}</g></g> : null
}

const DEFAULT_WEAPON: Record<string, string> = { line: 'spear', light: 'javelin', archers: 'shortbow', xbow: 'xbow', guns: 'arquebus', heavycav: 'lance', lightcav: 'sabre', horsearch: 'compbow', siege: 'ballista', cannon: 'falconet', mages: 'firestaff', templars: 'mace', beasts: 'club', scouts: 'javelin', sappers: 'axe', marines: 'sword' }
const DEFAULT_MOUNT: Record<string, string> = { heavycav: 'warhorse', lightcav: 'riding', horsearch: 'steppe', beasts: 'wolf' }
const METAL: Record<string, string> = { mail: '#98a1ab', scale: '#a3a07c', lamellar: '#a88a58', gothic: '#dde4ea', plate: '#cdd4dc', elfmail: '#b9d2bd', lorica: '#b9bdc4' }
/** общая деталь, по которой рисуется национальная */
export const look = (id?: string): string => (id ? PART[id]?.look ?? id : '')
const inkOf = (u: string, c1: string, c2: string, h?: Heraldry): { k: Ink; F: Fill } => {
  const F = (n: string): string => `url(#${u}${n})`
  const e = h && EMBLEMS[h.emblem]
  return { F, k: { steel: F('steel'), dark: F('dark'), wood: F('wood'), gold: F('gold'), leather: F('leather'), cloth: F('cloth'), trim: F('trim'), glow: '#8fe1ff', fire: F('fire'), bone: F('bone'), emblem: (x, y, s) => e ? <g transform={`translate(${x} ${y}) scale(${s / 100})`} stroke="none">{e.draw(h.emblemColor === c1 ? c2 : h.emblemColor, c1)}</g> : <path d={`M${x + s / 2} ${y + s * 0.12}l${s * 0.3} ${s * 0.38}l${-s * 0.3} ${s * 0.38}l${-s * 0.3} ${-s * 0.38}z`} fill={c2} stroke="none" /> } }
}

export function Soldier({ t, c1, c2, size = 260, race, heraldry }: { t: CompanyTemplate; c1: string; c2: string; size?: number; race?: string; heraldry?: Heraldry }) {
  const u = 's' + useId().replace(/\W/g, '')
  const p = t.parts, own = Object.values(p).some((x) => x && PART[x]?.only)
  const W = look(p.weapon) || DEFAULT_WEAPON[t.arm] || 'spear', A = look(p.armor) || 'gambeson', S = look(p.shield) || 'noshield', B = look(p.banner) || 'nobanner'
  const m0 = look(p.mount), M = m0 && m0 !== 'nomount' ? m0 : !m0 ? DEFAULT_MOUNT[t.arm] ?? '' : ''
  const beast = BEAST[M], folk = folkOf(race), d = DRESS[A] ?? DRESS.none
  const { k, F } = inkOf(u, c1, c2, heraldry)
  const machine = MACHINES.has(W), both = LONG.has(W) || BOWS.has(W) || HEAVY2.has(W) || machine, stand = S === 'pavise' || S === 'tower'
  const training = look(p.training), elite = ['guard', 'veteran'].includes(training), kit = new Set(t.kit)
  const sleeve = A === 'none' ? F('linen') : F(d.fill)
  const arm = (shape: string) => <><path d={shape} fill={sleeve} />{d.pat && <path d={shape} fill={F(d.pat)} stroke="none" />}<path d={shape} fill={F('form')} stroke="none" /></>
  const hand = (x: number, y: number) => <ellipse cx={x} cy={y} rx="6.6" ry="7.2" fill={d.plate ? F(d.fill) : F('leather')} />
  const flag = B !== 'nobanner' && (
    <g transform="translate(66 0)">
      <rect x="-2.4" y="-30" width="4.8" height="190" rx="2" fill={k.wood} />
      {B === 'eagle' ? <><path d="M0 -34C-12 -52 -34 -52 -42 -40C-26 -40 -18 -32 -8 -26L0 -20L8 -26C18 -32 26 -40 42 -40C34 -52 12 -52 0 -34z" fill={k.gold} /><circle cy="-46" r="6" fill={k.gold} /><path d="M-16 -16H16V26L0 18L-16 26z" fill={k.cloth} />{k.emblem(-11, -12, 22)}</>
        : <><path d={B === 'legend' ? 'M-2 -26C-24 -32 -40 -20 -64 -28L-54 -10L-66 12L-52 24C-36 30 -22 20 -2 26z' : B === 'company' ? 'M-2 -26L-54 -12L-2 6z' : B === 'house' ? 'M-2 -26H-46V30L-35 22L-24 32L-13 22L-2 32z' : 'M-2 -26C-22 -32 -36 -20 -56 -26V22C-36 28 -22 16 -2 22z'} fill={k.cloth} stroke={k.trim} strokeWidth="2.6" />{k.emblem(B === 'company' ? -30 : -44, B === 'company' ? -22 : -16, B === 'company' ? 20 : 34)}{B === 'holy' && <circle cx="-28" cy="0" r="24" fill="none" stroke={k.gold} strokeWidth="2" />}<path d="M0 -44l5 14h-10z" fill={k.gold} /></>}
    </g>
  )
  const figure = (
    <g>
      {(elite || t.arm === 'scouts') && <path d={beast ? 'M78 76C66 104 58 136 58 160Q80 176 100 156L122 76z' : 'M78 76C62 120 56 180 60 226Q100 240 140 226C144 180 138 120 122 76z'} fill={k.cloth} />}
      {!machine && flag}
      {both && !machine && !stand && SHIELD[S] && <g transform="translate(118 112) rotate(14)">{SHIELD[S](k, F('form'))}</g>}
      {(BOWS.has(W) || W === 'rockets') && <g transform="rotate(24 120 90)"><rect x="112" y="52" width="13" height="52" rx="5" fill={k.leather} />{[114, 118, 122].map((x) => <path key={x} d={`M${x} 54V34l-3 -6h6l-3 6`} stroke={k.wood} strokeWidth="1.8" fill={k.cloth} />)}</g>}
      {!beast && A !== 'robes' && <><g transform={flip}><path d={LEG} fill={d.plate ? F(d.fill) : F('hose')} /><path d={BOOT} fill={d.plate ? F(d.fill) : F('leather')} /></g><path d={LEG} fill={d.plate ? F(d.fill) : F('hose')} /><path d={BOOT} fill={d.plate ? F(d.fill) : F('leather')} />{d.plate && <><circle cx="89" cy="194" r="7" fill={F(d.fill)} /><circle cx="111" cy="194" r="7" fill={F(d.fill)} /></>}</>}
      {beast ? <><clipPath id={u + 'cut'}><rect x="0" y="-60" width="240" height="216" /></clipPath><g clipPath={`url(#${u}cut)`}><Body armor={A} k={k} F={F} /></g></> : <Body armor={A} k={k} F={F} />}
      <Head d={d} k={k} F={F} folk={folk} />
      {LONG.has(W) || HEAVY2.has(W) ? <>
        <g transform={HEAVY2.has(W) ? 'translate(118 132) rotate(24)' : 'translate(102 126) rotate(-24)'}>{WEAPON[W](k)}</g>
        <g transform="translate(0 4)">{arm(BENT)}{hand(115, 125)}</g><g transform={`${flip} translate(0 ${HEAVY2.has(W) ? 14 : 8})`}>{arm(BENT)}{hand(115, 125)}</g>
      </> : BOWS.has(W) ? <>
        <g transform={flip}>{arm(ARM)}</g><g transform="translate(50 128) scale(-1 1)">{WEAPON[W](k)}</g><g transform={flip}>{hand(149, 128)}</g>{arm(BENT)}<path d="M112 124L70 134M70 134l8 -5M70 134l8 2" stroke={k.wood} strokeWidth="2.4" fill="none" />{hand(115, 125)}
      </> : <>
        {arm(ARM)}{!machine && <g transform="translate(149 128)">{WEAPON[W]?.(k)}</g>}{hand(149, 128)}
        <g transform={flip}>{arm(ARM)}{hand(149, 128)}</g>
      </>}
      <Pauldrons armor={A} k={k} F={F} />
      {kit.has('horns') && <path d="M80 142q-10 18 8 22q-12 6 -18 -6q-2 -10 6 -18z" fill={k.bone} />}
      {elite && <path d="M112 90l3 6l6 1l-4.5 4l1 6l-5.5 -3l-5.5 3l1 -6l-4.5 -4l6 -1z" fill={k.gold} />}
      {!both && SHIELD[S] && !stand && <g transform={`translate(54 130) scale(1 ${folk.sx / folk.sy})`}>{SHIELD[S](k, F('form'))}</g>}
      {stand && !machine && <g transform={both ? 'translate(40 196)' : 'translate(52 150)'}>{SHIELD[S](k, F('form'))}</g>}
      {(t.arm === 'mages' || kit.has('battlemage')) && <circle cx="51" cy="122" r="17" fill={F('arc')} stroke="none" />}
    </g>
  )
  const [vx, vy, vw, vh] = beast ? [0, -34, 306, 366] : machine ? [-20, -10, 330, 290] : [-14, B === 'eagle' ? -56 : -38, 228, B === 'eagle' ? 316 : 298]
  const trapPath = 'M82 152Q136 140 190 146L212 168C214 190 206 212 200 222L186 212L172 226L158 212L142 226L126 212L110 226L96 212L84 222C74 200 74 170 82 152z'
  const trap = A === 'barding' || t.arm === 'heavycav' ? <><path d={trapPath} fill={k.cloth} stroke={k.trim} strokeWidth="2.6" />{k.emblem(84, 166, 34)}<path d={trapPath} fill={F('form')} stroke="none" /></> : <path d="M104 144Q136 152 170 144L166 184Q136 192 110 184z" fill={k.cloth} stroke={k.trim} strokeWidth="2" />
  return (
    <svg viewBox={`${vx} ${vy} ${vw} ${vh}`} width={size} height={(size * vh) / vw} className="ds-soldier" role="img" aria-label={`${t.name}: ${folk.name}`}>
      <Paints u={u} c1={c1} c2={c2} skin={folk.skin} metal={METAL[A] ?? '#b7bec8'} hide={beast?.c ?? '#6b4429'} />
      <circle cx={vx + vw / 2} cy={vy + vh * 0.48} r={vw * 0.5} fill={F('halo')} />
      <ellipse cx={beast ? 146 : machine ? 150 : 100} cy={beast ? 322 : 250} rx={beast ? 106 : machine ? 150 : 56} ry="8" fill="#000" opacity=".42" />
      <g stroke={INK} strokeWidth="1.3" strokeLinejoin="round">
        {beast ? <>
          <g transform="translate(0 60)">{beast.draw({ hide: F('hide'), far: mix(beast.c, -0.5), mane: beast.mane, trap })}</g>
          <g transform={`translate(${138 - 94 * folk.sx} ${206 - 139 * folk.sy}) scale(${0.94 * folk.sx} ${0.94 * folk.sy})`}>{figure}</g>
          <path d="M122 196C142 190 160 198 164 212C166 228 160 244 158 258L170 264C174 270 170 273 162 272L144 270C142 254 144 240 142 228C134 220 124 214 122 196z" fill={d.plate ? F(d.fill) : F('leather')} /><path d="M142 272h32" stroke={k.steel} strokeWidth="4" />
        </> : machine ? <><g transform="translate(118 148)">{MACHINE[W](k)}</g><g transform={`translate(-22 ${248 * (1 - 0.8 * folk.sy)}) scale(${0.8 * folk.sx} ${0.8 * folk.sy})`}>{figure}</g></>
          : <g transform={`translate(${100 * (1 - folk.sx)} ${248 * (1 - folk.sy)}) scale(${folk.sx} ${folk.sy})`}>{figure}</g>}
      </g>
      {own && <path transform={`translate(${vx + 6} ${vy + 4})`} d="M0 0h22v32l-11 -8l-11 8z" fill={c1} stroke={k.gold} strokeWidth="2" />}
    </svg>
  )
}

/** деталь отдельно, для значка; null — у детали нет рисунка */
export function PartArt({ id, c1 = '#7d2f2b', c2 = '#d8c48a', size = 34, heraldry }: { id: string; c1?: string; c2?: string; size?: number; heraldry?: Heraldry }) {
  const u = 'p' + useId().replace(/\W/g, ''), l = look(id), slot = PART[id]?.slot
  const { k, F } = inkOf(u, c1, c2, heraldry)
  let vb = '', art: ReactNode = null
  if (slot === 'weapon' && WEAPON[l]) {
    const gunlike = LONG.has(l), isBow = BOWS.has(l), tall = /spear|pike|halberd|glaive|scythe|lance|staff|wards|daneaxe/.test(l)
    vb = gunlike ? '-52 -52 104 104' : isBow ? '-60 -60 120 120' : tall ? '-46 -46 92 92' : '-46 -46 92 92'
    art = <g transform={gunlike ? 'rotate(-35)' : isBow ? `rotate(35) translate(-6 0) scale(${l === 'longbow' || l === 'elfbow' ? 0.74 : 1.2})` : tall ? 'rotate(38) translate(-3 100)' : `rotate(38) translate(0 ${l === 'zweih' ? 36 : l === 'sling' ? -26 : 28}) scale(${l === 'zweih' ? 0.8 : 1})`}>{WEAPON[l](k)}</g>
  } else if (slot === 'weapon' && MACHINE[l]) { vb = l === 'trebuchet' ? '-30 -76 210 190' : '-6 -24 190 130'; art = MACHINE[l](k) }
  else if (slot === 'shield' && SHIELD[l]) { const r = /pavise|tower|scutum|kite/.test(l) ? 58 : l === 'buckler' ? 24 : 34; vb = `${-r} ${-r} ${r * 2} ${r * 2}`; art = SHIELD[l](k, F('form')) }
  else if (slot === 'mount' && BEAST[l]) { vb = '0 14 306 256'; const b = BEAST[l]; art = b.draw({ hide: F('hide'), far: mix(b.c, -0.5), mane: b.mane, trap: null }) }
  else if (slot === 'armor' && DRESS[l]) { vb = l === 'robes' ? '30 62 140 188' : '46 60 108 128'; art = <><Body armor={l} k={k} F={F} only /><Pauldrons armor={l} k={k} F={F} /></> }
  if (!art) return null
  return <svg viewBox={vb} width={size} height={size} className="ds-art" aria-hidden="true"><Paints u={u} c1={c1} c2={c2} skin="#e6b996" metal={METAL[l] ?? '#b7bec8'} hide={BEAST[l]?.c ?? '#6b4429'} /><g stroke={INK} strokeWidth={slot === 'mount' ? 3 : 1.8} strokeLinejoin="round">{art}</g></svg>
}

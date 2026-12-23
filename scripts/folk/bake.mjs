// Заготовки жителей из MakeHuman (CC0): телосложения, черты лица, волосы, бороды, выкройки одежды по фигуре.
//   node scripts/folk/bake.mjs [папка с makehuman]    → src/renderer/src/assets/folk/{folk.bin,folk.json,skin.webp,hair.webp}
// Исходники в проект не кладём: https://github.com/makehumancommunity/makehuman, пакеты system, hair01, beards.
// Берём только то, что в самих файлах помечено CC0 (часть причёсок и бород идёт под AGPL и CC BY: их нет в списке).
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'

const SRC = process.argv[2] ?? 'E:/AI-data/makehuman', D = SRC + '/src/makehuman/data/', X = SRC + '/x/'
const OUT = 'src/renderer/src/assets/folk/'
const { MeshoptSimplifier } = await import(pathToFileURL(SRC + '/tool/node_modules/meshoptimizer/index.js').href)
await MeshoptSimplifier.ready

// ---------- сетка ----------
const readObj = (file) => {
  const v = [], uv = [], groups = {}
  let g = ''
  for (const l of fs.readFileSync(file, 'utf8').split('\n')) {
    const a = l.trim().split(/\s+/)
    if (a[0] === 'v') v.push(+a[1], +a[2], +a[3])
    else if (a[0] === 'vt') uv.push(+a[1], +a[2])
    else if (a[0] === 'g') g = a[1]
    else if (a[0] === 'f') (groups[g] ??= []).push(a.slice(1).map((c) => c.split('/').slice(0, 2).map((n) => +n - 1)))
  }
  return { v: Float64Array.from(v), uv, groups }
}
const base = readObj(D + '3dobjs/base.obj'), NV = base.v.length / 3
const target = (() => {
  const had = new Map()
  return (name) => {
    if (had.has(name)) return had.get(name)
    const out = []
    for (const l of fs.readFileSync(D + 'targets/' + name + '.target', 'utf8').split('\n')) {
      if (!l || l[0] === '#') continue
      const a = l.trim().split(/\s+/).map(Number)
      if (a.length === 4) out.push(a)
    }
    had.set(name, out)
    return out
  }
})()
const add = (v, name, k) => { if (k) for (const [i, x, y, z] of target(name)) { v[i * 3] += x * k; v[i * 3 + 1] += y * k; v[i * 3 + 2] += z * k } }
const both = (v, name, k) => { add(v, name.replace('*', 'l'), k); add(v, name.replace('*', 'r'), k) }

/** Фигура целиком: пол, возраст (young/old/child), мускулы и вес −1…1 */
function figure({ sex, age = 'young', muscle = 0, weight = 0, ideal = 0, more = {} }) {
  const v = Float64Array.from(base.v)
  add(v, `macrodetails/caucasian-${sex}-${age}`, 1)
  const mus = [['min', Math.max(0, -muscle)], ['average', 1 - Math.abs(muscle)], ['max', Math.max(0, muscle)]]
  const wei = [['min', Math.max(0, -weight)], ['average', 1 - Math.abs(weight)], ['max', Math.max(0, weight)]]
  for (const [m, a] of mus) for (const [w, b] of wei) if (a * b) {
    add(v, `macrodetails/universal-${sex}-${age}-${m}muscle-${w}weight`, a * b)
    if (ideal) add(v, `macrodetails/proportions/${sex}-${age}-${m}muscle-${w}weight-${ideal > 0 ? 'ideal' : 'uncommon'}proportions`, a * b * Math.abs(ideal))
  }
  for (const k in more) k.includes('*') ? both(v, k, more[k]) : add(v, k, more[k])
  return v
}

// ---------- кости: полторы сотни костей MakeHuman сводим к нашим ----------
const B = ['trunk', 'neck', 'armL', 'foreL', 'armR', 'foreR', 'hipL', 'kneeL', 'footL', 'hipR', 'kneeR', 'footR'], BI = Object.fromEntries(B.map((b, i) => [b, i]))
const toBone = (n) => {
  const s = n.endsWith('.L') ? 'L' : n.endsWith('.R') ? 'R' : ''
  if (/^(root|spine|pelvis|breast|clavicle)/.test(n)) return [['trunk', 1]]
  if (/^shoulder/.test(n)) return [['trunk', 0.55], ['arm' + s, 0.45]]
  if (/^upperarm/.test(n)) return [['arm' + s, 1]]
  if (/^(lowerarm|wrist|metacarpal|finger)/.test(n)) return [['fore' + s, 1]]
  if (/^upperleg/.test(n)) return [['hip' + s, 1]]
  if (/^lowerleg/.test(n)) return [['knee' + s, 1]]
  if (/^(foot|toe)/.test(n)) return [['foot' + s, 1]]
  if (n === 'neck01') return [['trunk', 0.8], ['neck', 0.2]]
  if (n === 'neck02') return [['trunk', 0.45], ['neck', 0.55]]
  if (n === 'neck03') return [['trunk', 0.15], ['neck', 0.85]]
  return [['neck', 1]]
}
const W = new Float32Array(NV * B.length), finger = new Float32Array(NV)
{
  const raw = JSON.parse(fs.readFileSync(D + 'rigs/default_weights.mhw', 'utf8')).weights
  for (const n in raw) for (const [i, w] of raw[n]) { for (const [b, k] of toBone(n)) W[i * B.length + BI[b]] += w * k; if (/^finger[2-5]-[123]/.test(n)) finger[i] += w * +n[8] }
  for (let i = 0; i < NV; i++) { let s = 0; for (let b = 0; b < B.length; b++) s += W[i * B.length + b]; if (s) for (let b = 0; b < B.length; b++) W[i * B.length + b] /= s; else W[i * B.length] = 1 }
}
const joint = (v, name) => {
  const ids = new Set(base.groups['joint-' + name].flat().map((c) => c[0])), p = [0, 0, 0]
  for (const i of ids) for (let k = 0; k < 3; k++) p[k] += v[i * 3 + k] / ids.size
  return p
}
const sub = (a, b) => a.map((x, i) => x - b[i]), len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l) }
/** поворот, переводящий направление a в b */
const turn = (a, b) => {
  a = unit(a); b = unit(b)
  const [x, y, z] = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], k = 1 / (1 + c)
  return [x * x * k + c, x * y * k - z, x * z * k + y, x * y * k + z, y * y * k + c, y * z * k - x, x * z * k - y, y * z * k + x, z * z * k + c]
}
const mul = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]
const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1]

/** Руки вниз, ноги ровно, метры, пол в нуле. limb: укоротить ноги и руки, bulk: раздать туловище (дварфы) */
function settle(v, { leg = 1, arm = 1, bulk = 1, head = 1, thick = 1 } = {}) {
  const J = {}
  for (const [s, k] of [['L', 'l'], ['R', 'r']]) Object.assign(J, { ['shoulder' + s]: joint(v, k + '-shoulder'), ['elbow' + s]: joint(v, k + '-elbow'), ['wrist' + s]: joint(v, k + '-hand'), ['hip' + s]: joint(v, k + '-upper-leg'), ['knee' + s]: joint(v, k + '-knee'), ['ankle' + s]: joint(v, k + '-ankle') })
  J.neck = joint(v, 'neck'); J.head = joint(v, 'head'); J.pelvis = joint(v, 'pelvis')
  const M = {} // кость → [матрица, старая точка, новая точка, масштаб вдоль и поперёк]
  const N = {}
  const wide = (p) => [J.pelvis[0] + (p[0] - J.pelvis[0]) * bulk, p[1], J.pelvis[2] + (p[2] - J.pelvis[2]) * (1 + (bulk - 1) * 0.7)]
  const cen = J.pelvis
  M.trunk = [ID, cen, cen, [bulk, 1, 1 + (bulk - 1) * 0.7]]
  N.neck = wide(J.neck)
  M.neck = [ID, J.neck, N.neck, [head, head, head]]
  for (const s of ['L', 'R']) {
    const q = s === 'L' ? 1 : -1
    const place = (bone, from, to, start, dir, k, w) => { const l = len(sub(to, from)) * k, d = unit(dir); M[bone] = [turn(sub(to, from), dir), from, start, [w, k, w]]; return start.map((x, i) => x + d[i] * l) }
    N['shoulder' + s] = wide(J['shoulder' + s])
    N['elbow' + s] = place('arm' + s, J['shoulder' + s], J['elbow' + s], N['shoulder' + s], [q * 0.13, -1, -0.03], arm, thick)
    N['wrist' + s] = place('fore' + s, J['elbow' + s], J['wrist' + s], N['elbow' + s], [q * 0.05, -1, 0.17], arm, thick)
    N['hip' + s] = wide(J['hip' + s])
    N['knee' + s] = place('hip' + s, J['hip' + s], J['knee' + s], N['hip' + s], [q * -0.015, -1, 0.012], leg, thick)
    N['ankle' + s] = place('knee' + s, J['knee' + s], J['ankle' + s], N['knee' + s], [q * 0.012, -1, -0.03], leg, thick)
    M['foot' + s] = [ID, J['ankle' + s], N['ankle' + s], [thick, 1, 1 + (thick - 1) * 0.5]]
  }
  const out = new Float64Array(v.length)
  for (let i = 0; i < NV; i++) {
    const p = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]
    for (let b = 0; b < B.length; b++) {
      const w = W[i * B.length + b]
      if (!w) continue
      const [m, o, n, k] = M[B[b]]
      let d = sub(p, o)
      if (/^(arm|fore|hip|knee)/.test(B[b])) {
        // растяжение вдоль кости: в осях самой кости
        const ax = unit(sub(B[b].startsWith('arm') ? J['elbow' + B[b][3]] : B[b].startsWith('fore') ? J['wrist' + B[b][4]] : B[b].startsWith('hip') ? J['knee' + B[b][3]] : J['ankle' + B[b][4]], o)), t = d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2]
        d = d.map((x, q) => (x - ax[q] * t) * k[0] + ax[q] * t * k[1])
      } else d = d.map((x, q) => x * k[q])
      const r = mul(m, d)
      for (let q = 0; q < 3; q++) out[i * 3 + q] += w * (n[q] + r[q])
    }
  }
  // расслабленная кисть: пальцы чуть согнуты к ладони
  for (const s of ['L', 'R']) {
    const q = s === 'L' ? 1 : -1, w0 = N['wrist' + s]
    for (let i = 0; i < NV; i++) if (finger[i] > 0 && Math.sign(v[i * 3]) === q) {
      const a = finger[i] * 0.2, o = [w0[0], w0[1] - 0.72, w0[2]], x = out[i * 3] - o[0], y = out[i * 3 + 1] - o[1]
      out[i * 3] = o[0] + x * Math.cos(a) + q * y * Math.sin(a); out[i * 3 + 1] = o[1] + y * Math.cos(a) - q * x * Math.sin(a)
    }
  }
  let floor = 1e9
  for (const f of base.groups.body) for (const [i] of f) floor = Math.min(floor, out[i * 3 + 1])
  const fix = (p) => [p[0] * 0.1, (p[1] - floor) * 0.1, p[2] * 0.1]
  for (let i = 0; i < NV; i++) { const p = fix([out[i * 3], out[i * 3 + 1], out[i * 3 + 2]]); out.set(p, i * 3) }
  const Jn = Object.fromEntries(Object.entries(N).map(([k, p]) => [k, fix(p).map((x) => +x.toFixed(4))]))
  Jn.head = fix(N.neck.map((x, i) => x + (J.head[i] - J.neck[i]) * head)).map((x) => +x.toFixed(4))
  return { v: out, J: Jn }
}

const FIG = {
  man: [{ sex: 'male', muscle: -0.25, ideal: 0.35 }], manStrong: [{ sex: 'male', muscle: 0.9, weight: 0.3, ideal: 0.5 }], manFat: [{ sex: 'male', muscle: -0.2, weight: 0.95 }], manThin: [{ sex: 'male', muscle: -0.6, weight: -0.7 }], manOld: [{ sex: 'male', age: 'old', muscle: -0.2 }],
  woman: [{ sex: 'female', ideal: 0.15 }], womanStrong: [{ sex: 'female', muscle: 0.6, weight: 0.2, ideal: 0.5 }], womanFat: [{ sex: 'female', muscle: -0.2, weight: 0.9 }], womanThin: [{ sex: 'female', muscle: -0.3, weight: -0.6, ideal: 0.4 }], womanOld: [{ sex: 'female', age: 'old' }],
  boy: [{ sex: 'male', age: 'child' }], girl: [{ sex: 'female', age: 'child' }],
  dwarf: [{ sex: 'male', muscle: 0.75, weight: 0.65, more: { 'forehead/forehead-nubian-incr': 0.35, 'nose/nose-volume-incr': 0.7, 'nose/nose-scale-horiz-incr': 0.6, 'chin/chin-width-incr': 0.6, 'cheek/*-cheek-bones-incr': 0.6, 'eyebrows/eyebrows-trans-down': 0.4 } }, { leg: 0.66, arm: 0.84, bulk: 1.18, head: 1.12, thick: 1.12 }],
  dwarfess: [{ sex: 'female', muscle: 0.3, weight: 0.55, more: { 'cheek/*-cheek-volume-incr': 0.5, 'nose/nose-volume-incr': 0.35 } }, { leg: 0.68, arm: 0.85, bulk: 1.12, head: 1.12, thick: 1.06 }],
  orc: [{ sex: 'male', muscle: 1, weight: 0.35, more: { 'chin/chin-prognathism-incr': 0.9, 'chin/chin-width-incr': 1, 'chin/chin-jaw-drop-incr': 0.5, 'forehead/forehead-nubian-incr': 0.8, 'forehead/forehead-trans-backward': 0.6, 'nose/nose-flaring-incr': 0.9, 'nose/nose-scale-vert-decr': 0.6, 'nose/nose-scale-horiz-incr': 0.9, 'nose/nose-point-up': 0.6, 'eyebrows/eyebrows-trans-down': 0.8, 'eyebrows/eyebrows-trans-forward': 0.7, 'mouth/mouth-scale-horiz-incr': 0.7, 'mouth/mouth-lowerlip-volume-incr': 0.6 } }, { arm: 1.06, bulk: 1.1, thick: 1.08 }],
  orcess: [{ sex: 'female', muscle: 0.8, weight: 0.2, more: { 'chin/chin-prognathism-incr': 0.6, 'chin/chin-width-incr': 0.5, 'nose/nose-flaring-incr': 0.6, 'nose/nose-scale-vert-decr': 0.4, 'forehead/forehead-nubian-incr': 0.4, 'mouth/mouth-lowerlip-volume-incr': 0.5 } }, { bulk: 1.04 }]
}
// черты лица: «имя: [сдвиги]»; доля −1…1 берёт вторую половину с обратным знаком
const FACE = {
  noseLong: ['nose/nose-scale-depth-incr', 'nose/nose-scale-depth-decr'], noseWide: ['nose/nose-scale-horiz-incr', 'nose/nose-scale-horiz-decr'], noseHump: ['nose/nose-hump-incr', 'nose/nose-hump-decr'], noseUp: ['nose/nose-point-up', 'nose/nose-point-down'], noseBig: ['nose/nose-volume-incr', 'nose/nose-volume-decr'],
  chinWide: ['chin/chin-width-incr', 'chin/chin-width-decr'], chinLong: ['chin/chin-height-incr', 'chin/chin-height-decr'], chinOut: ['chin/chin-prominent-incr', 'chin/chin-prominent-decr'], jaw: ['chin/chin-bones-incr', 'chin/chin-bones-decr'],
  cheekBones: ['cheek/*-cheek-bones-incr', 'cheek/*-cheek-bones-decr'], cheekFull: ['cheek/*-cheek-volume-incr', 'cheek/*-cheek-volume-decr'],
  brow: ['eyebrows/eyebrows-angle-up', 'eyebrows/eyebrows-angle-down'], browLow: ['eyebrows/eyebrows-trans-down', 'eyebrows/eyebrows-trans-up'], forehead: ['forehead/forehead-scale-vert-incr', 'forehead/forehead-scale-vert-decr'],
  eyeBig: ['eyes/*-eye-scale-incr', 'eyes/*-eye-scale-decr'], eyeWide: ['eyes/*-eye-trans-out', 'eyes/*-eye-trans-in'], eyeSlant: ['eyes/*-eye-corner2-up', 'eyes/*-eye-corner2-down'], eyeOpen: ['eyes/*-eye-height2-incr', 'eyes/*-eye-height2-decr'],
  lips: ['mouth/mouth-upperlip-volume-incr', 'mouth/mouth-upperlip-volume-decr'], lipLow: ['mouth/mouth-lowerlip-volume-incr', 'mouth/mouth-lowerlip-volume-decr'], mouthWide: ['mouth/mouth-scale-horiz-incr', 'mouth/mouth-scale-horiz-decr'], smile: ['mouth/mouth-angles-up', 'mouth/mouth-angles-down'],
  headRound: ['head/head-round', 'head/head-rectangular'], headFat: ['head/head-fat-incr', 'head/head-fat-decr'], headLong: ['head/head-scale-vert-incr', 'head/head-scale-vert-decr'],
  earPoint: ['ears/*-ear-shape-pointed', null], earTall: ['ears/*-ear-scale-vert-incr', null], earBig: ['ears/*-ear-scale-incr', 'ears/*-ear-scale-decr'], earBack: ['ears/*-ear-rot-backward', 'ears/*-ear-rot-forward'], earOut: ['ears/*-ear-wing-incr', 'ears/*-ear-wing-decr'], old: ['head/head-age-incr', 'head/head-age-decr']
}

// ---------- что надевается поверх: волосы, бороды, брови, ресницы, глаза ----------
const H = 'system/hair/', H1 = 'hair01/hair/', BR = 'beards/clothes/'
const PIECES = [
  // имя, файл, картинка, плитка атласа, уши под волосами
  ['short1', H + 'short01', 'short01_diffuse.png', 0, 0], ['short2', H + 'short02', 'short02_diffuse.png', 1, 0], ['short3', H + 'short03', 'short03_diffuse.png', 2, 0], ['short4', H + 'short04', 'short04_diffuse.png', 3, 0],
  ['messy', H1 + 'cortu_short_messy_hair', 'short_messy_diff.png', 4, 1], ['long', H + 'long01', 'long01_diffuse.png', 5, 1], ['braid', H + 'braid01', 'braid01_diffuse.png', 6, 0], ['tail', H + 'ponytail01', 'ponytail01_diffuse.png', 7, 0],
  ['bob', H + 'bob01', 'bob01_diffuse.png', 8, 1], ['bangs', H1 + 'cortu_straight_bangs', 'straight_bangs_diff.png', 9, 1], ['smooth', H1 + 'toigo_curled_under_bob', 'GingerHair.png', 10, 1],
  ['beard', BR + 'rehmanpolanski_beard_viking', 'BeardViking.png', 11, 0], ['moustache', BR + 'rehmanpolanski_moustache_viking', 'MoustacheViking.png', 12, 0],
  ['browA', 'system/eyebrows/eyebrow001', 'eyebrow001.png', 13, 0], ['browB', 'system/eyebrows/eyebrow009', 'eyebrow009.png', 14, 0], ['lashes', 'system/eyelashes/eyelashes01', 'eyelashes01.png', 15, 0]
]
const EYES = 'system/eyes/low-poly'
const mhclo = (dir) => {
  const file = fs.readdirSync(X + dir).find((f) => f.endsWith('.mhclo')), text = fs.readFileSync(X + dir + '/' + file, 'utf8')
  if (!/CC-?0/i.test(text)) throw new Error('не CC0: ' + dir)
  const scale = {}, bind = []
  let on = false, obj = ''
  for (const l of text.split('\n')) {
    const a = l.trim().split(/\s+/)
    if (/^[xyz]_scale$/.test(a[0])) scale[a[0][0]] = [+a[1], +a[2], +a[3]]
    else if (a[0] === 'obj_file') obj = a[1]
    else if (a[0] === 'verts') on = true
    else if (on && /^\d/.test(a[0])) bind.push(a.length >= 9 ? a.map(Number) : [+a[0], +a[0], +a[0], 1, 0, 0, 0, 0, 0])
    else if (/^(delete_verts|weights)/.test(a[0])) on = false
  }
  const mesh = readObj(X + dir + '/' + obj)
  return { scale, bind, mesh }
}

// ---------- сборка ----------
const used = new Set()
for (const g of ['body', 'helper-tights', 'helper-skirt']) for (const f of base.groups[g]) for (const [i] of f) used.add(i)
const wears = [...PIECES.map(([name, dir, tex, tile, cover]) => ({ name, dir, tex, tile, cover, ...mhclo(dir) })), { name: 'eyes', dir: EYES, tile: -1, ...mhclo(EYES) }]
for (const w of wears) { for (const b of w.bind) used.add(b[0]).add(b[1]).add(b[2]); for (const s of Object.values(w.scale)) used.add(s[0]).add(s[1]) }
const keep = [...used].sort((a, b) => a - b), re = new Map(keep.map((i, n) => [i, n])), K = keep.length
const chunks = [], meta = { verts: K, bones: B, figures: {}, face: {}, meshes: {}, joints: {} }
let at = 0
const put = (arr) => { while (at % 4) { chunks.push(Buffer.alloc(1)); at++ } const o = at, b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); chunks.push(b); at += b.length; return [o, arr.length] }
const Q = 12000 // шагов на метр
let man
for (const [name, [opt, shape]] of Object.entries(FIG)) {
  const s = settle(figure(opt), shape), a = new Int16Array(K * 3)
  if (name === 'man') man = s
  keep.forEach((i, n) => { for (let k = 0; k < 3; k++) a[n * 3 + k] = Math.round(s.v[i * 3 + k] * Q) })
  meta.figures[name] = put(a)
  meta.joints[name] = s.J
}
for (const [name, pair] of Object.entries(FACE)) {
  meta.face[name] = pair.map((t) => {
    if (!t) return null
    const d = new Map()
    for (const q of t.includes('*') ? [t.replace('*', 'l'), t.replace('*', 'r')] : [t]) for (const [i, x, y, z] of target(q)) if (re.has(i) && Math.hypot(x, y, z) > 0.002) { const p = d.get(re.get(i)) ?? [0, 0, 0]; d.set(re.get(i), [p[0] + x, p[1] + y, p[2] + z]) }
    const idx = new Uint16Array([...d.keys()]), val = new Int16Array(d.size * 3)
    let n = 0
    for (const p of d.values()) for (const x of p) val[n++] = Math.round(x * 0.1 * Q)
    return [put(idx), put(val)]
  })
}
// веса: четыре главные кости
const wi = new Uint8Array(K * 4), ww = new Uint8Array(K * 4), along = new Uint8Array(K), flag = new Uint8Array(K)
const seg = { armL: ['shoulderL', 'elbowL'], foreL: ['elbowL', 'wristL'], armR: ['shoulderR', 'elbowR'], foreR: ['elbowR', 'wristR'], hipL: ['hipL', 'kneeL'], kneeL: ['kneeL', 'ankleL'], hipR: ['hipR', 'kneeR'], kneeR: ['kneeR', 'ankleR'] }
const ear = new Set(['l', 'r'].flatMap((s) => target(`ears/${s}-ear-scale-incr`).filter(([, x, y, z]) => Math.hypot(x, y, z) > 0.02).map(([i]) => i)))
keep.forEach((i, n) => {
  const l = B.map((_, b) => [b, W[i * B.length + b]]).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((q, e) => q + e[1], 0) || 1
  let rest = 255
  l.forEach(([b, w], k) => { wi[n * 4 + k] = b; const x = k === 3 ? 0 : Math.round((w / s) * 255); ww[n * 4 + k] = Math.min(rest, x); rest -= ww[n * 4 + k] })
  ww[n * 4] += rest
  // где точка вдоль своей кости: 0…200 (рукав до локтя, подол, ворот)
  const bone = B[l[0][0]], p = [man.v[i * 3], man.v[i * 3 + 1], man.v[i * 3 + 2]]
  let t = 0
  if (seg[bone]) { const a = man.J[seg[bone][0]], b = man.J[seg[bone][1]], d = sub(b, a); t = sub(p, a).reduce((q, x, k) => q + x * d[k], 0) / (len(d) ** 2) } else if (bone === 'trunk') t = (p[1] - man.J.hipL[1]) / (man.J.neck[1] - man.J.hipL[1])
  along[n] = Math.max(0, Math.min(255, Math.round((t + 0.25) * 150)))
  flag[n] = ear.has(i) ? 1 : 0
})
Object.assign(meta, { wi: put(wi), ww: put(ww), along: put(along), flag: put(flag) })

/** Кусок сетки: точки рисования (точка основы + своя развёртка), два уровня подробности */
const piece = (faces, uv, pos, shares) => {
  const map = new Map(), src = [], tex = [], tri = []
  const id = ([v, t]) => { const k = v + ':' + t; if (!map.has(k)) { map.set(k, src.length); src.push(v); tex.push(uv[t * 2] ?? 0, uv[t * 2 + 1] ?? 0) } return map.get(k) }
  for (const f of faces) { const q = f.map(id); for (let k = 2; k < q.length; k++) tri.push(q[0], q[k - 1], q[k]) }
  const P = new Float32Array(src.flatMap((v) => [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]])), idx = new Uint32Array(tri)
  const lods = shares.map((s) => { const r = s >= 1 ? idx : MeshoptSimplifier.simplify(idx, P, 3, Math.floor((idx.length * s) / 3) * 3, 0.02, [])[0]; return put(new Uint16Array(r)) })
  return { src, tex: put(new Float32Array(tex)), lods, tris: lods.map((l) => l[1] / 3) }
}
for (const [name, g, s] of [['body', 'body', [0.62, 0.2]], ['tights', 'helper-tights', [1, 0.5]], ['skirt', 'helper-skirt', [1, 0.5]]]) {
  const p = piece(base.groups[g], base.uv, man.v, s)
  meta.meshes[name] = { ...p, src: put(new Uint16Array(p.src.map((i) => re.get(i)))) }
}
const vec = (a, b, k) => Math.abs(man.v[a * 3 + k] - man.v[b * 3 + k])
for (const w of wears) {
  const n = w.bind.length, idx = new Uint16Array(n * 3), wt = new Float32Array(n * 3), off = new Float32Array(n * 3), pos = new Float64Array(n * 3)
  const den = ['x', 'y', 'z'].map((k) => w.scale[k][2] * 0.1)
  w.bind.forEach((b, i) => { for (let k = 0; k < 3; k++) { idx[i * 3 + k] = re.get(b[k]); wt[i * 3 + k] = b[3 + k]; off[i * 3 + k] = (b[6 + k] / den[k]) * 0.1
    pos[i * 3 + k] = b[3] * man.v[b[0] * 3 + k] + b[4] * man.v[b[1] * 3 + k] + b[5] * man.v[b[2] * 3 + k] + b[6 + k] * 0.1 * (vec(w.scale['xyz'[k]][0], w.scale['xyz'[k]][1], k) / den[k]) } })
  if (n !== w.mesh.v.length / 3) throw new Error(w.name + ': привязок ' + n + ', точек ' + w.mesh.v.length / 3)
  const total = Object.values(w.mesh.groups).flat(), tris = total.reduce((s, f) => s + f.length - 2, 0)
  const p = piece(total, w.mesh.uv, pos, w.name === 'eyes' ? [1, 1] : [Math.min(1, 5200 / tris), Math.min(1, 1500 / tris)])
  meta.meshes[w.name] = { ...p, src: put(new Uint16Array(p.src)), tile: w.tile, cover: w.cover, bind: put(idx), wt: put(wt), off: put(off), span: ['x', 'y', 'z'].map((k) => [re.get(w.scale[k][0]), re.get(w.scale[k][1])]) }
}
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(OUT + 'folk.bin', Buffer.concat(chunks))
fs.writeFileSync(OUT + 'folk.json', JSON.stringify({ q: Q, ...meta }))

// ---------- краски ----------
// кожа: отношение к среднему тону, поэтому любой народ красится своим цветом, а губы, румянец и морщины остаются
const S = 1024, skins = ['young_caucasian_male', 'young_caucasian_female', 'old_caucasian_male', 'old_caucasian_female'], sheet = []
for (let k = 0; k < 4; k++) {
  const dir = X + 'system/skins/' + skins[k], png = fs.readdirSync(dir).find((f) => /diffuse.*\.png$|\.png$/.test(f))
  const { data } = await sharp(path.join(dir, png)).removeAlpha().resize(S, S).raw().toBuffer({ resolveWithObject: true })
  const avg = [0, 0, 0]
  let n = 0
  for (let i = 0; i < data.length; i += 3) { const x = ((i / 3) % S) / S, y = Math.floor(i / 3 / S) / S; if (x < 0.8 || x > 0.93 || y < 0.4 || y > 0.58) continue; avg[0] += data[i]; avg[1] += data[i + 1]; avg[2] += data[i + 2]; n++ }
  const o = Buffer.alloc(data.length)
  for (let i = 0; i < data.length; i++) o[i] = Math.max(0, Math.min(255, (data[i] / (avg[i % 3] / n)) * 170))
  sheet.push({ input: await sharp(o, { raw: { width: S, height: S, channels: 3 } }).png().toBuffer(), left: (k % 2) * S, top: (k >> 1) * S })
}
await sharp({ create: { width: S * 2, height: S * 2, channels: 3, background: '#aaaaaa' } }).composite(sheet).webp({ quality: 86 }).toFile(OUT + 'skin.webp')
// волосы: серый рисунок прядей, цвет даёт сам житель; в прозрачных местах тот же тон, чтобы не было светлой каймы
const T = 512, hair = []
for (const w of wears) {
  if (w.tile < 0) continue
  const { data } = await sharp(X + w.dir + '/' + w.tex).ensureAlpha().resize(T, T).raw().toBuffer({ resolveWithObject: true })
  let sum = 0, n = 0
  const lum = (i) => 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) { sum += lum(i); n++ }
  const mid = sum / Math.max(1, n)
  // широкие блики, нарисованные прямо на картинке, снимаем: блестеть волосы должны от настоящего света
  const flat = await sharp(Buffer.from(Array.from({ length: T * T }, (_, i) => (data[i * 4 + 3] > 60 ? lum(i * 4) : mid))), { raw: { width: T, height: T, channels: 1 } }).blur(16).extractChannel(0).raw().toBuffer()
  const o = Buffer.alloc(data.length)
  for (let i = 0; i < data.length; i += 4) { const a = data[i + 3], v = a > 20 ? Math.max(25, Math.min(255, 128 + (lum(i) - flat[i / 4] * 0.85 - mid * 0.15) * (w.name.startsWith('brow') || w.name === 'lashes' ? 0.3 : Math.min(3, 70 / Math.max(12, mid * 0.45))))) : 110; o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = a }
  hair.push({ input: await sharp(o, { raw: { width: T, height: T, channels: 4 } }).png().toBuffer(), left: (w.tile % 4) * T, top: (w.tile >> 2) * T })
}
await sharp({ create: { width: T * 4, height: T * 4, channels: 4, background: { r: 110, g: 110, b: 110, alpha: 0 } } }).composite(hair).webp({ quality: 88, alphaQuality: 92 }).toFile(OUT + 'hair.webp')
await sharp(await Promise.all(['blue_eye', 'brown_eye', 'green_eye', 'grey_eye'].map(async (n, k) => ({ input: await sharp(X + `system/eyes/materials/${n}.png`).removeAlpha().resize(256, 256).png().toBuffer(), left: k * 256, top: 0 }))).then((c) => sharp({ create: { width: 1024, height: 256, channels: 3, background: '#fff' } }).composite(c).png().toBuffer())).webp({ quality: 88 }).toFile(OUT + 'eyes.webp')
for (const f of fs.readdirSync(OUT)) console.log(f, Math.round(fs.statSync(OUT + f).size / 1024) + ' КБ')
console.log('точек основы', K, Object.entries(meta.meshes).map(([n, m]) => `${n} ${m.tris.join('/')}`).join(', '))
console.log(JSON.stringify(meta.joints.man), JSON.stringify(meta.joints.dwarf))

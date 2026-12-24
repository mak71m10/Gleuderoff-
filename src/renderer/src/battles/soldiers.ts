import * as T from 'three'
import type { Look } from '../city3d/wardrobe'
import { folkTailor, loadFolk, wearFolk, freeFolk, type Folk } from '../city3d/folk'
import { FOLK_BONES, type FolkShape } from '../city3d/folkShape'

/**
 * Войско из тех же людей, что ходят по городам. Каждый боец шьётся один раз, его движения заранее записаны
 * в маленькую картинку, и видеокарта ставит сотни таких бойцов одной командой, каждого в своей позе.
 */
export const CLIPS = { stand: 32, walk: 32, run: 24, fight: 40, guard: 32, back: 26, front: 26, cheer: 24, aim: 40, ride: 16, climb: 24, cower: 24, crowd: 32 } as const
export type Clip = keyof typeof CLIPS
const START = {} as Record<Clip, number>
let ROWS = 0
for (const c in CLIPS) { START[c as Clip] = ROWS; ROWS += CLIPS[c as Clip] }
/** Путь за полный цикл шага и бега, метры */
export const GAIT = { walk: 1.5, run: 2.7 }
const NB = FOLK_BONES.length + 2, WEAPON = NB - 2, SHIELD = NB - 1

export type Arm = 'spear' | 'sword' | 'axe' | 'pole' | 'gun' | 'bow' | 'tool' | 'none'
export interface Kind { look: Look; arm: Arm; shield: string; color: string; trim: string }

// ---------- движения ----------
const mixIn = (a: number, b: number, t: number): number => a + (b - a) * Math.max(0, Math.min(1, t))
const ease = (t: number): number => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u) }
/** Поза в кадре; возвращает поворот всего тела (для падения) и положение оружия и щита */
function pose(f: Folk, clip: Clip, u: number, arm: Arm): { tip: number; sink: number; push: number; weapon: number; roll: number; shield: number } {
  const { bones: b, J } = f, W = u * Math.PI * 2, thigh = J.hipL[1] - J.kneeL[1], shin = J.kneeL[1] - J.ankleL[1], leg = thigh + shin
  const R = (x: number, z = 0, e = 0, y = 0): void => { b.armR.rotation.set(x, y, -z); b.foreR.rotation.set(e, 0, 0) }
  const L = (x: number, z = 0, e = 0, y = 0): void => { b.armL.rotation.set(x, y, z); b.foreL.rotation.set(e, 0, 0) }
  const foot = (S: 'L' | 'R', fwd: number, lift: number, low: number, toe = 0): void => {
    const drop = leg - low - lift, d = Math.min(leg * 0.9995, Math.hypot(drop, fwd))
    const hip = -Math.atan2(fwd, drop) - Math.acos(Math.min(1, (thigh * thigh + d * d - shin * shin) / (2 * thigh * d))), knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, (thigh * thigh + shin * shin - d * d) / (2 * thigh * shin))))
    b['hip' + S].position.y = J.hipL[1] - low
    b['hip' + S].rotation.set(hip, 0, 0); b['knee' + S].rotation.x = knee; b['foot' + S].rotation.x = -hip - knee + toe
  }
  const body = (low: number, lean: number, twist = 0, side = 0): void => { b.trunk.position.set(0, f.hipY - low, 0); b.trunk.rotation.set(lean, twist, side) }
  const head = (x: number, y = 0, z = 0): void => { b.neck.rotation.set(x, y, z) }
  const breath = Math.sin(W)
  const long = arm === 'spear' || arm === 'pole', two = arm === 'pole' || arm === 'gun' || arm === 'axe'
  // оружие: 0 торчит вверх, π/2 смотрит вперёд
  let weapon = long || arm === 'gun' ? 0.05 : 0.75, tip = 0, sink = 0, push = 0, roll = 0, shield = 0
  const gait = (stride: number, lift: number, low: number, lean: number, swing: number, share: number): number => {
    for (const S of ['L', 'R'] as const) {
      const p = (((u + (S === 'L' ? 0 : 0.5)) % 1) + 1) % 1, st = stride * 0.5
      if (p < share) foot(S, st - (p / share) * st * 2, 0, low)
      else { const q = (p - share) / (1 - share); foot(S, -st + (1 - Math.cos(q * Math.PI)) * st, lift * Math.sin(q * Math.PI), low, 0.5 * Math.sin(q * Math.PI) * (1 - q)) }
    }
    const s = Math.cos(W)
    body(low, lean, s * 0.09, Math.sin(W) * 0.02)
    head(-lean * 0.6)
    L(0.06 - s * swing, 0.05, -0.35 - swing * 0.5 - s * swing * 0.3)
    R(0.06 + s * swing, 0.05, -0.35 - swing * 0.5 + s * swing * 0.3)
    return s
  }
  const load = (): void => {
    // что в руках, то и держит руку
    if (arm === 'none' || arm === 'tool') return
    if (two) { R(-0.35, 0.05, -1.25, 0.25); L(-0.55, 0.0, -1.25, -0.45) } else R(-0.05, 0.08, long ? -1.3 : -0.9)
    if (!two) L(-0.35, 0.12, -1.25)
  }
  switch (clip) {
    case 'stand': foot('L', 0.04, 0, 0.012); foot('R', -0.05, 0, 0.012); body(0.012, 0.01 * breath, 0.04 * breath); head(0.02 * breath, 0.22 * Math.sin(W)); R(0.05, 0.05, -0.2); L(0.05, 0.05, -0.2); load(); break
    case 'crowd': foot('L', 0.03, 0, 0.012); foot('R', -0.05, 0, 0.012); body(0.012, 0.03 + 0.02 * breath, 0.12 * breath); head(-0.06 + 0.04 * breath, 0.4 * Math.sin(W)); R(-0.3 - 0.9 * Math.max(0, breath), 0.15, -1.2); L(0.0, 0.08, -0.5); break
    case 'walk': gait(0.72, 0.09, 0.03, 0.05, 0.32, 0.56); load(); weapon += 0.03 * Math.sin(W * 2); break
    case 'run': { gait(0.98, 0.26, 0.07, 0.3, 0.62, 0.42); push = 0; sink = -0.05 * Math.abs(Math.sin(W)); if (arm !== 'none' && arm !== 'tool') { load(); weapon = long ? 1.25 : 0.5 } break }
    case 'guard': foot('L', 0.24, 0, 0.09); foot('R', -0.26, 0, 0.09); body(0.09, 0.14 + 0.015 * breath, -0.25); head(-0.08, 0.2); if (two) { R(-0.45, 0.1, -1.1, 0.3); L(-0.9, 0, -0.7, -0.35); weapon = 1.0 } else { R(-0.25, 0.25, -1.45); L(-0.95 + 0.03 * breath, 0.05, -1.0); weapon = long ? 1.3 : 0.35 } break
    case 'fight': {
      // замах, удар, возврат
      const back = ease(u / 0.38), hit = ease((u - 0.38) / 0.14), rest = ease((u - 0.6) / 0.4), g = back - hit, k = hit * (1 - rest)
      foot('L', 0.24 + 0.16 * k, 0, 0.09 + 0.03 * k); foot('R', -0.26, 0, 0.09 + 0.03 * k)
      body(0.09 + 0.03 * k, 0.1 + 0.26 * k - 0.05 * g, -0.3 + 0.75 * k - 0.35 * g); head(-0.06 - 0.1 * k, 0.2 - 0.4 * k)
      if (long || arm === 'gun') { R(-0.35 + 0.75 * g - 1.0 * k, 0.12, -1.35 + 1.05 * k); if (two) L(-0.8 - 0.55 * k + 0.3 * g, 0, -0.8 + 0.55 * k, -0.35); else L(-0.95, 0.05, -1.0); weapon = 1.5 } else { R(-0.5 - 2.0 * g - 0.55 * k, 0.12, -1.0 - 0.8 * g + 0.75 * k); if (two) L(-0.6 - 1.9 * g - 0.55 * k, -0.1, -0.9 - 0.7 * g + 0.6 * k, -0.35); else L(-1.0 + 0.2 * k, 0.1, -1.0); weapon = 0.3 - 1.1 * g + 1.75 * k }
      break
    }
    case 'aim': {
      // поднял, прицелился, выстрелил, опустил
      const up = ease(u / 0.25) * (1 - ease((u - 0.82) / 0.18)), kick = Math.max(0, 1 - Math.abs(u - 0.6) * 18)
      foot('L', 0.2, 0, 0.05); foot('R', -0.2, 0, 0.05); body(0.05, 0.05 - 0.08 * kick, -0.55 * up)
      head(0.05, 0.5 * up)
      if (arm === 'bow') { const pull = ease((u - 0.25) / 0.3) * (u < 0.6 ? 1 : 0); L(-1.5 * up, 0.35 * up, -0.05); R(-1.45 * up, 0.1, -0.7 - 1.2 * pull * up, 0.55 * up) } else { R(-0.35 - 0.8 * up, 0.25 * up, -1.25 - 0.45 * up, 0.35); L(-0.55 - 0.85 * up, 0, -1.25 + 0.85 * up, -0.4) }
      weapon = mixIn(0.15, 1.55 - 0.12 * kick, up)
      break
    }
    case 'cheer': { const g = Math.abs(Math.sin(W)); foot('L', 0.05, 0, 0.02 + 0.03 * g); foot('R', -0.06, 0, 0.02 + 0.03 * g); body(0.02 + 0.03 * g, -0.06); head(-0.2); R(-2.55 - 0.25 * g, 0.2, -0.45 + 0.25 * g); L(0, 0.1, -0.5); weapon = 0.1; break }
    case 'ride': { b.hipL.position.y = b.hipR.position.y = J.hipL[1]; for (const [S, s] of [['L', 1], ['R', -1]] as ['L' | 'R', number][]) { b['hip' + S].rotation.set(-1.05, 0, s * 0.62); b['knee' + S].rotation.x = 1.2; b['foot' + S].rotation.x = -0.15 } body(0, 0.16 + 0.05 * breath); head(-0.1); L(-0.6, 0.05, -0.9); R(-0.45, 0.15, -1.1); weapon = 1.45; break }
    case 'climb': { for (const [S, p] of [['L', 0], ['R', Math.PI]] as ['L' | 'R', number][]) foot(S, 0.2, 0.17 + 0.17 * Math.sin(W + p), 0.05); body(0.05, 0.2); head(-0.45); R(-2.1 - 0.4 * Math.sin(W), 0.05, -0.75); L(-2.1 + 0.4 * Math.sin(W), 0.05, -0.75); weapon = 2.6; break }
    case 'cower': { const low = thigh * 0.95; for (const S of ['L', 'R']) { b['hip' + S].position.y = J.hipL[1] - low; b['hip' + S].rotation.set(-0.3, 0, 0); b['knee' + S].rotation.x = 1.85; b['foot' + S].rotation.x = 0.4 } body(low, 0.75 + 0.03 * breath); head(0.5); R(-2.0, 0.3, -1.9, 0.3); L(-2.0, 0.3, -1.9, -0.3); break }
    case 'back': case 'front': {
      // подгибаются колени, тело валится и остаётся лежать
      const fwd = clip === 'front', k = ease(u / 0.45), down = ease((u - 0.22) / 0.55), flat = ease((u - 0.55) / 0.35)
      const low = leg * 0.34 * k * (1 - flat)
      foot('L', (fwd ? -0.05 : 0.2) * k, 0, 0.02 + low); foot('R', -0.18 * k * (1 - flat * 0.6), 0, 0.02 + low)
      body(0.02 + low, (fwd ? 0.5 : -0.25) * k * (1 - flat), 0.3 * k * (1 - flat * 0.5)); head((fwd ? 0.3 : -0.35) * k * (1 - flat * 0.4), 0.7 * flat)
      R(-1.3 * k + (fwd ? -1.2 : 1.15) * flat, 0.5 * k + 0.5 * flat, -0.8 * k * (1 - flat * 0.6)); L(-0.9 * k + (fwd ? -0.4 : 0.8) * flat, 0.4 * k + 0.7 * flat, -0.9 * k * (1 - flat * 0.5))
      tip = (fwd ? 1.47 : -1.5) * down
      sink = 0.13 * down
      push = 0
      weapon = mixIn(long ? 0.3 : 0.8, 1.5, k); roll = 1.2 * down
      break
    }
  }
  return { tip, sink, push, weapon, roll, shield }
}

// ---------- запись движений ----------
/** Кости всех кадров в одной картинке: строка это кадр, по три точки на кость */
function film(f: Folk, arm: Arm): T.DataTexture {
  const data = new Float32Array(NB * 3 * ROWS * 4), M = new T.Matrix4(), G = new T.Matrix4(), hand = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), one = new T.Vector3(1, 1, 1)
  const inv = f.mesh.skeleton.boneInverses, bones = FOLK_BONES.map((n) => f.bones[n]), { J } = f
  f.mesh.position.set(0, 0, 0); f.mesh.rotation.set(0, 0, 0); f.mesh.scale.setScalar(1)
  for (const clip in CLIPS) for (let i = 0; i < CLIPS[clip as Clip]; i++) {
    const n = CLIPS[clip as Clip], once = clip === 'back' || clip === 'front', p = pose(f, clip as Clip, once ? i / (n - 1) : i / n, arm)
    f.mesh.updateMatrixWorld(true)
    // падает вокруг стоп и ложится на землю
    G.makeRotationX(p.tip).setPosition(0, p.sink, 0)
    const put = (b: number, m: T.Matrix4): void => { const e = m.elements, o = ((START[clip as Clip] + i) * NB + b) * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = e[c * 4 + r] }
    bones.forEach((b, q) => put(q, M.copy(G).multiply(b.matrixWorld).multiply(inv[q])))
    const grip = (S: 'L' | 'R', out: number): T.Vector3 => f.bones['fore' + S].localToWorld(hand.set(J['wrist' + S][0] - J['elbow' + S][0], J['wrist' + S][1] - J['elbow' + S][1] - 0.07, J['wrist' + S][2] - J['elbow' + S][2] + out))
    put(WEAPON, M.compose(grip(arm === 'bow' ? 'L' : 'R', 0.02), Q.setFromEuler(E.set(p.weapon, 0, p.roll)), one).premultiply(G))
    put(SHIELD, M.compose(grip('L', 0.05), Q.setFromEuler(E.set(p.shield, 0.12, p.roll * 0.4)), one).premultiply(G))
  }
  const t = new T.DataTexture(data, NB * 3, ROWS, T.RGBAFormat, T.FloatType)
  t.needsUpdate = true
  return t
}

// ---------- оружие ----------
interface Solid { pos: number[]; nor: number[]; col: number[]; idx: number[]; bone: number[] }
function add(to: Solid, g: T.BufferGeometry, hex: string, bone: number): void {
  const c = new T.Color(hex), p = g.attributes.position, n = g.attributes.normal, v0 = to.pos.length / 3
  for (let i = 0; i < p.count; i++) { to.pos.push(p.getX(i), p.getY(i), p.getZ(i)); to.nor.push(n.getX(i), n.getY(i), n.getZ(i)); to.col.push(c.r, c.g, c.b); to.bone.push(bone) }
  if (g.index) for (let i = 0; i < g.index.count; i++) to.idx.push(v0 + g.index.getX(i)); else for (let i = 0; i < p.count; i++) to.idx.push(v0 + i)
  g.dispose()
}
const rod = (r: number, r2: number, h: number, y: number, n = 7): T.BufferGeometry => new T.CylinderGeometry(r2, r, h, n).translate(0, y + h / 2, 0)
const slab = (w: number, h: number, d: number, x = 0, y = 0, z = 0): T.BufferGeometry => new T.BoxGeometry(w, h, d).translate(x, y, z)
function arms(k: Kind): Solid {
  const s: Solid = { pos: [], nor: [], col: [], idx: [], bone: [] }, wood = '#6b4a2e', dark = '#3b2a1e', steel = '#c3ccd2', W = WEAPON
  if (k.arm === 'spear') { add(s, rod(0.017, 0.014, 2.3, -0.85), wood, W); add(s, rod(0.032, 0.001, 0.26, 1.45, 4).scale(1, 1, 0.4), steel, W); add(s, rod(0.02, 0.022, 0.09, 1.38), '#8d7a4a', W) }
  if (k.arm === 'pole') { add(s, rod(0.02, 0.017, 2.3, -0.8), wood, W); add(s, slab(0.012, 0.3, 0.17, 0, 1.33, 0.09), steel, W); add(s, rod(0.024, 0.001, 0.34, 1.48, 4).scale(1, 1, 0.4), steel, W); add(s, slab(0.014, 0.07, 0.14, 0, 1.36, -0.08), steel, W) }
  if (k.arm === 'sword') { add(s, rod(0.016, 0.016, 0.17, -0.08), dark, W); add(s, slab(0.03, 0.025, 0.2, 0, 0.1, 0), '#a8863c', W); add(s, rod(0.032, 0.02, 0.66, 0.11, 4).scale(0.35, 1, 1), steel, W); add(s, rod(0.02, 0.001, 0.12, 0.77, 4).scale(0.35, 1, 1), steel, W); add(s, new T.SphereGeometry(0.024, 7, 5).translate(0, -0.1, 0), '#a8863c', W) }
  if (k.arm === 'axe') { add(s, rod(0.018, 0.016, 1.0, -0.25), wood, W); add(s, slab(0.016, 0.24, 0.17, 0, 0.62, 0.1), steel, W); add(s, slab(0.026, 0.1, 0.09, 0, 0.64, -0.03), '#8a9298', W) }
  if (k.arm === 'gun') { add(s, slab(0.045, 0.62, 0.055, 0, 0.1, 0), wood, W); add(s, slab(0.045, 0.3, 0.11, 0, -0.28, -0.03), wood, W); add(s, rod(0.016, 0.014, 0.95, 0.15), '#4a5056', W); add(s, slab(0.03, 0.05, 0.05, 0.03, 0.02, 0.03), '#a8863c', W) }
  if (k.arm === 'bow') { const c = new T.QuadraticBezierCurve3(new T.Vector3(0, -0.72, -0.2), new T.Vector3(0, 0, 0.24), new T.Vector3(0, 0.72, -0.2)); add(s, new T.TubeGeometry(c, 14, 0.014, 5).rotateX(-Math.PI / 2).rotateX(Math.PI / 2), wood, W); add(s, slab(0.004, 1.42, 0.004, 0, 0, -0.2), '#e8dfc8', W) }
  if (k.arm === 'tool') { add(s, rod(0.017, 0.015, 1.5, -0.55), wood, W); for (const x of [-0.07, 0, 0.07]) add(s, rod(0.008, 0.003, 0.3, 0.98, 5).translate(x, 0, 0), '#7c8388', W); add(s, slab(0.17, 0.02, 0.02, 0, 0.98, 0), '#7c8388', W) }
  if (k.shield && !['bow', 'gun', 'pole', 'axe', 'tool', 'none'].includes(k.arm)) {
    const S = SHIELD, big = /scutum|tower|pavise/.test(k.shield), kite = k.shield === 'kite'
    if (big || kite) {
      // выгнутый щит: лист с кривизной и ободом
      const g = new T.PlaneGeometry(0.66, big ? 1.05 : 1.0, 10, 8), p = g.attributes.position
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), t = kite ? Math.min(1, 1.15 * Math.sqrt(Math.max(0, (y + 0.52) / 0.8))) : 1; p.setXYZ(i, x * t, y - 0.12, -x * x * t * t * 1.5) }
      g.computeVertexNormals()
      const rim = g.clone().scale(1.07, 1.05, 1).translate(0, 0.006, -0.012)
      const back = g.clone(); { const q = back.index!; for (let i = 0; i < q.count; i += 3) { const a = q.getX(i); q.setX(i, q.getX(i + 1)); q.setX(i + 1, a) } back.translate(0, 0, -0.016); back.computeVertexNormals() }
      add(s, g, k.color, S); add(s, rim, k.trim, S); add(s, back, wood, S)
      add(s, slab(0.05, big ? 0.9 : 0.75, 0.012, 0, big ? -0.12 : -0.02, 0.004), k.trim, S)
    } else {
      const disc = (r: number, d: number, z: number): T.BufferGeometry => new T.SphereGeometry(r, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, d / r).translate(0, 0, z), r = k.shield === 'buckler' ? 0.19 : 0.39
      add(s, disc(r, 0.07, 0), k.shield === 'wicker' ? '#b0905a' : k.color, S); add(s, new T.TorusGeometry(r, 0.018, 6, 22), k.trim, S); add(s, new T.CircleGeometry(r, 18).rotateY(Math.PI), wood, S)
    }
    add(s, new T.SphereGeometry(0.075, 10, 6).scale(1, 1, 0.6).translate(0, big || kite ? -0.1 : 0, big || kite ? 0.01 : 0.06), steel, S)
  }
  return s
}

// ---------- лёгкая фигура ----------
/** Вдали человек собран из в пять раз меньшего числа граней: близкие точки одной ткани сливаются в одну */
function coarse(f: FolkShape): FolkShape {
  const map = new Int32Array(f.pos.length / 3).fill(-1), rows: number[][] = [], keys = new Map<string, number>(), first: number[] = []
  const idx: number[] = [], groups: FolkShape['groups'] = [], neck = FOLK_BONES.indexOf('neck'), hands = [FOLK_BONES.indexOf('foreL'), FOLK_BONES.indexOf('foreR')]
  for (const [a, c, m] of f.groups) {
    const g0 = idx.length
    for (let i = a; i < a + c; i += 3) {
      const t = [0, 1, 2].map((e) => {
        const v = f.idx[i + e]
        if (map[v] >= 0) return map[v]
        const b = f.si[v * 4], s = m === 0 ? (b === neck ? 0.02 : hands.includes(b) ? 0.026 : 0.045) : m === 1 ? 0.0001 : b === neck ? 0.028 : 0.05
        const q = m === 1 ? 'h' + v : `${m}:${Math.round(f.pos[v * 3] / s)}:${Math.round(f.pos[v * 3 + 1] / s)}:${Math.round(f.pos[v * 3 + 2] / s)}:${f.nor[v * 3] > 0.35 ? 1 : f.nor[v * 3] < -0.35 ? -1 : 0}${f.nor[v * 3 + 2] > 0 ? 1 : 0}${m ? '' : ':' + Math.floor(f.uv[v * 2] * 8) + Math.floor(f.uv[v * 2 + 1] * 8)}`
        let id = keys.get(q)
        if (id === undefined) { keys.set(q, (id = rows.length)); rows.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); first.push(v) }
        const r = rows[id]
        for (let x = 0; x < 3; x++) { r[x] += f.pos[v * 3 + x]; r[3 + x] += f.nor[v * 3 + x]; r[6 + x] += f.col[v * 3 + x] }
        r[9] += f.uv[v * 2]; r[10] += f.uv[v * 2 + 1]; r[11]++
        return (map[v] = id)
      })
      if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) idx.push(...t)
    }
    groups.push([g0, idx.length - g0, m])
  }
  const n = rows.length, o = { ...f, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), col: new Float32Array(n * 3), si: new Uint8Array(n * 4), sw: new Uint8Array(n * 4), idx: new Uint32Array(idx), groups }
  rows.forEach((r, i) => {
    const k = r[11], l = Math.hypot(r[3], r[4], r[5]) || 1
    for (let x = 0; x < 3; x++) { o.pos[i * 3 + x] = r[x] / k; o.nor[i * 3 + x] = r[3 + x] / l; o.col[i * 3 + x] = r[6 + x] / k }
    o.uv[i * 2] = r[9] / k; o.uv[i * 2 + 1] = r[10] / k
    for (let x = 0; x < 4; x++) { o.si[i * 4 + x] = f.si[first[i] * 4 + x]; o.sw[i * 4 + x] = f.sw[first[i] * 4 + x] }
  })
  return o
}

function geometry(f: FolkShape, s: Solid): T.BufferGeometry {
  const n = f.pos.length / 3, m = s.pos.length / 3, g = new T.BufferGeometry()
  const join = (a: ArrayLike<number>, b: ArrayLike<number>, size: number): T.BufferAttribute => { const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return new T.BufferAttribute(o, size) }
  g.setAttribute('position', join(f.pos, s.pos, 3)); g.setAttribute('normal', join(f.nor, s.nor, 3)); g.setAttribute('color', join(f.col, s.col, 3)); g.setAttribute('uv', join(f.uv, new Float32Array(m * 2), 2))
  const si = new Uint8Array((n + m) * 4), sw = new Uint8Array((n + m) * 4)
  si.set(f.si); sw.set(f.sw)
  for (let i = 0; i < m; i++) { si[(n + i) * 4] = s.bone[i]; sw[(n + i) * 4] = 255 }
  g.setAttribute('aBone', new T.BufferAttribute(si, 4)); g.setAttribute('aPull', new T.BufferAttribute(sw, 4, true))
  const idx = new Uint32Array(f.idx.length + s.idx.length)
  idx.set(f.idx); s.idx.forEach((v, i) => { idx[f.idx.length + i] = v + n })
  g.setIndex(new T.BufferAttribute(idx, 1))
  // ткань последняя, оружие продолжает её
  f.groups.forEach(([a, c, q]) => g.addGroup(a, q === 2 ? c + s.idx.length : c, q))
  return g
}

const HEAD = `
attribute vec4 aBone; attribute vec4 aPull; attribute vec3 aFrame;
uniform highp sampler2D uFilm;
mat4 boneAt(float b, float row) {
  int x = int(b + .5) * 3, y = int(row + .5);
  vec4 r0 = texelFetch(uFilm, ivec2(x, y), 0), r1 = texelFetch(uFilm, ivec2(x + 1, y), 0), r2 = texelFetch(uFilm, ivec2(x + 2, y), 0);
  return mat4(r0.x, r1.x, r2.x, 0., r0.y, r1.y, r2.y, 0., r0.z, r1.z, r2.z, 0., r0.w, r1.w, r2.w, 1.);
}
// z: сколько ещё осталось от прошлого движения
mat4 boneOf(float b) { mat4 now = boneAt(b, aFrame.x); return aFrame.z > .004 ? now * (1. - aFrame.z) + boneAt(b, aFrame.y) * aFrame.z : now; }
mat4 poseNow() { return boneOf(aBone.x) * aPull.x + boneOf(aBone.y) * aPull.y + boneOf(aBone.z) * aPull.z + boneOf(aBone.w) * aPull.w; }
`
function animated<M extends T.Material>(m: M, film: { value: T.Texture }): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uFilm = film
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <beginnormal_vertex>', 'mat4 poseM = poseNow();\nvec3 objectNormal = mat3(poseM) * normal;')
      .replace('#include <begin_vertex>', s.vertexShader.includes('#include <beginnormal_vertex>') && !s.vertexShader.includes('#ifdef USE_DISPLACEMENTMAP') ? 'vec3 transformed = (poseM * vec4(position, 1.)).xyz;' : 'vec3 transformed = (poseNow() * vec4(position, 1.)).xyz;')
  }
  m.customProgramCacheKey = () => 'войско'
  return m
}

export interface Fighter { variant: number; x: number; y: number; z: number; a: number; tilt?: number; scale: number; clip: Clip; at: number; was?: Clip; wasAt?: number; blend?: number; near: boolean; tone: number; hue?: number }
interface Suit { far: T.InstancedMesh; near: T.InstancedMesh; frameFar: T.InstancedBufferAttribute; frameNear: T.InstancedBufferAttribute; height: number; film: T.DataTexture; mats: T.Material[]; loose: { dispose(): void }[] }

/** Собирает все костюмы боя; пока портной работает, сцена уже видна */
export async function createSoldiers(scene: T.Scene, kinds: Kind[], capacity: number, mobile: boolean, alive: () => boolean) {
  const [sew, kit] = await Promise.all([folkTailor(), loadFolk()]), close = mobile ? 10 : 26
  const suits = await Promise.all(kinds.map((k) => new Promise<Suit | null>((ok) => sew({ ...k.look }, false, (shape) => {
    if (!shape || !alive()) return ok(null)
    const doll = wearFolk({ ...shape, spear: false }, kit), reel = film(doll, k.arm), solid = arms(k), map = { value: reel as T.Texture }
    freeFolk(doll)
    const mats = [kit.skin, kit.hair, kit.cloth].map((m) => animated(m.clone(), map)), dark = animated(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), map)
    const make = (g: T.BufferGeometry, n: number, name: string): [T.InstancedMesh, T.InstancedBufferAttribute] => {
      const m = new T.InstancedMesh(g, mats, n), a = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)
      a.setUsage(T.DynamicDrawUsage); m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      g.setAttribute('aFrame', a)
      m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3)
      m.customDepthMaterial = dark; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.name = name
      scene.add(m)
      return [m, a]
    }
    const [far, frameFar] = make(geometry(coarse(shape), solid), capacity, 'Войско вдали'), [near, frameNear] = make(geometry(shape, solid), close, 'Войско вблизи')
    ok({ far, near, frameFar, frameNear, height: shape.height, film: reel, mats: [...mats, dark], loose: [far.geometry, near.geometry] })
  }))))
  const o = new T.Object3D(), tone = new T.Color()
  const rowOf = (clip: Clip, at: number): number => { const n = CLIPS[clip]; return START[clip] + (clip === 'back' || clip === 'front' ? Math.round(Math.min(1, Math.max(0, at)) * (n - 1)) : Math.floor((((at % 1) + 1) % 1) * n)) }
  return {
    ready: suits.every(Boolean),
    show(list: Fighter[]) {
      for (const s of suits) if (s) s.far.count = s.near.count = 0
      for (const f of list) {
        const s = suits[f.variant]
        if (!s) continue
        const frame = rowOf(f.clip, f.at), k = f.blend ?? 0
        const fine = f.near && s.near.count < close, m = fine ? s.near : s.far
        if (m.count >= m.instanceMatrix.count) continue
        o.position.set(f.x, f.y, f.z); o.rotation.set(f.tilt ?? 0, f.a, 0, 'YXZ'); o.scale.setScalar((f.scale * 1.78) / s.height); o.updateMatrix()
        m.setMatrixAt(m.count, o.matrix); m.setColorAt(m.count, f.hue === undefined ? tone.setScalar(f.tone) : tone.setHSL(f.hue, 0.13, 0.62).multiplyScalar(f.tone * 1.35)); (fine ? s.frameNear : s.frameFar).setXYZ(m.count++, frame, k > 0 ? rowOf(f.was ?? f.clip, f.wasAt ?? 0) : frame, k * k * (3 - 2 * k))
      }
      for (const s of suits) if (s) for (const [m, a] of [[s.far, s.frameFar], [s.near, s.frameNear]] as const) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = a.needsUpdate = true }
    },
    dispose() { for (const s of suits) if (s) { for (const m of [s.far, s.near]) { scene.remove(m); m.dispose() } s.film.dispose(); for (const m of [...s.mats, ...s.loose]) m.dispose() } }
  }
}
export type Soldiers = Awaited<ReturnType<typeof createSoldiers>>

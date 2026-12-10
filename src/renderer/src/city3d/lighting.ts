import * as THREE from 'three'

/** Свет по времени суток: тёплое солнце, голубоватые тени, мягкая дымка; ночью — луна и огни */

export interface SkyKey { top: string; hor: string; sun: string; sunK: number; hemiK: number; sky: string; gnd: string }

const KEY: Record<'day' | 'gold' | 'night', SkyKey> = {
  // солнце тёплое, свет неба прохладный — стены на свету золотятся, а тени остаются прозрачными
  day: { top: '#5b90c6', hor: '#e6e0cf', sun: '#ffe0b0', sunK: 3.4, hemiK: 1.75, sky: '#e8eaf0', gnd: '#948664' },
  gold: { top: '#4a5f92', hor: '#f0b88e', sun: '#ff9a52', sunK: 2.8, hemiK: 0.98, sky: '#cbbcd0', gnd: '#6e5642' },
  night: { top: '#0a1226', hor: '#243655', sun: '#9db4ff', sunK: 1.1, hemiK: 0.92, sky: '#5566a8', gnd: '#20263a' }
}

const mix = (a: string, b: string, t: number): string => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()
const lerpKey = (a: SkyKey, b: SkyKey, t: number): SkyKey => ({ top: mix(a.top, b.top, t), hor: mix(a.hor, b.hor, t), sun: mix(a.sun, b.sun, t), sunK: a.sunK + (b.sunK - a.sunK) * t, hemiK: a.hemiK + (b.hemiK - a.hemiK) * t, sky: mix(a.sky, b.sky, t), gnd: mix(a.gnd, b.gnd, t) })
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export interface SkyState {
  k: SkyKey
  /** > 0 — солнце над горизонтом (6:00–20:00) */
  elev: number
  /** 0 — день, 1 — ночь */
  nightK: number
  /** горят ли окна: зажигаются ещё в сумерках */
  windows: number
  exposure: number
  /** направление на солнце или луну */
  dir: THREE.Vector3
}

export function skyAt(hour: number): SkyState {
  const ph = ((hour - 6) / 14) * Math.PI
  const elev = Math.sin(ph)
  const k = elev > 0.34 ? KEY.day : elev > 0 ? lerpKey(KEY.gold, KEY.day, elev / 0.34) : elev > -0.2 ? lerpKey(KEY.night, KEY.gold, 1 + elev / 0.2) : KEY.night
  const nightK = smooth(0.16, -0.14, elev)
  // ночью светит луна с другой стороны неба
  const az = ph * 0.9 + 0.5
  const up = elev > 0.02 ? Math.max(0.12, elev) : 0.62
  const flip = elev > 0.02 ? 1 : -1
  return {
    k,
    elev,
    nightK,
    windows: Math.min(1, nightK + smooth(0.34, 0.02, elev) * 0.55),
    // на закате и ночью кадр чуть светлее, чтобы тени не проваливались
    exposure: 1 + 0.1 * smooth(0.3, 0, elev),
    // днём солнце стоит не в зените: у карнизов и стен есть тени, дома читаются объёмом
    dir: new THREE.Vector3(Math.cos(az) * flip, up * 1.05, Math.sin(az) * 0.6 * flip + 0.42).normalize()
  }
}

/** Дымка: вблизи прозрачно, дальние кварталы и горы мягко тают */
export function hazeRange(radius: number): [number, number] {
  return [Math.max(130, radius * 0.75), Math.max(1150, radius * 4)]
}

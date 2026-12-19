// Разведка для приложения игрока. Собирается esbuild-ом при сборке (node не читает TS редактора).
// truth — настоящие числа страны тем же кодом, что в редакторе; intelFor — что о других странах знает страна-зритель:
// вилка вокруг числа (шире — чем хуже разведка), сдвиг, а при слабой разведке — порой ложные сведения.
import { stateReport, treasuryAt } from '../../src/renderer/src/econCalc'
import { relationAt } from '../../src/renderer/src/diplomacy'
import { resolve } from '../../src/renderer/src/temporal'
import type { WorldData } from '../../src/renderer/src/types'
export { POWER_KEYS } from '../../src/renderer/src/powerKeys'

export interface Truth { treasury: number; soldiers: number; ships: number; income: number; stability: number; factions: Record<string, number> }
export type Range = [number, number]
export interface Intel { level: number; treasury?: Range; income?: Range; soldiers?: Range; ships?: Range; stability: Range; factions: Record<string, number> }

export function truth(world: WorldData): Record<string, Truth> {
  const date = world.calendar.present
  const out: Record<string, Truth> = {}
  for (const st of world.states) {
    let r = null
    try { r = stateReport(world, st, date) } catch { r = null }
    let treasury = 0
    try { treasury = treasuryAt(world, st, date) } catch { treasury = r?.treasury ?? 0 }
    const f = resolve(st, date)
    out[st.id] = {
      treasury: Math.round(treasury || 0),
      soldiers: Math.round(r?.soldiers ?? 0),
      ships: Math.round(r?.ships ?? 0),
      income: Math.round((r?.income ?? []).reduce((a, l) => a + (l.amount || 0), 0)),
      stability: f.stability ?? 0,
      factions: Object.fromEntries((st.factions ?? []).map((x) => [x.id, x.influence || 0]))
    }
  }
  return out
}

// детерминированный «случай»: одна и та же пара стран видит одно и то же от сборки к сборке
function rnd(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
}

const BY_KIND: Record<string, number> = { alliance: 60, trade: 45, war: 40, hostile: 35, tension: 30, neutral: 25 }

/** уровень разведки зрителя v о стране x, 5–95 */
export function level(world: WorldData, v: string, x: string, override?: Record<string, Record<string, number>>): number {
  const o = override?.[v]?.[x] ?? override?.[v]?.['*']
  if (typeof o === 'number') return Math.max(1, Math.min(100, o))
  const date = world.calendar.present
  const r = relationAt(world, v, x, date)
  let l = 10
  if (r) l = r.kind === 'vassal' ? (r.overlord === v ? 75 : 55) : BY_KIND[r.kind] ?? 20
  l += Math.round((rnd(v + '|' + x)() - 0.5) * 20)
  return Math.max(5, Math.min(95, l))
}

const nice = (n: number): number => { if (n <= 0) return 0; const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p }

/** вилка вокруг настоящего числа; при слабой разведке иногда — вилка вокруг неправды */
function fuzz(value: number, l: number, r: () => number, cap = Infinity): Range {
  const q = 1 - l / 100
  let center = value * (1 + (r() * 2 - 1) * q * 0.5)
  if (r() < q * q * 0.45) center = value * (0.3 + r() * 2.2) // ложные сведения
  const half = Math.max(center * (0.04 + q * 0.6), cap === 100 ? 3 + q * 15 : 1)
  return [nice(Math.max(0, center - half)), Math.min(cap, nice(center + half))]
}

export function intelFor(world: WorldData, t: Record<string, Truth>, v: string, override?: Record<string, Record<string, number>>): Record<string, Intel> {
  const out: Record<string, Intel> = {}
  for (const st of world.states) {
    if (st.id === v) continue
    const x = t[st.id]
    const l = level(world, v, st.id, override)
    const r = rnd(v + '>' + st.id)
    const q = 1 - l / 100
    const fac: Record<string, number> = {}
    for (const [id, inf] of Object.entries(x.factions)) fac[id] = Math.max(1, Math.round(inf * (1 + (r() * 2 - 1) * q * 0.8)))
    out[st.id] = {
      level: l,
      ...(x.treasury ? { treasury: fuzz(x.treasury, l, r) } : {}),
      ...(x.income ? { income: fuzz(x.income, l, r) } : {}),
      ...(x.soldiers ? { soldiers: fuzz(x.soldiers, l, r) } : {}),
      ...(x.ships ? { ships: fuzz(x.ships, l, r) } : {}),
      stability: fuzz(x.stability, l, r, 100),
      factions: fac
    }
  }
  return out
}

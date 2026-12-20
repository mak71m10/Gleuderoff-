// Разведка: что одна страна знает о другой. Уровень 5–95 = основа по отношениям + действия игроков (приказы ВПИ).
// Действия лежат в world.intel — это тайна каждой страны: в общий мир игрока не попадают.
import { relationAt } from './diplomacy'
import type { WorldData, WorldDate } from './types'

export type IntelKind = 'spies' | 'embassy' | 'merchants' | 'bribe' | 'captured' | 'scouts' | 'counter' | 'exposed'
/** a — чья разведка, b — о ком (для counter: a защищается от всех, b не нужен) */
export interface IntelOp { id: string; a: string; b?: string; kind: IntelKind; date: WorldDate; until?: WorldDate; add: number; note?: string }

/** виды действий: прибавка к уровню, срок в днях (0 — пока не отменят), цена в марках по умолчанию */
export const INTEL: Record<IntelKind, { name: string; add: number; days: number; cost: number; hint: string }> = {
  spies: { name: 'шпионская сеть', add: 25, days: 730, cost: 400, hint: 'свои люди при дворе и в казне; держится два года, потом сеть надо обновлять' },
  embassy: { name: 'посольство', add: 15, days: 0, cost: 150, hint: 'постоянный посол: открытые сведения, слухи двора' },
  merchants: { name: 'купцы-осведомители', add: 10, days: 365, cost: 80, hint: 'купцы пересказывают цены, пошлины и обозы' },
  bribe: { name: 'подкупленный чиновник', add: 30, days: 365, cost: 700, hint: 'точные цифры казны и войска на год' },
  captured: { name: 'захваченные бумаги', add: 20, days: 180, cost: 0, hint: 'пленные, перехваченные гонцы, взятый обоз' },
  scouts: { name: 'разъезды на границе', add: 10, days: 180, cost: 60, hint: 'видно войско у границы, хуже — казну' },
  counter: { name: 'контрразведка', add: -20, days: 730, cost: 300, hint: 'все чужие разведки о нас слабеют' },
  exposed: { name: 'шпионы раскрыты', add: -15, days: 365, cost: 0, hint: 'сеть провалена: чужая страна ловит наших людей' }
}

const BY_KIND: Record<string, number> = { alliance: 60, trade: 45, war: 40, hostile: 35, tension: 30, neutral: 25, truce: 30 }
const TREATY: Record<string, number> = { marriage: 10, defense: 5, passage: 5, trade: 5 }

/** детерминированный «случай»: одна пара стран видит одно и то же от сборки к сборке */
export function rnd(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
}

const active = (o: IntelOp, date: WorldDate): boolean => o.date <= date && (o.until == null || o.until > date)

/** действия, которые сейчас работают на разведку a о стране b (и контрразведка b) */
export function intelOps(world: WorldData, a: string, b: string, date: WorldDate): IntelOp[] {
  return (world.intel ?? []).filter((o) => active(o, date) && ((o.a === a && o.b === b && o.kind !== 'counter') || (o.a === b && o.kind === 'counter')))
}

/** уровень разведки a о b: 5–95; override — ручная правка мастера (docs/игрок/разведка.json) */
export function intelLevel(world: WorldData, a: string, b: string, date: WorldDate, override?: Record<string, Record<string, number>>): { level: number; base: number; ops: IntelOp[] } {
  const o = override?.[a]?.[b] ?? override?.[a]?.['*']
  const r = relationAt(world, a, b, date)
  let base = 10
  if (r) base = (r.kind === 'vassal' ? (r.overlord === a ? 75 : 55) : BY_KIND[r.kind] ?? 20) + (r.treaties ?? []).reduce((s, t) => s + (TREATY[t] ?? 0), 0)
  base += Math.round((rnd(a + '|' + b)() - 0.5) * 20)
  if (typeof o === 'number') base = o
  const ops = intelOps(world, a, b, date)
  const level = Math.max(5, Math.min(95, base + ops.reduce((s, x) => s + x.add, 0)))
  return { level, base: Math.max(5, Math.min(95, base)), ops }
}

export const opText = (o: IntelOp): string => `${INTEL[o.kind].name} (${o.add > 0 ? '+' : ''}${o.add})`

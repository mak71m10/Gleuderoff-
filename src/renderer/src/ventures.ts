// Большие дела казны: слава края, монополия, таможенная стража, нанятые мастера, великие стройки, конторы за морем,
// отклик сословий на события и отказ от долгов. Цены и сроки здесь — ориентир: вердикт вправе назначить стране свои (cost, monthly, gain, span). Всё хранится в econ.ventures с датами; страна без дел считается как прежде.
// Правила для игрока и мастера — docs/впи-рынок-и-дипломатия.md, внесение — ventureActions.ts, проверка — scripts/test-ventures.mjs
import type { Good, Role, StateEcon } from './economy'
import type { Knowledge } from './techTree'
import type { Province, WorldState } from './types'

export type VentureKind = 'fame' | 'monopoly' | 'customs' | 'masters' | 'project' | 'office' | 'mood' | 'default'
export interface Venture {
  id: string; kind: VentureKind; date: number
  /** с этой даты дела больше нет: отменили, вышел срок */
  end?: number
  good?: Good; province?: number; what?: string; other?: string; role?: Role; yes?: boolean; months?: number
  /** мастера приглашены по договору, а не переманены */
  pact?: boolean
  /** своё для этой страны вместо ориентира: цена, месячный платёж, польза в долях, срок в месяцах */
  cost?: number; monthly?: number; gain?: number; span?: number
  /** своя великая стройка: что даёт словами, доход в месяц, довольство */
  does?: string; income?: number; content?: Partial<Record<Role, number>>
  /** отклик на событие: насколько изменилось довольство */
  delta?: number
}
const MONTH = 100
export const live = (e: StateEcon | undefined, date: number): Venture[] => (e?.ventures ?? []).filter((v) => v.date <= date && (v.end == null || date < v.end))
export const of = (e: StateEcon | undefined, date: number, kind: VentureKind): Venture[] => live(e, date).filter((v) => v.kind === kind)

// ---------- слава края ----------
export const FAME = { cost: 300, months: 5, bonus: 0.3 }
export const famous = (v: Venture, date: number): boolean => date >= v.date + (v.span ?? FAME.months) * MONTH

// ---------- монополия и контрабанда ----------
export const MONOPOLY = { share: 0.2 }
/** сколько товара уходит мимо казны: растёт на 6 % в месяц до 60 %; стража режет вдвое */
export const smuggled = (v: Venture, date: number, guard: boolean): number => Math.min(0.6, 0.06 * Math.floor((date - v.date) / MONTH + 1)) * (guard ? 0.5 : 1)
/** часть пошлины, которую съедает контрабанда: до 20 % ставки её почти нет, дальше по 2 % за каждый процент */
export const tariffLeak = (rate: number, guard: boolean): number => Math.min(0.9, (Math.max(0, rate - 20) * 2 * (guard ? 0.5 : 1)) / 100)
export const guardCost = (areas: number): number => 20 + areas * 4

// ---------- мастера внаём ----------
export interface Craft { name: string; line: string; goods: Partial<Record<Good, number>>; content?: number; does: string }
export const CRAFTS: Craft[] = [
  { name: 'механики', line: 'gear', goods: { tools: 0.2 }, does: 'инструменты и механизмы +20 %' },
  { name: 'литейщики', line: 'metal', goods: { arms: 0.2, powder: 0.1 }, does: 'оружие +20 %, порох +10 %' },
  { name: 'рудознатцы', line: 'mining', goods: { iron: 0.15, copper: 0.15, silver: 0.15, coal: 0.15, salt: 0.15 }, does: 'железо, медь, серебро, уголь и соль +15 %' },
  { name: 'землемеры', line: 'farm', goods: { grain: 0.06, wine: 0.15 }, does: 'хлеб +6 %, вино +15 %' },
  { name: 'лекари', line: 'med', goods: {}, content: 3, does: 'довольство всех сословий +3' }
]
export const HIRE = { fee: 200, wage: 50, drain: 0.05 }

// ---------- великие стройки ----------
export interface Project { name: string; cost: number; months: number; needs: string; does: string; fits: (p: Province, tech: Record<string, number>) => boolean; content?: Partial<Record<Role, number>>; income?: number; trade?: number; dig?: number; study?: number; keep?: boolean }
const urban = (p: Province): boolean => ['town', 'city', 'port', 'capital'].includes(p.settlement?.type ?? '')
export const PROJECTS: Project[] = [
  { name: 'канал', cost: 4000, months: 12, needs: 'равнина у моря и от 1000 жителей', does: 'в казну 3 % торгового оборота', trade: 0.03, fits: (p) => p.terrain === 1 && !!p.coastal && (p.pop ?? 0) >= 1000 },
  { name: 'большая дорога', cost: 2400, months: 8, needs: 'город, порт или столица', does: 'в казну 2 % торгового оборота', trade: 0.02, fits: urban },
  { name: 'университет', cost: 5000, months: 15, needs: 'город, порт или столица', does: 'учёные довольнее на 6, изучение знаний дешевле на 15 %', content: { learned: 6 }, study: 0.15, fits: urban },
  { name: 'паровая шахта', cost: 4500, months: 10, needs: 'жила металла или угля, механизмы 3 и пар 1', does: 'добыча жилы +60 мер за каждую ступень богатства', dig: 60, fits: (p, t) => !!p.res && ['iron', 'copper', 'silver', 'coal'].includes(p.res.good) && (t.gear ?? 0) >= 3 && (t.steam ?? 0) >= 1 },
  { name: 'великие житницы', cost: 1800, months: 6, needs: 'хлебный край', does: 'еда на складе портится вдвое медленнее, кормильцы довольнее на 3', content: { feeders: 3 }, keep: true, fits: (p) => p.res?.good === 'grain' },
  { name: 'великий храм', cost: 3500, months: 12, needs: 'город, порт или столица', does: 'служители довольнее на 6, кормильцы на 2', content: { servants: 6, feeders: 2 }, fits: urban }
]
/** стройка страны: образец с её ценой и сроком либо целиком своя */
export const projectOf = (v: Venture): Project | undefined => {
  const p = PROJECTS.find((x) => x.name === v.what)
  if (!p && !v.does) return undefined
  return { ...(p ?? { name: v.what!, needs: '', fits: () => true }), cost: v.cost ?? p?.cost ?? 0, months: v.span ?? p?.months ?? 1, does: v.does ?? p?.does ?? '', ...(v.content && { content: v.content }), ...(v.income && { income: v.income }), ...(p?.trade && v.gain != null && { trade: v.gain }) }
}
export const readyAt = (v: Venture): number => v.date + (projectOf(v)?.months ?? 0) * MONTH
export const instalment = (p: Project): number => Math.round(p.cost / p.months)
/** готовые стройки на земле страны; потеряли провинцию — потеряли и стройку */
export const built = (e: StateEcon | undefined, date: number, owns: (province: number) => boolean): Project[] =>
  of(e, date, 'project').filter((v) => date >= readyAt(v) && owns(v.province!)).map((v) => projectOf(v)!).filter(Boolean)

// ---------- конторы за границей ----------
export const OFFICE = { cost: 600, upkeep: 8, share: 0.05 }

// ---------- отказ от долгов ----------
export const DEFAULT = { months: 10, content: { makers: -5, rulers: -5 } as Partial<Record<Role, number>> }
export const owes = (d: { void?: number }, date: number): boolean => d.void == null || date < d.void

/** поправка к довольству сословий от всех дел */
export function moods(e: StateEcon | undefined, date: number, done: Project[]): Partial<Record<Role, number>> {
  const out: Partial<Record<Role, number>> = {}
  const add = (m: Partial<Record<Role, number>>): void => { for (const [k, v] of Object.entries(m) as [Role, number][]) out[k] = (out[k] ?? 0) + v }
  const all = (n: number): Partial<Record<Role, number>> => ({ feeders: n, makers: n, rulers: n, servants: n, learned: n, unfree: n })
  for (const v of live(e, date)) {
    if (v.kind === 'monopoly') add(['grain', 'fish', 'cattle', 'salt'].includes(v.good!) ? { feeders: -6, makers: -4 } : { feeders: -2, makers: -4 })
    else if (v.kind === 'masters') add(all(CRAFTS.find((c) => c.name === v.what)?.content ?? 0))
    else if (v.kind === 'default') add(DEFAULT.content)
    else if (v.kind === 'mood') add(v.role ? { [v.role]: v.delta ?? 0 } : all(v.delta ?? 0))
  }
  for (const p of done) add(p.content ?? {})
  return out
}

// ---------- знания стоят товаров ----------
const MATTER: Record<string, [Good, number]> = {
  gear: ['tools', 6], steam: ['coal', 30], print: ['cloth', 8], powder: ['saltpetre', 6], metal: ['iron', 14], mining: ['tools', 5],
  siege: ['wood', 40], sea: ['wood', 40], farm: ['cattle', 15], alch: ['reagents', 2], med: ['reagents', 1], magic: ['reagents', 2]
}
/** что нужно мастерам, чтобы изучить знание: товар и число мер (растёт со ступенью) */
export function studyGoods(n: Pick<Knowledge, 'line' | 'tier'>): { good: Good; qty: number } | null {
  const m = MATTER[n.line]
  return m ? { good: m[0], qty: m[1] * (1 + n.tier) } : null
}

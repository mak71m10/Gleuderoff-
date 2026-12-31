// Разведка для приложения игрока. Собирается esbuild-ом при сборке (node не читает TS редактора).
// truth — настоящие числа страны тем же кодом, что в редакторе; intelFor — что о других странах знает страна-зритель:
// вилка вокруг числа (шире — чем хуже разведка), сдвиг, а при слабой разведке — порой ложные сведения.
import { stockOf } from '../../src/renderer/src/tradeRules'
import { GOODS } from '../../src/renderer/src/economy'
import type { MarketGood, MarketReport } from '../../src/renderer/src/market'
import { econKey, marketAt, stateReport, treasuryAt, worldReports, type EconReport } from '../../src/renderer/src/econCalc'
import { intelLevel, opText, rnd } from '../../src/renderer/src/intel'
import { domainState, type DomainPack } from '../../src/renderer/src/domain'
import { ownerAt } from '../../src/renderer/src/provinces'
import { resolve } from '../../src/renderer/src/temporal'
import type { WorldData } from '../../src/renderer/src/types'
export { POWER_KEYS } from '../../src/renderer/src/powerKeys'

export interface Truth { treasury: number; soldiers: number; ships: number; income: number; stability: number; factions: Record<string, number> }
export type Range = [number, number]
export interface Intel { level: number; sources: string[]; treasury?: Range; income?: Range; soldiers?: Range; ships?: Range; stability: Range; factions: Record<string, number> }

/** дата игры ВПИ, иначе «сейчас» календаря */
export const gameDate = (world: WorldData): number => world.vpi?.date ?? world.calendar.present

export function truth(world: WorldData): Record<string, Truth> {
  const date = gameDate(world)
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
    const { level: l, ops } = intelLevel(world, v, st.id, gameDate(world), override)
    const r = rnd(v + '>' + st.id)
    const q = 1 - l / 100
    const fac: Record<string, number> = {}
    for (const [id, inf] of Object.entries(x.factions)) fac[id] = Math.max(1, Math.round(inf * (1 + (r() * 2 - 1) * q * 0.8)))
    out[st.id] = {
      level: l,
      sources: [...ops.map((o) => (o.a === v ? 'наши: ' : 'у них: ') + opText(o)),
        ...GOODS.filter(g => l >= 30 && st.base.econ && stockOf(st.base.econ,g.key,gameDate(world)) >= 500).map(g => 'у них: крупные запасы · ' + g.name)],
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

/** Готовые отчёты за восемь месяцев: приложение игрока не знает чужих хозяйств и само их не посчитает. Нераскрытое воровство в отчёт не попадает */
/** что о рынке знают все: цены точно, объёмы округлённо, чужие излишки и сделки без чисел и имён */
const rough = (v: number): number => { const n = Math.abs(v); if (n < 1) return 0; const p = 10 ** Math.floor(Math.log10(n)); return Math.sign(v) * Math.round(n / p) * p }
/** дела главы фракции: её книги и войско, хозяйство и знания страны, но не чужие войска и тайны */
export function domainPack(world: WorldData, id: string, reports: Record<string, Record<number, EconReport>>): DomainPack | null {
  const d = world.domains?.find((x) => x.id === id), st = d && world.states.find((s) => s.id === d.stateId), date = gameDate(world)
  if (!d || !st) return null
  const state = domainState(world, d, date)!, mine: Record<number, EconReport> = {}
  const shut = (r: EconReport): EconReport => (r.ledger && !r.ledger.leak.revealed ? { ...r, ledger: { ...r.ledger, leak: { ...r.ledger.leak, amount: 0, rate: 0, byLine: {}, through: '', who: '', note: '' } } } : r)
  for (let i = 0; i < 8; i++) { const r = stateReport(world, state, date - i * 100); if (r) mine[econKey(world, date - i * 100)] = shut(r) }
  const land = new Set((world.provinces ?? []).filter((p) => ownerAt(p, date) === st.id).map((p) => p.areaId))
  const { secret: _, ...open } = d, { econ, tech, treasury, stability } = st.base
  return {
    domain: open, state, areas: (world.adminRegions ?? []).filter((a) => land.has(a.id)), parent: { id: st.id, base: { econ, tech, treasury, stability } },
    reports: { [d.id]: mine, [st.id]: Object.fromEntries(Object.entries(reports[st.id] ?? {}).map(([k, r]) => [k, { ...r, ledger: undefined }])) },
    inventions: (world.techTree?.nodes ?? []).filter((n) => n.graft && tech?.tree?.[n.id])
  }
}
export const publicMarket = (m: MarketReport): MarketReport => ({
  ...m,
  centers: m.centers?.map(({ value, ...c }) => ({ ...c, shares: c.shares.map((s) => ({ ...s, pct: Math.max(10, Math.round(s.pct / 10) * 10) })) })),
  goods: m.goods.map((g) => {
    const share = (list: MarketGood['sellers']): MarketGood['sellers'] => { const top = Math.max(1, ...list.map((x) => Math.abs(x.amount))); return list.map((x) => ({ ...x, amount: Math.abs(x.amount) > top * 0.6 ? 3 : Math.abs(x.amount) > top * 0.25 ? 2 : 1 })).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'ru')) }
    return { ...g, supply: rough(g.supply), demand: rough(g.demand), volume: rough(g.volume), ratio: Math.round(g.ratio * 2) / 2, deals: [], sellers: share(g.sellers), buyers: share(g.buyers) }
  })
})
export function econPack(world: WorldData): { market: Record<number, unknown>; reports: Record<string, Record<number, EconReport>> } {
  const market: Record<number, unknown> = {}, reports: Record<string, Record<number, EconReport>> = {}
  for (let i = 0; i < 8; i++) {
    const d = gameDate(world) - i * 100, k = econKey(world, d)
    for (const [id, r] of worldReports(world, d)) {
      const L = r.ledger
      ;(reports[id] ??= {})[k] = L && !L.leak.revealed ? { ...r, ledger: { ...L, leak: { ...L.leak, amount: 0, rate: 0, byLine: {}, through: '', who: '', note: '' } } } : r
    }
    market[k] = publicMarket(marketAt(world, d))
  }
  return { market, reports }
}

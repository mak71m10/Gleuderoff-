// Ход ВПИ (docs/впи-ход.md): месяц за месяцем итог бюджета каждой страны записывается в журнал её казны.
// Следующий ход — месяц после последнего проведённого (с начала игры — с месяца «настоящего» лора).
import { clearMarket } from './commerce'
import { invalidateEconomy, marketAt, worldReports, monthStart } from './econCalc'
import { snapshot } from './worldEconomy'
import { journalAdd } from './economy'
import { toParts, fromParts } from './calendar'
import type { WorldData, WorldDate } from './types'

/** первый непроведённый месяц */
export function nextTurn(world: WorldData): WorldDate {
  const last = world.vpi?.lastTurn
  if (last == null) return monthStart(world, world.calendar.present)
  const p = toParts(world.calendar, last)
  const m = p.month + 1
  return fromParts(world.calendar, m >= world.calendar.months.length ? { year: p.year + 1, month: 0, day: 1 } : { year: p.year, month: m, day: 1 })
}
/** lastTurn хранит начало уже закрытого месяца. Берём все записи с первого дня следующего. */
export function turnBulletin(world: WorldData): string {
  const since = nextTurn(world)
  const lines = new Map<string, string[]>()
  for (const entry of (world.vpiLog ?? []).filter(x => x.date >= since).sort((a, b) => a.date - b.date)) {
    const line = entry.public?.trim()
    if (!line) continue
    const list = lines.get(entry.state) ?? []
    list.push(line)
    lines.set(entry.state, list)
  }
  return [...lines].sort(([a], [b]) => a.localeCompare(b, 'ru'))
    .map(([name, list]) => [name, ...list].join('\n')).join('\n\n')
}

/** «Фраул 1010» */
export function monthLabel(world: WorldData, date: WorldDate): string { const p = toParts(world.calendar, date); return `${world.calendar.months[p.month]?.name ?? '?'} ${p.year}` }
const monthEnd = (world: WorldData, start: WorldDate): WorldDate => start + (world.calendar.months[toParts(world.calendar, start).month]?.days ?? 100) - 1

/** итоги месяца по странам — без изменений мира */
export function turnPreview(world: WorldData, start: WorldDate = nextTurn(world)) {
  const reps = worldReports(world, start)
  const end = monthEnd(world,start)
  const clearing = clearMarket(world,start,end,reps)
  const delta = (id:string) => (clearing.moves[id] ?? []).reduce((n,m) => n + (m.amount ?? 0),0)
  const rows = [...reps.entries()].map(([id, r]) => ({ id, name: world.states.find((s) => s.id === id)?.base.name ?? id, net: r.net + delta(id), treasury: r.treasury })).sort((a, b) => a.net - b.net)
  return { start, end, clearing, label: monthLabel(world, start), rows }
}

/** провести ход: итог месяца — в журнал казны каждой страны (на последний день месяца); world — черновик для правки */
export function applyTurn(world: WorldData, preview: ReturnType<typeof turnPreview>): void {
  if (preview.start !== nextTurn(world)) throw Error('Этот месяц уже проведён или пропущен предыдущий')
  const name = preview.label
  const {moves,trades} = preview.clearing
  if (trades.length) ((world.market ??= {shocks:[]}).trades ??= []).push(...trades)
  for (const r of preview.rows) {
    const st = world.states.find((s) => s.id === r.id)
    if (st?.base.econ && moves[r.id]) ((st.base.econ.commerce ??= {}).moves ??= []).push(...moves[r.id])
    if (st?.base.econ) journalAdd(st.base.econ, preview.end, r.net, `итог хода: ${name}`, 'turn')
  }
  const reps = worldReports(world, preview.start), shot = snapshot(preview.start, marketAt(world, preview.start), reps)
  const market = (world.market ??= { shocks: [] })
  market.past = [...(market.past ?? []).filter((x) => x.date < preview.start), shot].slice(-15)
  ;(world.vpi ??= {}).lastTurn = preview.start
  invalidateEconomy()
}

/** отменить последний ход: убрать его итоги из журналов */
export function undoTurn(world: WorldData): boolean {
  const last = world.vpi?.lastTurn
  if (last == null) return false
  const end = monthEnd(world, last)
  for (const st of world.states) {
    const book = st.base.econ?.commerce
    if (book?.moves) book.moves = book.moves.filter(m => m.turn !== last)
  }
  if (world.market?.past) world.market.past = world.market.past.filter(x => x.date < last)
  if (world.market?.trades) world.market.trades = world.market.trades.filter(t => t.turn !== last)
  invalidateEconomy()
  for (const st of world.states) if (st.base.econ?.journal) st.base.econ.journal = st.base.econ.journal.filter((x) => !(x.kind === 'turn' && x.date === end))
  const p = toParts(world.calendar, last)
  world.vpi!.lastTurn = p.month === 0 && last <= monthStart(world, world.calendar.present) ? undefined : p.month === 0 ? fromParts(world.calendar, { year: p.year - 1, month: world.calendar.months.length - 1, day: 1 }) : fromParts(world.calendar, { year: p.year, month: p.month - 1, day: 1 })
  if (world.vpi!.lastTurn != null && world.vpi!.lastTurn < monthStart(world, world.calendar.present)) world.vpi!.lastTurn = undefined
  return true
}

import { useStore } from '../store'
import { Hot, PowerScreen } from './PowerScreen'
import { TrialButtons, useSheet, yearSlider, type SheetRecord } from './orcsA'

/** h — надел держит свой род, e — пустой, f — отдан пришлому */
type Slot = 'h' | 'e' | 'f'
interface Sector { id: string; name: string; color: string }
interface GrantTrial { id: string; label: string; why: string; set: [number, number, Slot][] }
interface GrantRecord extends SheetRecord {
  /** по строке из четырёх знаков на сектор, по порядку sectors */
  sectors: string[]
  trials?: GrantTrial[]
}

export interface BorderGrantsData {
  sectors: Sector[]
  /** сколько наделов в секторе должно быть занято */
  need: number
  /** сколько наделов пришлых терпит межа */
  foreignLimit: number
  records: GrantRecord[]
  rules: string[]
}

export function walkBorder(data: BorderGrantsData, year: number, trials: GrantTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const grid = record.sectors.map((row) => row.split('') as Slot[])
  for (const t of trials) for (const [s, k, to] of t.set) grid[s][k] = to
  const sectors = data.sectors.map((sector, i) => {
    const slots = grid[i]
    const held = slots.filter((x) => x === 'h').length
    const foreign = slots.filter((x) => x === 'f').length
    return { ...sector, slots, held, foreign, filled: held + foreign }
  })
  const holes = sectors.filter((s) => s.filled < data.need)
  const foreign = sectors.reduce((sum, s) => sum + s.foreign, 0)
  return { sectors, holes, foreign, state: holes.length ? ('hole' as const) : foreign > data.foreignLimit ? ('alien' as const) : ('whole' as const) }
}

export function BorderGrantsView({ data, onOpen }: { data: BorderGrantsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <GrantSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function GrantSheet({ data, date, onOpen }: { data: BorderGrantsData; date: number; onOpen: (id: string) => void }) {
  const { index, record, active, on, selected, select, change, toggle } = useSheet(data.records, date)
  const { sectors, holes, foreign, state } = walkBorder(data, record.year, active)
  const picked = sectors.find((s) => s.id === selected)
  const filled = sectors.reduce((s, x) => s + x.filled, 0)
  const total = sectors.length * 4
  const word = state === 'hole' ? 'Дыра в меже' : state === 'alien' ? 'Много пришлых' : 'Межа цела'

  return (
    <PowerScreen
      kind="borderGrants"
      cls="oa oa-grant"
      title="Межа шести секторов"
      ruler={{ id: record.rulerId, name: record.ruler, role: state === 'hole' ? 'Старший Межи — закон у него отнимают' : 'Старший Межи' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={word}
      tone={state === 'hole' ? 'bad' : state === 'alien' ? 'warn' : 'ok'}
      stats={[
        { v: `${filled} из ${total}`, l: 'наделов занято копьями', tone: holes.length ? 'bad' : 'ok' },
        { v: Math.min(...sectors.map((s) => s.filled)), l: `в самом слабом секторе (нужно ${data.need})`, tone: holes.length ? 'bad' : Math.min(...sectors.map((s) => s.filled)) === data.need ? 'warn' : 'ok' },
        { v: foreign, l: `наделов у пришлых (терпит ${data.foreignLimit})`, tone: foreign > data.foreignLimit ? 'warn' : 'mute' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 290" role="group" aria-label="Межа по шести секторам: квадрат — надел, закрашенный держит копьё" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="290" rx="12" fill="#191c16" />
          {sectors.map((sector, i) => {
            const col = i % 3
            const row = Math.floor(i / 3)
            const x = 14 + col * 146
            const y = 20 + row * 134
            const hole = sector.filled < data.need
            return (
              <Hot key={sector.id} expanded={selected === sector.id} tip={`Сектор ${sector.name}: занято ${sector.filled} из 4`} onClick={() => select(selected === sector.id ? null : sector.id)}>
                <rect x={x} y={y} width="136" height="118" rx="8" fill="#232820" stroke={selected === sector.id ? '#fff' : hole ? '#e0604a' : sector.color} strokeWidth="2" />
                <text x={x + 68} y={y + 20} textAnchor="middle" fontSize="11" fontWeight="700" fill={hole ? '#ff9a85' : sector.color}>{sector.name}</text>
                {sector.slots.map((slot, k) => {
                  const sx = x + 14 + (k % 2) * 58
                  const sy = y + 32 + Math.floor(k / 2) * 40
                  return (
                    <g key={k}>
                      <rect x={sx} y={sy} width="46" height="32" rx="4" fill={slot === 'h' ? sector.color : slot === 'f' ? '#8a6aa8' : 'none'} stroke={slot === 'e' ? '#76706a' : '#1b1a16'} strokeDasharray={slot === 'e' ? '4 3' : undefined} />
                      <path d={`M${sx + 23} ${sy + 24}V${sy + 8}M${sx + 19} ${sy + 12}L${sx + 23} ${sy + 6}L${sx + 27} ${sy + 12}`} stroke={slot === 'e' ? '#76706a' : '#1b1a16'} strokeWidth="2" fill="none" strokeLinecap="round" />
                    </g>
                  )
                })}
                <text x={x + 68} y={y + 112} textAnchor="middle" fontSize="9.5" fill="#cfc7b8">{sector.held} свои · {sector.foreign} пришлые</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на сектор: какие наделы заняты и кем"
      picked={picked && (
        <>
          <h4>Сектор {picked.name}</h4>
          <p>Занято <b>{picked.filled}</b> из 4: своими родами — {picked.held}, пришлыми — {picked.foreign}.</p>
          <p>{picked.filled < data.need ? 'Дыра: меньше двух копий держат участок, и Старший Межи теряет здесь закон.' : picked.filled === data.need ? 'Ровно столько, сколько требует устав. Гибель одного копья — и дыра.' : 'Запас есть.'}</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={yearSlider(data.records, index, change)}
      trouble={{
        text: `Если в любом секторе занято меньше ${data.need} наделов из четырёх, Старший Межи теряет закон: остальные роды вправе отдать пустые наделы кому захотят. Пришлый на наделе держит копьё не хуже, но кому он присягнёт, неизвестно.`,
        tone: state === 'hole' ? 'bad' : 'mute',
        children: <TrialButtons record={record} on={on} toggle={toggle} />,
      }}
      rules={data.rules}
    />
  )
}

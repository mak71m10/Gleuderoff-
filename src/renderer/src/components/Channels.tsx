import { useStore } from '../store'
import { Hot, PowerScreen } from './PowerScreen'
import { TrialButtons, useSheet, yearSlider, type SheetRecord } from './orcsA'

interface House { id: string; name: string; color: string; pilotId: string }
interface Passage { id: string; name: string; house: string }
interface ChannelTrial { id: string; label: string; why: string; depth: Record<string, number> }
interface ChannelRecord extends SheetRecord {
  /** глубина каждого прохода в саженях после шторма и промера (по порядку passages) */
  depth: number[]
  /** Старшина лоцманов прошлого года: при равенстве остаётся он */
  head: string
  trials?: ChannelTrial[]
}

export interface ChannelsData {
  houses: House[]
  passages: Passage[]
  /** с какой глубины проход открыт для чужого корабля */
  open: number
  /** сколько проходов нужно, чтобы риф считался открытым */
  reef: number
  records: ChannelRecord[]
  rules: string[]
}

export function soundReef(data: ChannelsData, year: number, trials: ChannelTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const passages = data.passages.map((p, i) => {
    const depth = Math.max(0, record.depth[i] + trials.reduce((s, t) => s + (t.depth[p.id] ?? 0), 0))
    return { ...p, depth, open: depth >= data.open }
  })
  const houses = data.houses.map((h) => ({ ...h, open: passages.filter((p) => p.house === h.id && p.open).length }))
  const top = Math.max(...houses.map((h) => h.open))
  const leaders = houses.filter((h) => h.open === top)
  const head = top === 0 ? null : (leaders.find((h) => h.id === record.head) ?? leaders[0]).id
  const openCount = passages.filter((p) => p.open).length
  return { passages, houses, head, openCount, wide: openCount >= data.reef }
}

export function ChannelsView({ data, onOpen }: { data: ChannelsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <ChannelSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function ChannelSheet({ data, date, onOpen }: { data: ChannelsData; date: number; onOpen: (id: string) => void }) {
  const { index, record, active, on, selected, select, change, toggle } = useSheet(data.records, date)
  const { passages, houses, head, openCount, wide } = soundReef(data, record.year, active)
  const picked = passages.find((p) => p.id === selected)
  const house = (id: string) => houses.find((h) => h.id === id)!
  const headHouse = head ? house(head) : null
  const step = 420 / passages.length

  return (
    <PowerScreen
      kind="channels"
      cls="oa oa-reef"
      title="Лоцманская карта рифа"
      ruler={headHouse ? { id: active.length ? headHouse.pilotId : record.rulerId, name: active.length ? `Дом ${headHouse.name}` : record.ruler, role: 'Старшина лоцманов' } : { name: 'Старшины нет', role: 'ни один проход не открыт' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={wide ? 'Риф открыт' : 'Риф закрыт'}
      tone={wide ? (openCount === data.reef ? 'warn' : 'ok') : 'bad'}
      stats={[
        { v: `${openCount} из ${passages.length}`, l: `проходов открыто (нужно ${data.reef})`, tone: wide ? (openCount === data.reef ? 'warn' : 'ok') : 'bad' },
        { v: Math.max(...passages.map((p) => p.depth)), l: 'саженей у самого глубокого прохода' },
        { v: data.open, l: 'саженей — ниже чужой корабль не пройдёт' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 290" role="group" aria-label="Риф с семью проходами: столбик — глубина, светлый — открытый" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <defs>
            <linearGradient id="reef-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#10303a" /><stop offset="1" stopColor="#0b1f27" /></linearGradient>
          </defs>
          <rect width="450" height="290" rx="12" fill="url(#reef-sea)" />
          <path d="M0 232Q40 222 80 232T160 232T240 232T320 232T400 232T450 232V290H0Z" fill="#3a3326" />
          {passages.map((p, i) => {
            const x = 15 + i * step + step / 2
            const h = Math.min(p.depth, 8) * 18
            const color = house(p.house).color
            return (
              <Hot key={p.id} expanded={selected === p.id} tip={`${p.name}: ${p.depth} саженей`} onClick={() => select(selected === p.id ? null : p.id)}>
                <rect x={x - 24} y="40" width="48" height="190" fill={selected === p.id ? '#ffffff12' : 'transparent'} />
                <path d={`M${x - 30} 100Q${x - 22} 84 ${x - 14} 100V140H${x - 30}ZM${x + 14} 100Q${x + 22} 84 ${x + 30} 100V140H${x + 14}Z`} fill="#6b5a3a" />
                <rect x={x - 10} y={230 - h} width="20" height={h} rx="3" fill={p.open ? color : '#4a4a4a'} opacity={p.open ? 0.95 : 0.7} />
                <path d={`M${x - 14} ${230 - Math.min(8, 3) * 18}H${x + 14}`} stroke="#ffffff55" strokeDasharray="3 3" />
                {p.open && <path d={`M${x - 8} 64l8-10l8 10h-4v14h-8v-14z`} fill="#bfe9ea" />}
                <text x={x} y="250" textAnchor="middle" fontSize="9.5" fill={color}>{p.name}</text>
                <text x={x} y="264" textAnchor="middle" fontSize="10" fontWeight="700" fill="#e6efef">{p.depth}</text>
              </Hot>
            )
          })}
          <text x="225" y="280" textAnchor="middle" fontSize="9.5" fill="#a7c5c8">пунктир — три сажени: меньше — чужой корабль сядет на грунт</text>
        </svg>
      }
      tap="Нажмите на проход: чей он и сколько в нём саженей"
      picked={picked && (
        <>
          <h4>Проход «{picked.name}»</h4>
          <p>Дом: {house(picked.house).name}. Глубина <b>{picked.depth}</b> саженей — {picked.open ? 'открыт' : 'занесён, чужой корабль не пройдёт'}.</p>
          <p>Каждый шторм уносит сажень. Дом платит промером, чтобы её вернуть.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(house(picked.house).pilotId)}>Лоцман дома →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={yearSlider(data.records, index, change)}
      trouble={{
        text: `Открытых проходов меньше ${data.reef} — «Закрытый риф»: корабли Азами уходят в чужие гавани, пошлины нет, а лоцманские дома рвут друг у друга последний проход. Дом может заиливать чужой проход, чтобы остаться Старшиной.`,
        tone: wide ? 'mute' : 'bad',
        children: <TrialButtons record={record} on={on} toggle={toggle} />,
      }}
      rules={data.rules}
    />
  )
}

import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface NoteSide { id: string; name: string; color: string; entryId: string }
interface NoteTrial {
  id: string
  label: string
  why: string
  /** сдвиг долга стороны: g — перед графом (через Вексельный дом), p — перед Палатой */
  debts?: { side: string; g?: number; p?: number }[]
  /** сдвиг собственного долга графа Палате */
  count?: number
}
interface NoteRecord {
  year: number
  date: number
  /** кресла сторон в Ночном совете, в порядке sides */
  seats: number[]
  /** [перед графом, перед Палатой] в тысячах золотых, в порядке sides */
  debts: [number, number][]
  /** долг самого графа Палате за обряды, тыс. золотых */
  count: number
  note: string
  trials?: NoteTrial[]
}

export interface BloodNoteData {
  sides: NoteSide[]
  /** сколько кресел из 36 держит совет */
  majority: number
  /** долг графа Палате, после которого его «записывают» */
  limit: number
  ruler: string
  rulerId: string
  records: NoteRecord[]
  rules: string[]
}

export type NoteOutcome = 'written' | 'chamber' | 'count' | 'dark'

/**
 * Ночь расчёта: каждая сторона голосует за того, кому должна больше (при равенстве — за графа).
 * 19 из 36 кресел держат совет. Палата с советом и долгом графа от предела — «Запись графа».
 */
export function settleNote(data: BloodNoteData, year: number, trials: NoteTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const debts: Record<string, [number, number]> = Object.fromEntries(data.sides.map((s, i) => [s.id, [...(record.debts[i] ?? [0, 0])] as [number, number]]))
  let count = record.count
  for (const t of trials) {
    count += t.count ?? 0
    for (const d of t.debts ?? []) {
      debts[d.side][0] = Math.max(0, debts[d.side][0] + (d.g ?? 0))
      debts[d.side][1] = Math.max(0, debts[d.side][1] + (d.p ?? 0))
    }
  }
  count = Math.max(0, count)
  const holder: Record<string, 'count' | 'chamber'> = {}
  let countSeats = 0
  let chamberSeats = 0
  data.sides.forEach((s, i) => {
    holder[s.id] = debts[s.id][1] > debts[s.id][0] ? 'chamber' : 'count'
    if (holder[s.id] === 'count') countSeats += record.seats[i] ?? 0
    else chamberSeats += record.seats[i] ?? 0
  })
  const outcome: NoteOutcome = chamberSeats >= data.majority ? (count >= data.limit ? 'written' : 'chamber') : countSeats >= data.majority ? 'count' : 'dark'
  return { debts, holder, countSeats, chamberSeats, count, outcome, seats: record.seats }
}

export function BloodNoteView({ data, onOpen }: { data: BloodNoteData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <BloodNoteSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const AXIS = 238
const UNIT = 12

function BloodNoteSheet({ data, date, onOpen }: { data: BloodNoteData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { debts, holder, countSeats, chamberSeats, count, outcome, seats } = settleNote(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? data.sides.find((s) => s.id === selected) : undefined
  const pickedIndex = picked ? data.sides.indexOf(picked) : -1
  const total = countSeats + chamberSeats
  const seatW = 426 / Math.max(1, total)
  const status = { written: 'Граф записан', chamber: 'Совет за Палатой', count: 'Совет за графом', dark: 'Слепая ночь' }[outcome]
  const tone = outcome === 'count' ? 'ok' : outcome === 'written' ? 'bad' : 'warn'

  return (
    <PowerScreen
      kind="bloodNote"
      cls="sy"
      title="Вексель крови и Ночь расчёта"
      ruler={{ id: data.rulerId, name: data.ruler, role: 'Граф: думает, что держит все долги' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={status}
      tone={tone}
      stats={[
        { v: `${countSeats} : ${chamberSeats}`, l: `кресел за графом и за Палатой из ${total}; совет держат ${data.majority}` },
        { v: `${count} / ${data.limit}`, l: 'долг графа Палате за обряды: на пределе его записывают', tone: count >= data.limit ? 'bad' : count >= data.limit * 0.8 ? 'warn' : undefined },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 450 312" role="group" aria-label="Долги шести сторон Ночного совета перед графом и перед Палатой и кресла, которые за ними идут" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="312" rx="12" fill="#1b1720" />
          <rect x="12" y="14" width={countSeats * seatW} height="14" rx="3" fill="#c9a45c" />
          <rect x={12 + countSeats * seatW} y="14" width={chamberSeats * seatW} height="14" rx="3" fill="#7d8da6" />
          <path d={`M${12 + data.majority * seatW}6V36`} stroke="#fff" strokeDasharray="3 3" />
          <text x="12" y="46" fontSize="9" fill="#d8c48a">граф · {countSeats}</text>
          <text x="438" y="46" textAnchor="end" fontSize="9" fill="#a8b6cc">Палата · {chamberSeats}</text>
          <path d={`M${AXIS} 56V224`} stroke="#4a4256" />
          {data.sides.map((s, i) => {
            const y = 62 + i * 28
            const [g, p] = debts[s.id]
            const toCount = holder[s.id] === 'count'
            return (
              <Hot key={s.id} expanded={selected === s.id} tip={`${s.name}: ${seats[i]} кресел, долг графу ${g}, Палате ${p}`} onClick={() => select(selected === s.id ? null : s.id)}>
                <rect x="8" y={y - 4} width="434" height="24" rx="4" fill={selected === s.id ? '#2b2433' : 'transparent'} />
                <rect x={AXIS - g * UNIT} y={y} width={Math.max(1, g * UNIT)} height="14" rx="2" fill="#c9a45c" opacity={toCount ? 1 : 0.45} />
                <rect x={AXIS} y={y} width={Math.max(1, p * UNIT)} height="14" rx="2" fill="#7d8da6" opacity={toCount ? 0.45 : 1} />
                <circle cx="20" cy={y + 7} r="5" fill={s.color} stroke="#0d0b10" />
                <text x="30" y={y + 11} fontSize="10.5" fill="#e8dfd0">{s.name}</text>
                <text x="436" y={y + 11} textAnchor="end" fontSize="10.5" fontWeight="700" fill={toCount ? '#d8c48a' : '#a8b6cc'}>{seats[i]}</text>
              </Hot>
            )
          })}
          <rect x="12" y="246" width="426" height="10" rx="5" fill="#2a2430" />
          <rect x="12" y="246" width={Math.min(1, count / data.limit) * 426} height="10" rx="5" fill={count >= data.limit ? '#e07a6a' : '#8a5a9a'} />
          <text x="225" y="276" textAnchor="middle" fontSize="10" fill="#b8a9c9">долг графа Палате: {count} из {data.limit} тысяч золотых</text>
          <text x="225" y="296" textAnchor="middle" fontSize="9" fill="#7e7390">золотая сторона — должны графу · синяя — должны Палате</text>
        </svg>
      }
      tap="Нажмите на строку: чьи долги и кому голос"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Долг графу: <b>{debts[picked.id][0]}</b> тыс., долг Палате: <b>{debts[picked.id][1]}</b> тыс. Кресел: {seats[pickedIndex]}.</p>
          <p>{holder[picked.id] === 'count' ? 'Должны графу больше или поровну — кресла голосуют за него.' : 'Палате должны больше — кресла голосуют за Книгу.'}</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>Карточка →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Ночь расчёта' }}
      trouble={{
        text: `Если Палата держит ${data.majority} кресел из 36, а долг графа ей достиг ${data.limit} тысяч, она «записывает» графа: как в 960 году Августа, только теперь он сам вписал себя в Книгу. Если никто не держит ${data.majority}, наступает слепая ночь: указы подписывает один Вексельный дом.`,
        tone: outcome === 'count' ? 'mute' : 'warn',
        children: (record.trials ?? []).map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>По Векселю крови почти каждая сторона Совета в долгу: перед графом (через Вексельный дом) и перед Немой палатой (за тихую работу).</li>
            <li>В Ночь расчёта сторона голосует за того, кому должна больше. При равенстве — за графа.</li>
            <li>Совет держит тот, за кого {data.majority} кресел из 36. Не набрал никто — слепая ночь.</li>
            <li>Сам граф должен Палате за обряды Верхнего скита: каждый «почти сработавший» обряд записывается на него.</li>
            <li>Долг графа от {data.limit} тысяч при совете за Палатой — Запись: граф уходит в скит, указы идут от имени Книги.</li>
          </ol>
          <h4>Что может игрок</h4>
          <p>Выкупить чужой вексель, закрыть долг стороны, перекупить кастеляна, потребовать от Магды сверку или прислать в скит человека, который расскажет графу, сколько он задолжал.</p>
        </>
      }
    />
  )
}

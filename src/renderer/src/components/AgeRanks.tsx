import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface RanksTrial { id: string; label: string; why: string; spears?: number; grays?: number; early?: number }
interface RanksRecord {
  year: number
  date: number
  ranks: { pups: number; hunters: number; spears: number; grays: number }
  note: string
  spearsLeader: string
  spearsLeaderId: string
  graysLeader: string
  graysLeaderId: string
  ruler: string
  rulerId: string
  trials?: RanksTrial[]
}

export interface AgeRanksData {
  need: number
  graysMin: number
  cycle: number
  records: RanksRecord[]
  rules: string[]
}

/** Посох у Копий, пока их не меньше `need` десятков (досрочно посвящённые Ловцы идут за половину); иначе у Седых, а если и их мало — ничей. */
export function weighRanks(data: AgeRanksData, year: number, trials: RanksTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const sum = (f: (t: RanksTrial) => number | undefined) => trials.reduce((s, t) => s + (f(t) ?? 0), 0)
  const early = sum((t) => t.early)
  const spears = record.ranks.spears + sum((t) => t.spears) + Math.floor(early / 2)
  const grays = record.ranks.grays + sum((t) => t.grays)
  const hunters = record.ranks.hunters - early
  const staff: 'spears' | 'grays' | 'none' = spears >= data.need ? 'spears' : grays >= data.graysMin ? 'grays' : 'none'
  return { record, spears, grays, hunters, pups: record.ranks.pups, staff }
}

export function AgeRanksView({ data, onOpen }: { data: AgeRanksData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <AgeRanksSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const NAMES = { pups: 'Щенки', hunters: 'Ловцы', spears: 'Копья', grays: 'Седые' } as const
const TEXT = {
  pups: 'Мальчишки до первого посвящения. Через восемь лет станут Ловцами.',
  hunters: 'Молодые охотники дальнего леса. Через восемь лет станут Копьями.',
  spears: 'Ряд воинов, держащий посох вождя, пока в нём не меньше сорока десятков.',
  grays: 'Те, кто отходил в Копьях. Хранят посох на запасе и судят споры.',
}

function AgeRanksSheet({ data, date, onOpen }: { data: AgeRanksData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<keyof typeof NAMES | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { spears, grays, hunters, pups, staff } = weighRanks(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const counts = { pups, hunters, spears, grays }
  const holder = staff === 'spears' ? { id: record.spearsLeaderId, name: record.spearsLeader, role: 'Старший Копий' } : staff === 'grays' ? { id: record.graysLeaderId, name: record.graysLeader, role: 'Хранитель посоха от Седых' } : { id: '', name: 'Посох ничей', role: 'Решает Дом Матерей' }
  const keys = ['pups', 'hunters', 'spears', 'grays'] as const

  return (
    <PowerScreen
      kind="ageRanks"
      cls="orb-mo"
      title="Совет Восьмилетий"
      ruler={holder}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={staff === 'spears' ? 'Посох у Копий' : staff === 'grays' ? 'Возврат посоха к Седым' : 'Посох ничей'}
      tone={staff === 'spears' ? 'ok' : staff === 'grays' ? 'warn' : 'bad'}
      stats={[
        { v: spears, l: `десятков Копий из ${data.need} нужных`, tone: spears >= data.need ? 'ok' : 'warn' },
        { v: grays, l: `десятков Седых (меньше ${data.graysMin} — посох ничей)`, tone: grays >= data.graysMin ? 'ok' : 'bad' },
        { v: `${record.year}`, l: `начало восьмилетия (цикл ${data.cycle} лет)` },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 440 270" role="group" aria-label="Четыре ряда мужчин клана: каждый квадрат — десяток; черта — сорок десятков Копий" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="440" height="270" rx="12" fill="#1e1a16" />
          {keys.map((k, c) => {
            const n = Math.max(0, counts[k])
            const x0 = 18 + c * 106
            return (
              <Hot key={k} expanded={selected === k} tip={`${NAMES[k]}: ${n} десятков`} onClick={() => select(selected === k ? null : k)}>
                <rect x={x0 - 4} y="26" width="96" height="214" rx="8" fill={staff === k ? 'rgba(232, 200, 120, .12)' : 'rgba(255,255,255,.03)'} stroke={selected === k ? '#fff' : staff === k ? '#e8c878' : '#3a342c'} strokeWidth="2" />
                {Array.from({ length: n }, (_, i) => (
                  <rect key={i} x={x0 + (i % 5) * 17} y={218 - Math.floor(i / 5) * 17} width="14" height="14" rx="2" fill={k === 'spears' ? '#d9a850' : k === 'grays' ? '#9a9a96' : k === 'hunters' ? '#7fae7a' : '#a08a6a'} opacity={k === 'hunters' && hunters < record.ranks.hunters && i >= hunters ? 0.35 : 1} />
                ))}
                <text x={x0 + 44} y="20" textAnchor="middle" fontSize="11" fontWeight="700" fill="#e8dcc0">{NAMES[k]} · {n}</text>
                {staff === k && <path d={`M${x0 + 44} 36v22M${x0 + 40} 36h8`} stroke="#ffd45a" strokeWidth="3" />}
              </Hot>
            )
          })}
          <path d={`M${18 + 2 * 106 - 4} ${218 - Math.floor((data.need - 1) / 5) * 17 - 3}h96`} stroke="#fff" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={18 + 2 * 106 + 90} y={218 - Math.floor((data.need - 1) / 5) * 17 - 6} textAnchor="end" fontSize="9" fill="#e8dcc0">{data.need}</text>
        </svg>
      }
      tap="Нажмите на ряд: кто в нём"
      picked={selected && (
        <>
          <h4>{NAMES[selected]}</h4>
          <p>{TEXT[selected]}</p>
          <p>В {record.year} г.: {Math.max(0, counts[selected])} десятков.</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Восьмилетие' }}
      trouble={{
        text: `Если Копий меньше ${data.need} десятков, посох на восемь лет возвращается Седым; если и тех меньше ${data.graysMin}, он ничей.`,
        tone: staff === 'spears' ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Каждый воин записан в ряд: Щенки, Ловцы, Копья или Седые. Раз в восемь лет все ряды сдвигаются.</li>
            <li>Посох вождя у Копий, пока их не меньше сорока десятков; досрочно посвящённые Ловцы идут за половину.</li>
            <li>Меньше сорока — посох на восемь лет возвращается к Седым.</li>
          </ol>
          <h4>Пример</h4>
          <p>В 1010 году Копий тридцать восемь десятков. Посвятите десять десятков Ловцов раньше срока — это пять, и посох перейдёт к Шагулу.</p>
          <h4>Что может игрок</h4>
          <p>Посвятить Ловцов досрочно, вернуть Седых в Копья, скрыть потери, проверить книгу десятков.</p>
        </>
      }
    />
  )
}

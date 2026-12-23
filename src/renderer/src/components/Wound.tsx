import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Polis { id: string; name: string; color: string; entryId: string; province: number; /** год, когда полис вышел из Союза */ left?: number }
interface Raid { year: number; polis: string; yards: number }
interface WoundTrial { id: string; label: string; why: string; add?: Raid[]; cut?: Raid[]; skip?: number }
interface WoundRecord {
  year: number
  date: number
  polis: string
  ruler: string
  rulerId: string
  note: string
  trials?: WoundTrial[]
}

export interface WoundData {
  polises: Polis[]
  raids: Raid[]
  threshold: number
  records: WoundRecord[]
  rules: string[]
}

/** Каждый прожитый год счёт старого пожара идёт вполовину; стратегия — у самого большого счёта не ниже порога */
export function countWounds(data: WoundData, year: number, trials: WoundTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const now = record.year + trials.reduce((sum, t) => sum + (t.skip ?? 0), 0)
  const raids = [
    ...data.raids.filter((r) => r.year <= record.year),
    ...trials.flatMap((t) => t.add ?? []),
    ...trials.flatMap((t) => (t.cut ?? []).map((c) => ({ ...c, yards: -c.yards }))),
  ]
  const rows = data.polises
    .filter((p) => !p.left || record.year < p.left)
    .map((p) => ({ id: p.id, weight: Math.floor(raids.filter((r) => r.polis === p.id).reduce((sum, r) => sum + r.yards / 2 ** (now - r.year), 0)) }))
  const top = rows
    .filter((r) => r.weight >= data.threshold)
    .sort((a, b) => b.weight - a.weight || Number(b.id === record.polis) - Number(a.id === record.polis))[0]
  return { rows, leader: top?.id ?? null, now }
}

export function WoundView({ data, onOpen }: { data: WoundData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <WoundSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const FLOOR = 214

function WoundSheet({ data, date, onOpen }: { data: WoundData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { rows, leader, now } = countWounds(data, record.year, active)
  const polis = (id: string) => data.polises.find((p) => p.id === id)!
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const step = 450 / rows.length
  const scale = 160 / Math.max(160, ...rows.map((r) => r.weight))
  const first = rows.find((r) => r.id === leader)
  const second = rows.filter((r) => r.id !== leader).sort((a, b) => b.weight - a.weight)[0]
  const ruler = !active.length && leader
    ? { id: record.rulerId, name: record.ruler, role: `Стратег Союза от полиса ${polis(leader).name}` }
    : leader
      ? { id: polis(leader).entryId, name: `Полис ${polis(leader).name}`, role: 'берёт стратегию' }
      : { id: '', name: 'Стратега нет', role: 'Мирный год' }
  const picked = selected ? rows.find((r) => r.id === selected) : undefined
  const history = picked ? data.raids.filter((r) => r.polis === picked.id && r.year <= record.year) : []

  return (
    <PowerScreen
      kind="wound"
      cls="zs"
      title="Собор полисов и бронзовые таблички ран"
      ruler={ruler}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={!leader ? 'Мирный год' : second && first && first.weight - second.weight < 20 ? 'Раны почти сравнялись' : 'Рана свежа'}
      tone={!leader ? 'bad' : second && first && first.weight - second.weight < 20 ? 'warn' : 'ok'}
      stats={[
        { v: first?.weight ?? 0, l: 'дворов в зачёте у правящего полиса' },
        { v: second?.weight ?? 0, l: second ? `у ближайшего соперника — ${polis(second.id).name}` : 'у соперника' },
        { v: data.threshold, l: 'дворов — ниже стратега нет' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 280" role="group" aria-label="Пепелища полисов: высота — счёт сгоревших дворов, остывающий вдвое за год" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="280" rx="12" fill="#1c1a1f" />
          <path d={`M8 ${FLOOR - data.threshold * scale}H442`} stroke="#9a9aac" strokeDasharray="5 5" />
          <text x="442" y={FLOOR - data.threshold * scale - 4} textAnchor="end" fontSize="9" fill="#9a9aac">порог {data.threshold}</text>
          {rows.map((row, i) => {
            const p = polis(row.id)
            const x = i * step + step / 2
            const h = Math.max(2, row.weight * scale)
            const w = Math.min(54, step - 14)
            const flame = row.weight >= data.threshold
            return (
              <Hot key={row.id} expanded={selected === row.id} tip={`${p.name}: ${row.weight} дворов в зачёте`} onClick={() => select(selected === row.id ? null : row.id)}>
                <path d={`M${x - w / 2} ${FLOOR}L${x - w / 2 + 6} ${FLOOR - h}H${x + w / 2 - 6}L${x + w / 2} ${FLOOR}Z`} fill={flame ? '#c8583a' : '#5a5560'} stroke={selected === row.id ? '#fff' : p.color} strokeWidth="2" />
                {flame && <path d={`M${x} ${FLOOR - h - 26}c11 12 12 18 0 24c-12-6-11-12 0-24z`} fill="#ffb347" />}
                <text x={x} y={FLOOR - h - (flame ? 30 : 6)} textAnchor="middle" fontSize="13" fontWeight="700" fill="#f4eee0">{row.weight}</text>
                {leader === row.id && <Seal name="crown" x={x} y={FLOOR + 30} size={18} />}
                <text x={x} y={FLOOR + 16} textAnchor="middle" fontSize="10.5" fill={p.color}>{p.name}</text>
              </Hot>
            )
          })}
          <path d={`M8 ${FLOOR}H442`} stroke="#c7a95c" strokeWidth="2" />
          <text x="225" y="270" textAnchor="middle" fontSize="10" fill="#b9c2cf">счёт на {now} г.: старый пожар идёт вполовину за каждый год</text>
        </svg>
      }
      tap="Нажмите на пепелище: какие пожары полис записал в бронзу"
      picked={picked && (
        <>
          <h4>{polis(picked.id).name}</h4>
          <p>В зачёте <b>{picked.weight}</b> дворов.</p>
          {history.length
            ? <ul>{history.map((r) => <li key={r.year}>{r.year} г.: сгорело {r.yards} дворов</li>)}</ul>
            : <p>Пожаров не записано.</p>}
          <button type="button" className="vl2-btn" onClick={() => onOpen(polis(picked.id).entryId)}>Архонт →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Год' }}
      trouble={{
        text: 'Нет свежей раны — нет стратега: общего войска не собирают и общей казны не тратят. Полису, что жаждет власти, выгоден чужой пожар… или свой.',
        tone: leader ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Эфоры считают по угольям, сколько дворов сгорело в набег.</li>
            <li>За каждый прошедший год счёт пожара делится пополам; все пожары полиса складываются.</li>
            <li>Самый большой счёт, не ниже {data.threshold} дворов, даёт архонту стратегию; при равенстве остаётся прежний.</li>
          </ol>
          <h4>Пример</h4>
          <p>1010 год: 160 дворов Дахтен-Бао сгорели в 1008-м, в зачёт идёт 40; 60 дворов Остицы горели в 1009-м, в зачёт идёт 30. Стратег — из Дахтена.</p>
          <h4>Что может игрок</h4>
          <p>Защитить полис, подсчитать дворы, купить эфора, отвести тролльий набег — или навести его на соседа.</p>
        </>
      }
    />
  )
}

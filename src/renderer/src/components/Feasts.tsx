import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

/** Покровитель, у которого есть свои дни года: один из богов Света или Святой орден */
interface FeastSide {
  key: string
  name: string
  color: string
  /** святой архиепископ стороны (id записи) и его имя */
  head: string
  headName: string
  /** чем сторона живёт в дни своего праздника */
  alms: string
}
interface FeastTrial { id: string; label: string; why: string; shift: Record<string, number> }
interface FeastRecord {
  year: number
  date: number
  /** предложенные папой дни по сторонам, сумма — 500 */
  days: Record<string, number>
  /** места сторон в Совете в этот год */
  seats: Record<string, number>
  ruler: string
  rulerId: string
  note: string
  trials?: FeastTrial[]
}
export interface FeastsData {
  /** меньше этого — «Безмолвный алтарь» */
  min: number
  /** больше этого — раздел не голосуют */
  max: number
  /** потеря стольких дней и больше — сторона голосует против */
  loss: number
  sides: FeastSide[]
  records: FeastRecord[]
  rules: string[]
}

/**
 * Один Раздел дней. Святцы действуют те, что утверждены последними; предложенные дни сравниваются с ними.
 * Против голосует сторона, которая теряет `loss` дней и больше, и та, что опустилась ниже `min`; больше `max` у одной стороны — раздел недействителен.
 */
export function weighFeasts(data: FeastsData, index: number, shift: Record<string, number> = {}) {
  const sequence: { days: Record<string, number>; passed: boolean }[] = []
  for (let i = 0; i <= index; i += 1) {
    const base = data.records[i].days
    const days = i === index ? Object.fromEntries(Object.keys(base).map((k) => [k, base[k] + (shift[k] ?? 0)])) : base
    const prev = sequence.slice(0, i).filter((r) => r.passed).at(-1)?.days
    const total = Object.values(data.records[i].seats).reduce((s, v) => s + v, 0)
    const over = Object.values(days).some((v) => v > data.max)
    const against = data.sides.filter((s) => days[s.key] < data.min || (prev && prev[s.key] - days[s.key] >= data.loss))
    const yes = total - against.reduce((s, a) => s + (data.records[i].seats[a.key] ?? 0), 0)
    const need = Math.ceil((total * 2) / 3)
    sequence.push({ days, passed: !over && (!prev || yes >= need) })
  }
  const record = data.records[index]
  const now = sequence[index]
  const prevPassed = sequence.slice(0, index).filter((r) => r.passed).at(-1)?.days
  const total = Object.values(record.seats).reduce((s, v) => s + v, 0)
  const over = data.sides.filter((s) => now.days[s.key] > data.max)
  const against = data.sides.filter((s) => now.days[s.key] < data.min || (prevPassed && prevPassed[s.key] - now.days[s.key] >= data.loss))
  const yes = total - against.reduce((s, a) => s + (record.seats[a.key] ?? 0), 0)
  const need = Math.ceil((total * 2) / 3)
  const inForce = now.passed ? now.days : prevPassed ?? now.days
  const silent = data.sides.filter((s) => inForce[s.key] < data.min)
  const state: 'passed' | 'council' | 'over' = over.length ? 'over' : now.passed ? 'passed' : 'council'
  return { days: now.days, prev: prevPassed, passed: now.passed, state, over, against, yes, need, total, silent, inForce }
}

export function FeastsView({ data, onOpen }: { data: FeastsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <FeastsWheel key={date} data={data} date={date} onOpen={onOpen} />
}

const TAU = Math.PI * 2
const polar = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + r * Math.sin(a), cy - r * Math.cos(a)]
const sector = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string => {
  const [x0, y0] = polar(cx, cy, r1, a0)
  const [x1, y1] = polar(cx, cy, r1, a1)
  const [x2, y2] = polar(cx, cy, r0, a1)
  const [x3, y3] = polar(cx, cy, r0, a0)
  const large = a1 - a0 > Math.PI ? 1 : 0
  return `M${x0} ${y0}A${r1} ${r1} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${large} 0 ${x3} ${y3}Z`
}

function FeastsWheel({ data, date, onOpen }: { data: FeastsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const shift: Record<string, number> = {}
  for (const t of active) for (const [k, v] of Object.entries(t.shift)) shift[k] = (shift[k] ?? 0) + v
  const w = weighFeasts(data, index, shift)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const word = w.state === 'over' ? 'Год одного бога' : w.passed ? (w.silent.length ? 'Святцы приняты, алтарь молчит' : 'Святцы утверждены') : 'Совет отверг святцы'
  const tone = w.state === 'over' ? 'bad' : w.passed ? (w.silent.length ? 'warn' : 'ok') : 'bad'
  const pick = data.sides.find((s) => s.key === selected)
  // колесо: пять месяцев по сто дней, поверх — дни сторон подряд
  let start = 0
  const arcs = data.sides.map((s) => {
    const n = w.days[s.key] ?? 0
    const a0 = (start / 500) * TAU
    start += n
    return { s, n, a0, a1: (start / 500) * TAU }
  })
  const holder = w.passed
    ? { id: record.rulerId, name: record.ruler, role: 'Святой отец' }
    : { id: '', name: 'Совет святых архиепископов', role: 'Святцы остаются прежними' }

  return (
    <PowerScreen
      kind="feasts"
      cls="fs"
      title="Святцы Сантареи и Раздел дней"
      ruler={holder}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={word}
      tone={tone}
      stats={[
        { v: `${w.yes} из ${w.total}`, l: `голосов «за», нужно ${w.need}`, tone: w.yes >= w.need ? 'ok' : 'bad' },
        { v: w.against.length, l: 'сторон против', tone: w.against.length ? 'warn' : 'ok' },
        { v: w.silent.length, l: 'молчащих алтарей', tone: w.silent.length ? 'bad' : 'ok' },
      ]}
      min={420}
      picture={
        <svg viewBox="0 0 440 360" role="group" aria-label="Колесо года на пятьсот дней: дни каждого бога Света отдельным цветом" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="440" height="360" rx="12" fill="#1c1d24" />
          {arcs.map(({ s, n, a0, a1 }) => (
            <Hot key={s.key} expanded={selected === s.key} tip={`${s.name}: ${n} дней`} onClick={() => select(selected === s.key ? null : s.key)}>
              <path d={sector(220, 185, 78, 150, a0 + 0.004, a1 - 0.004)} fill={s.color} opacity={w.inForce[s.key] < data.min ? 0.35 : 0.92} stroke={selected === s.key ? '#fff' : '#101116'} strokeWidth={selected === s.key ? 3 : 1} />
              {n >= 28 && (() => { const [x, y] = polar(220, 185, 114, (a0 + a1) / 2); return <text x={x} y={y + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#14151a">{n}</text> })()}
            </Hot>
          ))}
          {[0, 1, 2, 3, 4].map((m) => {
            const [x0, y0] = polar(220, 185, 150, (m / 5) * TAU)
            const [x1, y1] = polar(220, 185, 160, (m / 5) * TAU)
            const [tx, ty] = polar(220, 185, 172, ((m + 0.5) / 5) * TAU)
            return (
              <g key={m}>
                <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#e8e0c8" strokeWidth="1.5" />
                <text x={tx} y={ty + 3} textAnchor="middle" fontSize="9" fill="#a9a493">месяц {m + 1}</text>
              </g>
            )
          })}
          <circle cx="220" cy="185" r="70" fill="#14151a" stroke="#3a3b46" />
          <text x="220" y="176" textAnchor="middle" fontSize="12" fill="#c9a45c">Святцы</text>
          <text x="220" y="196" textAnchor="middle" fontSize="20" fontWeight="700" fill="#f4eee0">{record.year}</text>
          <text x="220" y="213" textAnchor="middle" fontSize="10" fill={w.passed ? '#9fd0ab' : '#e0a090'}>{w.passed ? 'утверждены' : 'отвергнуты'}</text>
          {data.sides.map((s, i) => (
            <g key={s.key} transform={`translate(${12 + (i % 2) * 88} ${300 + Math.floor(i / 2) * 14})`}>
              <rect width="9" height="9" rx="2" fill={s.color} />
              <text x="13" y="8" fontSize="9" fill="#c9c6bb">{s.name.split(' ')[0]} {w.days[s.key]}</text>
            </g>
          ))}
        </svg>
      }
      tap="Нажмите на сектор: чей день, сколько дней, кто против"
      picked={pick && (
        <>
          <h4>{pick.name}</h4>
          <p>{pick.alms}</p>
          <p>В {record.year} г.: {w.days[pick.key]} дней{w.prev ? ` (было ${w.prev[pick.key]})` : ''}; мест в Совете — {record.seats[pick.key] ?? 0}.
            {w.against.some((s) => s.key === pick.key) ? ' Голосует против.' : ' Голосует за.'}</p>
          {pick.head && <p><button type="button" className="vl2-btn" onClick={() => onOpen(pick.head)}>{pick.headName}</button></p>}
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Раздел дней' }}
      trouble={{
        text: `Меньше ${data.min} дней — алтарь молчит и его архиепископ не голосует на конклаве. Больше ${data.max} — раздел недействителен.`,
        tone: w.passed && !w.silent.length ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Год — 500 дней, и каждый день отдан одному из восьми покровителей: пожертвования в его день идут его храмам.</li>
            <li>Раз в пять лет папа вносит новый раздел дней, Совет отвечает «да» или «нет»: нужны две трети мест.</li>
            <li>Сторона, которая теряет {data.loss} дней и больше или падает ниже {data.min}, голосует против. Отвергнут — действуют прежние святцы.</li>
          </ol>
          <h4>Пример</h4>
          <p>В 1010 году папа дал Саду Аматерасу только 30 дней, а Пламени отнял 15: против шесть и три места из сорока двух, раздел всё равно проходит. Но Сад теперь молчит — и на будущем конклаве его архиепископ не голосует.</p>
          <h4>Что может игрок</h4>
          <p>Двигать дни кнопками «что если», покупать голоса, искать, кто правит святцами, — и считать архиепископов до конклава.</p>
        </>
      }
    />
  )
}

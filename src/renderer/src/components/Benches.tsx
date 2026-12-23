import { Seal } from './Herald'
import { useStore } from '../store'
import { Hot, PowerScreen } from './PowerScreen'
import { clamp, TrialButtons, useSheet, yearSlider, type SheetRecord } from './orcsA'

interface Kin { id: string; name: string; color: string; benches: number; entryId: string }
interface BenchTrial { id: string; label: string; why: string; fill: Record<string, number> }
interface BenchRecord extends SheetRecord {
  /** занятых и пустых лавок у каждого рода (по порядку kins); завешенные — остаток до benches */
  filled: number[]
  empty: number[]
  /** из пустых — те, что стоят уже третий год */
  late: number[]
  /** кто был Хозяином Ложи (при равенстве остаётся он) */
  host: string
  trials?: BenchTrial[]
}

export interface BenchesData {
  kins: Kin[]
  /** сколько занятых лавок нужно, чтобы Ложа заседала */
  sit: number
  records: BenchRecord[]
  rules: string[]
}

export function countBenches(data: BenchesData, year: number, trials: BenchTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const rows = data.kins.map((kin, i) => {
    const move = trials.reduce((s, t) => s + (t.fill[kin.id] ?? 0), 0)
    const filled = clamp(record.filled[i] + move, 0, record.filled[i] + record.empty[i])
    const empty = record.filled[i] + record.empty[i] - filled
    return { ...kin, filled, empty, covered: kin.benches - record.filled[i] - record.empty[i], late: Math.min(record.late[i], empty) }
  })
  const total = rows.reduce((s, r) => s + r.filled, 0)
  const top = Math.max(...rows.map((r) => r.filled))
  const leaders = rows.filter((r) => r.filled === top)
  const host = (leaders.find((r) => r.id === record.host) ?? leaders[0]).id
  return { rows, total, host, sits: total >= data.sit }
}

export function BenchesView({ data, onOpen }: { data: BenchesData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <BenchSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const CELL = 22

function BenchSheet({ data, date, onOpen }: { data: BenchesData; date: number; onOpen: (id: string) => void }) {
  const { index, record, active, on, selected, select, change, toggle } = useSheet(data.records, date)
  const { rows, total, host, sits } = countBenches(data, record.year, active)
  const picked = rows.find((r) => r.id === selected)
  const hostKin = rows.find((r) => r.id === host)!
  const all = rows.reduce((s, r) => s + r.benches, 0)
  const empties = rows.reduce((s, r) => s + r.empty, 0)

  return (
    <PowerScreen
      kind="benches"
      cls="oa oa-bench"
      title="Большая Ложа Таргуз-Рука"
      ruler={sits ? { id: active.length ? hostKin.entryId : record.rulerId, name: active.length ? `Род ${hostKin.name}` : record.ruler, role: 'Хозяин Ложи' } : { name: 'Тёмная Ложа', role: 'Хозяина нет' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={sits ? 'Ложа заседает' : 'Тёмная Ложа'}
      tone={sits ? (total - data.sit < 4 ? 'warn' : 'ok') : 'bad'}
      stats={[
        { v: `${total} из ${all}`, l: `лавок занято (нужно ${data.sit})`, tone: sits ? (total - data.sit < 4 ? 'warn' : 'ok') : 'bad' },
        { v: empties, l: 'пустых лавок ждут нового имени' },
        { v: rows.reduce((s, r) => s + r.late, 0), l: 'из них — на последнем году, потом завесят', tone: rows.some((r) => r.late) ? 'warn' : 'mute' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 290" role="group" aria-label="Лавки Большой Ложи по родам: закрашенная занята, пустая — рамка, завешенная — тёмная" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="290" rx="12" fill="#1d1a15" />
          {rows.map((row, i) => {
            const y = 18 + i * 43
            return (
              <Hot key={row.id} expanded={selected === row.id} tip={`${row.name}: ${row.filled} занято из ${row.benches}`} onClick={() => select(selected === row.id ? null : row.id)}>
                <rect x="6" y={y - 6} width="438" height="38" rx="6" fill={selected === row.id ? '#2b2620' : 'transparent'} stroke={host === row.id && sits ? '#ffd45a' : 'transparent'} />
                <text x="12" y={y + 15} fontSize="10.5" fontWeight="700" fill={row.color}>{row.name}</text>
                {Array.from({ length: row.benches }, (_, k) => {
                  const state = k < row.filled ? 'f' : k < row.filled + row.empty ? 'e' : 'c'
                  return <rect key={k} x={104 + k * (CELL + 3)} y={y} width={CELL} height="22" rx="3" fill={state === 'f' ? row.color : state === 'c' ? '#14120f' : 'none'} stroke={state === 'e' ? '#8d8576' : state === 'c' ? '#47403a' : '#1d1a15'} strokeDasharray={state === 'e' ? '3 3' : undefined} />
                })}
                {host === row.id && sits && <Seal name="crown" x={433.5} y={y + 11} size={15} />}
              </Hot>
            )
          })}
          <text x="225" y="283" textAnchor="middle" fontSize="10" fill="#b9b1a4">закрашена — занята · рамка — пуста · тёмная — завешена навсегда</text>
        </svg>
      }
      tap="Нажмите на ряд рода: сколько лавок занято, сколько пустует"
      picked={picked && (
        <>
          <h4>Род {picked.name}</h4>
          <p>Лавок: {picked.benches}. Занято <b>{picked.filled}</b>, пусто {picked.empty}{picked.late ? ` (на последнем году — ${picked.late})` : ''}, завешено {picked.covered}.</p>
          <p>Пустую лавку занимают новорождённым или приёмышем. Не заняли за три года — завешивают навсегда.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>Старшая рода →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={yearSlider(data.records, index, change)}
      trouble={{
        text: `Занятых лавок меньше ${data.sit} из ${all} — «Тёмная Ложа»: слово предков не слышно, суд и обряды переходят к жрецам Таргуз-Рука. Мор убивает быстрее, чем рождаются дети, а приёмыши — это война или чужая беда.`,
        tone: sits ? 'mute' : 'bad',
        children: <TrialButtons record={record} on={on} toggle={toggle} />,
      }}
      rules={data.rules}
    />
  )
}

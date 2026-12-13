import { useStore } from '../store'
import { Hot, PowerScreen } from './PowerScreen'
import { TrialButtons, useSheet, yearSlider, type SheetRecord } from './orcsA'

interface Camp { id: string; name: string; color: string; elderId: string; clauses: string[] }
interface CovenantTrial { id: string; label: string; why: string; cuts: Record<string, number> }
interface CovenantRecord extends SheetRecord {
  /** зарубок на столбе каждой стоянки за год (по порядку camps) */
  cuts: number[]
  trials?: CovenantTrial[]
}

export interface CovenantData {
  camps: Camp[]
  /** сколько зарубок за год делают стоянку «против» */
  against: number
  /** сколько стоянок «против» показывают вождю дорогу */
  out: number
  records: CovenantRecord[]
  rules: string[]
}

export function readCovenant(data: CovenantData, year: number, trials: CovenantTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const rows = data.camps.map((camp, i) => {
    const cuts = Math.max(0, record.cuts[i] + trials.reduce((s, t) => s + (t.cuts[camp.id] ?? 0), 0))
    return { ...camp, cuts, against: cuts >= data.against }
  })
  const against = rows.filter((r) => r.against).length
  return { rows, against, pathClear: against >= data.out }
}

export function CovenantView({ data, onOpen }: { data: CovenantData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <CovenantSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function CovenantSheet({ data, date, onOpen }: { data: CovenantData; date: number; onOpen: (id: string) => void }) {
  const { index, record, active, on, selected, select, change, toggle } = useSheet(data.records, date)
  const { rows, against, pathClear } = readCovenant(data, record.year, active)
  const picked = rows.find((r) => r.id === selected)
  const step = 450 / rows.length

  return (
    <PowerScreen
      kind="covenant"
      cls="oa oa-cov"
      title="Ряд шести стоянок"
      ruler={pathClear ? { id: record.rulerId, name: record.ruler, role: 'нанятый вождь — ему показывают дорогу' } : { id: record.rulerId, name: record.ruler, role: 'нанятый вождь' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={pathClear ? 'Путь чист' : against >= data.out - 1 ? 'Ряд трещит' : 'Ряд держит'}
      tone={pathClear ? 'bad' : against >= data.out - 1 ? 'warn' : 'ok'}
      stats={[
        { v: `${against} из ${rows.length}`, l: `стоянок против (${data.out} — «Путь чист»)`, tone: pathClear ? 'bad' : against >= data.out - 1 ? 'warn' : 'ok' },
        { v: rows.reduce((s, r) => s + r.cuts, 0), l: 'зарубок на столбах за год' },
        { v: data.against, l: 'зарубки на одном столбе — стоянка против' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 290" role="group" aria-label="Шесть столбов стоянок: зарубка — нарушенное условие ряда" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="290" rx="12" fill="#1c1a16" />
          <path d="M8 232H442" stroke="#6b5a3e" strokeWidth="3" />
          {rows.map((row, i) => {
            const x = i * step + step / 2
            return (
              <Hot key={row.id} expanded={selected === row.id} tip={`${row.name}: ${row.cuts} зарубок${row.against ? ', стоянка против' : ''}`} onClick={() => select(selected === row.id ? null : row.id)}>
                <rect x={x - 17} y="52" width="34" height="180" rx="5" fill="#4a3a28" stroke={selected === row.id ? '#fff' : row.against ? '#e0604a' : row.color} strokeWidth="2" />
                <path d={`M${x - 17} 52L${x} 38L${x + 17} 52`} fill={row.against ? '#7a3328' : row.color} />
                {Array.from({ length: Math.min(row.cuts, 9) }, (_, k) => (
                  <path key={k} d={`M${x - 13} ${70 + k * 17}L${x + 13} ${76 + k * 17}`} stroke={row.against ? '#ff8a70' : '#e8d9ad'} strokeWidth="3" strokeLinecap="round" />
                ))}
                <text x={x} y="252" textAnchor="middle" fontSize="10.5" fill={row.against ? '#ff9a85' : row.color}>{row.name}</text>
                <text x={x} y="266" textAnchor="middle" fontSize="10" fill="#cfc7b8">{row.cuts}</text>
              </Hot>
            )
          })}
          <text x="225" y="22" textAnchor="middle" fontSize="12" fontWeight="700" fill={pathClear ? '#ff8a70' : '#e8d9ad'}>{pathClear ? '— ПУТЬ ЧИСТ —' : 'ряд на шести столбах'}</text>
        </svg>
      }
      tap="Нажмите на столб: условия стоянки и что вождь нарушил"
      picked={picked && (
        <>
          <h4>Стоянка {picked.name}</h4>
          <p>Зарубок за год: <b>{picked.cuts}</b>. {picked.against ? 'Стоянка против вождя.' : 'Терпит.'}</p>
          <ul>{picked.clauses.map((c) => <li key={c}>{c}</li>)}</ul>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.elderId)}>Старшая стоянки →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={yearSlider(data.records, index, change)}
      trouble={{
        text: `Если ${data.out} стоянок из ${rows.length} насчитают по ${data.against} зарубки, вождю показывают дорогу: Сход шести стоянок нанимает другого. Выкуп ряда стоит зубов, а переписанное условие обязывает вождя ещё крепче.`,
        tone: pathClear ? 'bad' : 'mute',
        children: <TrialButtons record={record} on={on} toggle={toggle} />,
      }}
      rules={data.rules}
    />
  )
}

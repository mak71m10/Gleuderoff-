import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface PrintLane {
  id: string
  name: string
  judgeId: string
  judge: string
  seat: string
  decree: string
  local: string
}

interface PrintCase {
  lane: string
  age: number
  returnDay: number | null
}

interface PrintRecord {
  year: number
  date: number
  keeper: string
  keeperId: string
  term: number
  note: string
  cases: PrintCase[]
  trial?: { lane: string; returnDay: number }
}

export interface ReversePrintData {
  lanes: PrintLane[]
  records: PrintRecord[]
  rules: string[]
}

const states = {
  decree: { label: 'Двор', detail: 'Временный указ', ink: '#f4c38c', paper: '#515045' },
  local: { label: 'Суд', detail: 'Обычный порядок', ink: '#a8ddc8', paper: '#314b49' },
  custody: { label: 'Опека', detail: 'Хранение и возврат', ink: '#ffac9e', paper: '#5d3c3e' },
} as const

export function evaluateReversePrint(record: PrintRecord, trial = false) {
  const proof = trial ? record.trial : undefined
  return record.cases.map((row) => {
    const returnDay = proof?.lane === row.lane ? proof.returnDay : row.returnDay
    const status = row.age < record.term ? 'decree'
      : returnDay !== null && returnDay <= row.age ? 'local'
      : 'custody'
    return { ...row, returnDay, status } as const
  })
}

export function ReversePrintView({ data, onOpen }: { data: ReversePrintData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <PrintArchive key={date} data={data} date={date} onOpen={onOpen} />
}

function PrintArchive({ data, date, onOpen }: { data: ReversePrintData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => record.date <= date ? i : latest, 0))
  const [selectedId, select] = useState<string | null>(null)
  const [trial, setTrial] = useState(false)
  const record = data.records[index]
  const cases = evaluateReversePrint(record, trial)
  const active = cases.filter(({ status }) => status === 'decree').length
  const underCustody = cases.filter(({ status }) => status === 'custody').length
  const selected = cases.find(({ lane }) => lane === selectedId)
  const lane = data.lanes.find(({ id }) => id === selectedId)
  const trialLane = data.lanes.find(({ id }) => id === record.trial?.lane)
  const hasNamedJudge = record.year >= 1010
  const changeRecord = (next: number) => {
    setIndex(next)
    select(null)
    setTrial(false)
  }

  return (
    <PowerScreen
      kind="reversePrint"
      cls="dq"
      title="Двор двусторонней печати"
      ruler={{ id: record.keeperId, name: record.keeper, role: active ? 'Хранитель печати' : 'Хранит доски' }}
      onOpen={onOpen}
      why={trial && trialLane ? `Суд принял архивный оборот. ${trialLane.name} возвращается к обычному порядку.` : record.note}
      status={underCustody ? 'Пустой оборот' : active ? 'Временные указы действуют' : 'Дела возвращены судам'}
      tone={underCustody ? 'warn' : 'ok'}
      stats={[
        { v: record.term, l: 'предельный срок, дней' },
        { v: active, l: 'действующих указов' },
        { v: underCustody, l: 'дел под опекой', tone: underCustody ? 'warn' : 'mute' },
      ]}
      wide
      min={0}
      picture={
        <svg viewBox="0 0 450 246" role="group" aria-label="Лицо и оборот резных досок трёх книг" style={{ display: 'block', width: '100%', maxHeight: 395 }}>
          <rect width="450" height="246" rx="12" fill="#22282d" />
          <g fill="#e1cfb5" fontSize="15" fontWeight="600">
            <text x="20" y="28">Книга</text>
            <text x="111" y="28">Лицевая сторона</text>
            <text x="253" y="28">Оборот</text>
            <text x="363" y="28">Власть</text>
          </g>
          {data.lanes.map((item, i) => {
            const row = cases.find(({ lane }) => lane === item.id)
            if (!row) return null
            const state = states[row.status]
            const y = 41 + i * 66
            const accepted = row.returnDay !== null && row.returnDay <= row.age
            const position = Math.min(row.age / record.term, 1)
            return (
              <Hot key={item.id} expanded={selectedId === item.id} tip={`${item.name}. День ${row.age}. ${state.detail}`}
                onClick={() => select(selectedId === item.id ? null : item.id)}>
                <rect x="10" y={y} width="430" height="57" rx="6" fill="transparent" stroke={selectedId === item.id ? state.ink : '#605e59'} />
                <path d={`M99 ${y + 18}H347v22H99Z`} fill="#413d33" />
                <path d={`M107 ${y + 5}h115l9 8v34l-8 5H107l4-16-4-16Z`} fill="#755343" stroke="#b28865" />
                <path d={`M238 ${y + 5}h78l11 8v33l-8 6h-81l4-16-4-16Z`} fill={accepted ? '#345b53' : '#514347'} stroke={accepted ? '#88a897' : '#8b767b'} />
                <path d={`M123 ${y + 11}q32 5 61 0m-48 38q25-6 55 0m61-38q20 5 45 0m-42 38q24-6 52 0`} fill="none" stroke="#ead9b7" opacity=".25" />
                <path d={`M345 ${y + 11}h82v36h-82l-5-6V${y + 17}Z`} fill={state.paper} stroke={state.ink} />
                <g fill="#f3e8d2" fontSize="17">
                  <text x="20" y={y + 35} fontWeight="700">{item.name}</text>
                  <text x="127" y={y + 29}>{row.age} / {record.term}</text>
                  <text x="283" y={y + 35} textAnchor="middle">{accepted ? 'Принят' : 'Ждут'}</text>
                  <text x="385" y={y + 35} textAnchor="middle" fill={state.ink} fontWeight="700">{state.label}</text>
                </g>
                <path d={`M120 ${y + 38}H208`} stroke="#bcae98" strokeWidth="2" opacity=".45" />
                <path d={`M120 ${y + 38}h${88 * position}`} stroke={state.ink} strokeWidth="3" />
                <path d={`M208 ${y + 32}v12`} stroke="#f3e8d2" strokeWidth="2" />
              </Hot>
            )
          })}
        </svg>
      }
      tap="Выберите доску, чтобы прочитать её стороны"
      picked={selected && lane && (
        <>
          <h4>{lane.name} · {lane.seat}</h4>
          <p><b>Лицевая сторона.</b> {lane.decree}</p>
          <p><b>Оборот.</b> {lane.local}</p>
          <p><b>{states[selected.status].detail}.</b>{' '}
            {selected.status === 'decree' ? `Двор сохраняет полномочие до начала дня ${record.term}.`
              : selected.status === 'custody' ? 'Суд охраняет имущество и возвращает доказанные залоги.'
              : `Оборот принят в день ${selected.returnDay}. Суд ведёт дело в обычном порядке.`}
          </p>
          {hasNamedJudge && selected.status !== 'decree' && (
            <button type="button" className="vl2-btn" onClick={() => onOpen(lane.judgeId)}>{lane.judge} →</button>
          )}
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: changeRecord,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Год печати' }}
      trouble={{
        text: 'С началом дня окончания временный сбор прекращается. Пока оборот не принят, суд хранит имущество и возвращает залоги. Новый указ в этой книге ждёт приёмки.',
        tone: underCustody ? 'warn' : 'mute',
        children: record.trial && (
          <TrialToggle label="Предъявить архивную пробу" context={trialLane?.name} pressed={trial} onClick={() => setTrial((value) => !value)} />
        ),
      }}
      record={{
        title: 'Книга возвратов',
        body: <ul>{cases.map((row) => {
          const item = data.lanes.find(({ id }) => id === row.lane)
          return <li key={row.lane}><b>{item?.name}</b> · {states[row.status].detail}
            {row.status !== 'decree' && hasNamedJudge && item ? ` · ${item.judge}` : ''}
          </li>
        })}</ul>,
      }}
      rules={data.rules}
    />
  )
}

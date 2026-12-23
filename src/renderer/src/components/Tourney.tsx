import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

type Round = 'w' | 'c' | 'd'
interface TourneyCandidate { key: string; name: string; stand: string; blood: boolean; age: number; w: number; c: number; d: number; entryId?: string }
interface TourneyTrial { id: string; label: string; why: string; cand: string; round: Round; delta: number }
interface TourneyRecord {
  year: number
  date: number
  kind: 'inherit' | 'tourney' | 'forecast'
  note: string
  ruler?: string
  rulerId?: string
  candidates: TourneyCandidate[]
  trials?: TourneyTrial[]
}

export interface TourneyData {
  adult: number
  threshold: number
  max: number
  rounds: { key: Round; name: string; place: string; note: string }[]
  records: TourneyRecord[]
  rules: string[]
}

/** Наследник по крови принимает власть без боя, если ему не меньше adult лет и сумма трёх кругов не меньше threshold; иначе турнир: больше очков, при равенстве — сильнее в поединке, потом старше. */
export function weighTourney(data: TourneyData, year: number, trials: TourneyTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const clamp = (n: number) => Math.min(data.max, Math.max(0, n))
  const rows = record.candidates.map((c) => {
    const next = { ...c }
    for (const t of trials) if (t.cand === c.key) next[t.round] = clamp(next[t.round] + t.delta)
    return { ...next, total: next.w + next.c + next.d }
  })
  const heir = rows.find((r) => r.blood && r.age >= data.adult && r.total >= data.threshold)
  const order = [...rows].sort((a, b) => b.total - a.total || b.d - a.d || b.age - a.age)
  const mode: 'heir' | 'tourney' = heir ? 'heir' : 'tourney'
  return { record, rows: order, mode, winner: heir ?? order[0], heir: rows.find((r) => r.blood) }
}

export function TourneyView({ data, onOpen }: { data: TourneyData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <TourneySheet key={date} data={data} date={date} onOpen={onOpen} />
}

const COLOR = { w: '#c9564a', c: '#d6a24a', d: '#6aa0d0' }
const STEP = 8
const X0 = 118

function TourneySheet({ data, date, onOpen }: { data: TourneyData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { rows, mode, winner, heir } = weighTourney(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const chosen = rows.find((r) => r.key === selected)
  const status = mode === 'heir' ? 'Наследник принимает власть' : 'Решает турнир'

  return (
    <PowerScreen
      kind="tourney"
      cls="orb-ar"
      title="Турнир наследия"
      ruler={{ id: winner.entryId ?? '', name: winner.name, role: mode === 'heir' ? 'Наследник, прошедший три круга' : 'Победитель турнира' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={status}
      tone={mode === 'heir' ? 'ok' : 'warn'}
      stats={[
        { v: heir ? heir.total : '—', l: `очки наследника (нужно ${data.threshold})`, tone: heir && heir.age >= data.adult && heir.total >= data.threshold ? 'ok' : 'warn' },
        { v: winner.total, l: 'очки победителя' },
        { v: rows.length, l: 'претендентов' },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 450 230" role="group" aria-label="Очки претендентов в трёх кругах: борьба, ноша, поединок" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="450" height="230" rx="12" fill="#201a18" />
          <line x1={X0 + data.threshold * STEP} y1="18" x2={X0 + data.threshold * STEP} y2="176" stroke="#d9b84a" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x={X0 + data.threshold * STEP} y="14" textAnchor="middle" fontSize="9" fill="#d9b84a">{data.threshold}</text>
          {rows.map((r, i) => {
            const y = 28 + i * 46
            let x = X0
            return (
              <Hot key={r.key} expanded={selected === r.key} tip={`${r.name}: ${r.total} очков`} onClick={() => select(selected === r.key ? null : r.key)}>
                <rect x="6" y={y - 8} width="438" height="38" rx="6" fill={selected === r.key ? '#3a302c' : 'transparent'} />
                {r.blood && <Seal name="diamond" x={15} y={y + 4} size={10} />}<text x={r.blood ? 23 : 12} y={y + 8} fontSize="12" fontWeight="800" fill="#f0e6d0">{r.name}</text>
                <text x="12" y={y + 22} fontSize="9" fill="#a89e90">{r.stand} · {r.age} л.</text>
                {(['w', 'c', 'd'] as const).map((k) => {
                  const width = r[k] * STEP
                  const seg = <rect key={k} x={x} y={y - 2} width={width} height="22" fill={COLOR[k]} opacity={r === winner ? 1 : 0.65} stroke="#201a18" strokeWidth="1" />
                  x += width
                  return seg
                })}
                <text x={x + 8} y={y + 14} fontSize="12" fontWeight="800" fill="#fff">{r.total}</text>
                {r === winner && <Seal name="crown" x={420} y={y + 8} size={16} />}
              </Hot>
            )
          })}
          {data.rounds.map((round, i) => (
            <g key={round.key}>
              <rect x={X0 + i * 100} y="196" width="10" height="10" fill={COLOR[round.key]} />
              <text x={X0 + i * 100 + 15} y="205" fontSize="10" fill="#c8bca8">{round.name} · {round.place}</text>
            </g>
          ))}
          <Seal name="diamond" x={15} y={218} size={10} /><text x="23" y="222" fontSize="9" fill="#8a7e70">— родич вождя; золотая черта — порог наследника</text>
        </svg>
      }
      tap="Нажмите на претендента: кто он, откуда и как прошёл круги"
      picked={chosen && (
        <>
          <h4>{chosen.name}</h4>
          <p>{chosen.stand}, {chosen.age} л.{chosen.blood ? ' Наследник по крови.' : ''}</p>
          <p>Борьба {chosen.w}, ноша {chosen.c}, поединок {chosen.d}: всего {chosen.total}.</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: record.kind === 'forecast' ? 'Если вождь падёт' : 'Смена вождя' }}
      trouble={{
        text: `Наследник младше ${data.adult} лет или набрал меньше ${data.threshold} очков — власть уходит турниру, и побеждает тот, у кого очков больше.`,
        tone: mode === 'heir' ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Три круга по десять очков: борьба у алтаря Мок'Ран, ноша руды от Сев'Ран, поединок на башнях Верп'Ран.</li>
            <li>Наследник по крови принимает власть, если ему не меньше шестнадцати лет и он набрал не меньше шестнадцати очков.</li>
            <li>Иначе вождя выбирает турнир: больше очков — побеждает; при равенстве решает поединок, затем возраст.</li>
          </ol>
          <h4>Пример</h4>
          <p>В 1010 году у Брогара 18 очков: он принимает власть, хотя Севра набрала 23 и Дразк 22. Отказ в благословении снимает три очка — и вождём станет Севра.</p>
          <h4>Что может игрок</h4>
          <p>Благословлять или отказывать, подкупать судей, готовить претендентов к кругам. В игре можно проверить судей поединка.</p>
        </>
      }
    />
  )
}

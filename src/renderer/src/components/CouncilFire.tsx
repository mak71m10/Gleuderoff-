import { useStore } from '../store'
import { Hot, PowerScreen } from './PowerScreen'
import { clamp, TrialButtons, useSheet, yearSlider, type SheetRecord } from './orcsA'

interface Log { id: string; name: string; color: string; keeperId: string }
interface FireTrial { id: string; label: string; why: string; delta: Record<string, number> }
interface FireRecord extends SheetRecord {
  /** сколько ладоней осталось у каждого полена (по порядку logs) после года споров */
  burn: number[]
  trials?: FireTrial[]
}

export interface CouncilFireData {
  logs: Log[]
  /** с какой длины полено считается горящим */
  lit: number
  /** сколько горящих поленьев нужно Хозяину */
  need: number
  max: number
  records: FireRecord[]
  rules: string[]
}

/** Полено горит, пока в нём не меньше `lit` ладоней; Хозяин правит при `need` горящих, «Холодный очаг» — иначе */
export function tendFire(data: CouncilFireData, year: number, trials: FireTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const burn = record.burn.map((b, i) => clamp(b + trials.reduce((s, t) => s + (t.delta[data.logs[i].id] ?? 0), 0), 0, data.max))
  const lit = burn.filter((b) => b >= data.lit).length
  const state: 'circle' | 'full' | 'cold' = lit === data.logs.length ? 'circle' : lit >= data.need ? 'full' : 'cold'
  return { burn, lit, state }
}

export function CouncilFireView({ data, onOpen }: { data: CouncilFireData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <FireSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const CX = 225
const CY = 140

function FireSheet({ data, date, onOpen }: { data: CouncilFireData; date: number; onOpen: (id: string) => void }) {
  const { index, record, active, on, selected, select, change, toggle } = useSheet(data.records, date)
  const { burn, lit, state } = tendFire(data, record.year, active)
  const picked = data.logs.findIndex((l) => l.id === selected)
  const cold = state === 'cold'
  const word = state === 'circle' ? 'Круг замкнут' : state === 'full' ? 'Костёр горит' : 'Холодный очаг'

  return (
    <PowerScreen
      kind="councilFire"
      cls="oa oa-fire"
      title="Круг Общего костра"
      ruler={{ id: record.rulerId, name: record.ruler, role: cold ? 'Владыка без суда над соседями' : 'Владыка и Хозяин костра' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={word}
      tone={cold ? 'bad' : state === 'circle' ? 'ok' : 'warn'}
      stats={[
        { v: `${lit} из ${data.logs.length}`, l: `поленьев горит (нужно ${data.need})`, tone: cold ? 'bad' : lit === data.need ? 'warn' : 'ok' },
        { v: Math.min(...burn), l: 'ладоней у самого короткого полена', tone: Math.min(...burn) < data.lit ? 'warn' : 'ok' },
        { v: Math.max(...burn), l: `ладоней у самого длинного (всего ${data.max})` },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 290" role="group" aria-label="Пять поленьев вокруг костра Дрогургмара: чем длиннее полено, тем теплее соседство" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="290" rx="12" fill="#1d1a16" />
          <circle cx={CX} cy={CY} r="124" fill="none" stroke="#3a3128" strokeDasharray="3 7" />
          {data.logs.map((log, i) => {
            const angle = -Math.PI / 2 + (i * 2 * Math.PI) / data.logs.length
            const len = 22 + burn[i] * 9.2
            const on1 = burn[i] >= data.lit
            const x1 = CX + Math.cos(angle) * 26
            const y1 = CY + Math.sin(angle) * 26
            const x2 = CX + Math.cos(angle) * (26 + len)
            const y2 = CY + Math.sin(angle) * (26 + len)
            const lx = CX + Math.cos(angle) * 136
            const ly = CY + Math.sin(angle) * 118
            return (
              <Hot key={log.id} expanded={picked === i} tip={`${log.name}: ${burn[i]} ладоней`} onClick={() => select(picked === i ? null : log.id)}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={on1 ? log.color : '#59514a'} strokeWidth="13" strokeLinecap="round" opacity={on1 ? 1 : 0.7} />
                {Array.from({ length: burn[i] }, (_, k) => (
                  <circle key={k} cx={x1 + (x2 - x1) * ((k + 1) / burn[i])} cy={y1 + (y2 - y1) * ((k + 1) / burn[i])} r="1.6" fill="#1d1a16" opacity="0.45" />
                ))}
                {on1 && <path d={`M${x2} ${y2 - 4}c7 8 8 12 0 17c-8-5-7-9 0-17z`} fill="#ffb347" transform={`rotate(${(angle * 180) / Math.PI + 90} ${x2} ${y2})`} />}
                <text x={lx} y={ly} textAnchor="middle" fontSize="11" fontWeight="700" fill={on1 ? log.color : '#8c857c'}>{log.name}</text>
                <text x={lx} y={ly + 13} textAnchor="middle" fontSize="10" fill="#cfc7b8">{burn[i]} лад.</text>
                {picked === i && <circle cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} r="15" fill="none" stroke="#fff" strokeWidth="1.5" />}
              </Hot>
            )
          })}
          <circle cx={CX} cy={CY} r="20" fill="#2c231b" stroke="#6a5a48" />
          {!cold
            ? <path d={`M${CX} ${CY - 22 - lit * 3}c12 14 14 22 0 30c-14-8-12-16 0-30z`} fill="#ffb347" />
            : <text x={CX} y={CY + 4} textAnchor="middle" fontSize="11" fill="#7d756b">зола</text>}
          <text x={CX} y="282" textAnchor="middle" fontSize="10" fill="#b9b1a4">кострище Дрогургмара: ладонь = десять дней тепла</text>
        </svg>
      }
      tap="Нажмите на полено: чьё оно и кто за ним следит"
      picked={picked >= 0 && (
        <>
          <h4>Полено: {data.logs[picked].name}</h4>
          <p>Осталось <b>{burn[picked]}</b> ладоней из {data.max}. {burn[picked] >= data.lit ? 'Горит.' : 'Тлеет — клан считается ушедшим от костра.'}</p>
          <p>Каждый год полено тает на три ладони. Подрастить его может только удачный для клана приговор Хозяина.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(data.logs[picked].keeperId)}>Хранитель полена →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={yearSlider(data.records, index, change)}
      trouble={{
        text: `Горят меньше ${data.need} поленьев из ${data.logs.length} — «Холодный очаг»: Владыка остаётся хозяином дома, но не судит соседей и пошлин не берёт, а они вправе пройти через Хай-рок как через пустой двор. Каждый приговор делает одного соседа друзьями, другого — обиженным.`,
        tone: cold ? 'bad' : 'mute',
        children: <TrialButtons record={record} on={on} toggle={toggle} />,
      }}
      rules={data.rules}
    />
  )
}

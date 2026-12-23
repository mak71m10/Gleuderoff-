import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Heir { id: string; name: string; color: string; entryId: string }
interface CasketTrial { id: string; label: string; why: string; moves?: { from: string; to: string; n: number }[]; torn?: boolean }
interface CasketRecord {
  year: number
  date: number
  /** имя, лежащее в ларце */
  named: string
  /** курени за каждым из пятерых, по порядку heirs */
  stakes: number[]
  note: string
  ruler: string
  rulerId: string
  trials?: CasketTrial[]
}

export interface CasketData {
  heirs: Heir[]
  /** всего куреней и порог смуты */
  total: number
  limit: number
  records: CasketRecord[]
  rules: string[]
}

/** Если князь умрёт сегодня: грамоты расходятся — двойное дно; соперник с порогом куреней — смута; иначе стол берётся мирно */
export function openCasket(data: CasketData, year: number, trials: CasketTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const stakes: Record<string, number> = Object.fromEntries(data.heirs.map((h, i) => [h.id, record.stakes[i] ?? 0]))
  for (const t of trials) {
    for (const m of t.moves ?? []) {
      const n = Math.min(m.n, stakes[m.from])
      stakes[m.from] -= n
      stakes[m.to] += n
    }
  }
  const torn = trials.some((t) => t.torn)
  const rival = data.heirs.filter((h) => h.id !== record.named).sort((a, b) => stakes[b.id] - stakes[a.id])[0]
  const outcome: 'torn' | 'strife' | 'calm' = torn ? 'torn' : stakes[rival.id] >= data.limit ? 'strife' : 'calm'
  return { stakes, named: record.named, rival: rival.id, outcome }
}

export function CasketView({ data, onOpen }: { data: CasketData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <CasketSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const FLOOR = 260
const TOP = 108

function CasketSheet({ data, date, onOpen }: { data: CasketData; date: number; onOpen: (id: string) => void }) {
  const master = useStore((state) => state.masterMode)
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const [dead, setDead] = useState(false)
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { stakes, named, rival, outcome } = openCasket(data, record.year, active)
  const heir = (id: string) => data.heirs.find((h) => h.id === id)!
  // имя в ларце видит мастер; игрокам — только когда они «вскрывают» ларец переключателем
  const open = master || dead
  const change = (next: number) => { setIndex(next); select(null); setOn([]); setDead(false) }
  const scale = (FLOOR - TOP) / data.total * 1.55
  const picked = selected ? heir(selected) : undefined
  const lead = [...data.heirs].sort((a, b) => stakes[b.id] - stakes[a.id])[0]
  const limitY = FLOOR - data.limit * scale

  return (
    <PowerScreen
      kind="casket"
      cls="zk"
      title="Тронная палата и ларец за матицей"
      ruler={{ id: record.rulerId, name: record.ruler, role: 'Князь: слово его — закон' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={!open ? 'Ларец запечатан' : outcome === 'calm' ? 'Стол возьмут мирно' : outcome === 'strife' ? 'Будет смута' : 'Двойное дно'}
      tone={!open ? 'mute' : outcome === 'calm' ? 'ok' : 'bad'}
      stats={[
        { v: stakes[lead.id], l: `куреней за любимцем бояр — ${lead.name}` },
        { v: data.limit, l: `куреней у соперника — уже смута` },
        { v: open ? heir(named).name : '?', l: 'имя в ларце', tone: open ? 'warn' : undefined },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 450 312" role="group" aria-label="Тронная палата: ларец под матицей и пятеро детей князя с куренями, что за ними стоят" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="312" rx="12" fill="#201a16" />
          <rect x="0" y="20" width="450" height="20" fill="#4a3320" />
          <path d="M0 20H450M0 40H450" stroke="#1a100a" strokeWidth="2" />
          <rect x="195" y="42" width="60" height="34" rx="4" fill="#15100c" stroke="#c7a95c" strokeWidth="2" />
          <path d="M195 55H255M225 55v8" stroke="#c7a95c" />
          <text x="225" y="92" textAnchor="middle" fontSize="12" fontWeight="700" fill="#f1e6c8">
            {!open ? 'печать цела' : outcome === 'torn' ? 'грамоты разные' : `в грамоте: ${heir(named).name}`}
          </text>
          <path d={`M10 ${limitY}H440`} stroke="#e07a6a" strokeDasharray="6 5" />
          <text x="440" y={limitY - 5} textAnchor="end" fontSize="9" fill="#e07a6a">порог смуты: {data.limit}</text>
          {data.heirs.map((h, i) => {
            const x = 45 + i * 90
            const height = Math.max(3, stakes[h.id] * scale)
            const chosen = open && outcome !== 'torn' && h.id === named
            return (
              <Hot key={h.id} expanded={selected === h.id} tip={`${h.name}: ${stakes[h.id]} куреней`} onClick={() => select(selected === h.id ? null : h.id)}>
                {chosen && <path d={`M225 76L${x} ${FLOOR - height - 22}`} stroke="#ffd45a" strokeWidth="1.5" />}
                <rect x={x - 26} y={FLOOR - height} width="52" height={height} rx="4" fill={h.color} stroke={selected === h.id || chosen ? '#fff' : '#0d0a08'} strokeWidth={chosen ? 2.5 : 1} />
                {chosen && <Seal name="star" x={x - 18} y={FLOOR - height - 11} size={13} />}<text x={x} y={FLOOR - height - 6} textAnchor="middle" fontSize="13" fontWeight="700" fill="#f1e6c8">{stakes[h.id]}</text>
                <text x={x} y={FLOOR + 17} textAnchor="middle" fontSize="11.5" fill={h.color}>{h.name}</text>
              </Hot>
            )
          })}
          <path d={`M10 ${FLOOR}H440`} stroke="#c7a95c" strokeWidth="2" />
          <text x="225" y="300" textAnchor="middle" fontSize="10" fill="#b9a890">свободных куреней: {data.total - Object.values(stakes).reduce((a, b) => a + b, 0)} из {data.total}</text>
        </svg>
      }
      tap="Нажмите на столбец: кто это и сколько куреней за ним"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>За этим именем стоят <b>{stakes[picked.id]}</b> куреней из {data.total}.</p>
          <p>{open ? (picked.id === named ? 'Это имя лежит в ларце.' : picked.id === rival && stakes[rival] >= data.limit ? 'Соперник, из-за которого начнётся смута.' : 'В ларце не это имя.') : 'Чьё имя в ларце, не знает никто, кроме князя.'}</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>Карточка →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Ларец переписан' }}
      trouble={{
        text: 'Если названный не устоит против соперника или две грамоты расходятся, самодержавие кончается вместе с самодержцем: стол берёт тот, кого удержат бояре.',
        tone: outcome === 'calm' ? 'mute' : 'warn',
        children: (
          <>
            <TrialToggle label="Князь умирает сегодня: вскрыть ларец" pressed={dead} onClick={() => setDead(!dead)} />
            {record.trials?.map((t) => (
              <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
            ))}
          </>
        ),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Пока князь жив, решает только он.</li>
            <li>Имя наследника лежит в ларце; такая же грамота — у князя в поясе. Переписать можно в любой день.</li>
            <li>Бояре со своими куренями поддерживают того из детей, на кого ставят вслепую.</li>
            <li>После смерти вскрывают обе. Расходятся — «двойное дно».</li>
            <li>Совпали, но за кем-то другим {data.limit} куреней и больше — смута. Меньше — наследник садится на стол.</li>
          </ol>
          <h4>Что может игрок</h4>
          <p>Гадать и ставить на имя, переманить курени, добраться до ключника, подменить вторую грамоту или уберечь её.</p>
        </>
      }
    />
  )
}

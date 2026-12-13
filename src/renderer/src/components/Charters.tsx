import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface CharterHouse { id: string; name: string; color: string; entryId: string }
interface Partner { id: string; name: string }
interface CharterTrial { id: string; label: string; why: string; /** сгоревшие грамоты (партнёры) */ burn?: string[]; /** дома, лишённые всех грамот */ cut?: string[] }
interface CharterRecord {
  year: number
  date: number
  /** держатель грамоты по порядку partners; '' — грамоты нет */
  holders: string[]
  house: string
  ruler: string
  rulerId: string
  note: string
  trials?: CharterTrial[]
}

export interface ChartersData {
  houses: CharterHouse[]
  partners: Partner[]
  minimum: number
  records: CharterRecord[]
  rules: string[]
}

/** Живая грамота — голос дома; архонт — у дома с большинством, при равенстве прежний; меньше minimum — Закрытые ворота */
export function countCharters(data: ChartersData, year: number, trials: CharterTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const burnt = new Set(trials.flatMap((t) => t.burn ?? []))
  const cut = new Set(trials.flatMap((t) => t.cut ?? []))
  const holders = data.partners.map((p, i) => (burnt.has(p.id) || cut.has(record.holders[i]) ? '' : record.holders[i]))
  const rows = data.houses.map((h) => ({ id: h.id, votes: holders.filter((x) => x === h.id).length }))
  const live = holders.filter(Boolean).length
  const top = [...rows].sort((a, b) => b.votes - a.votes || Number(b.id === record.house) - Number(a.id === record.house))[0]
  return { holders, rows, live, leader: live >= data.minimum ? top.id : null }
}

export function ChartersView({ data, onOpen }: { data: ChartersData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <ChartersSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const CX = 225
const CY = 160

function ChartersSheet({ data, date, onOpen }: { data: ChartersData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { holders, rows, live, leader } = countCharters(data, record.year, active)
  const house = (id: string) => data.houses.find((h) => h.id === id)!
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const best = [...rows].sort((a, b) => b.votes - a.votes)[0]
  const tied = rows.filter((r) => r.votes === best.votes).length > 1
  const ruler = !active.length && leader
    ? { id: record.rulerId, name: record.ruler, role: 'Архонт Весовой лавки' }
    : leader
      ? { id: house(leader).entryId, name: `Дом ${house(leader).name}`, role: 'берёт Лавку' }
      : { id: '', name: 'Лавка молчит', role: 'Закрытые ворота' }
  const picked = selected ? data.partners.findIndex((p) => p.id === selected) : -1

  return (
    <PowerScreen
      kind="charters"
      cls="zd"
      title="Весовая лавка"
      ruler={ruler}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={!leader ? 'Закрытые ворота' : tied ? 'Ничья: держится прежний' : 'Большинство есть'}
      tone={!leader ? 'bad' : tied ? 'warn' : 'ok'}
      stats={[
        { v: rows.find((r) => r.id === leader)?.votes ?? 0, l: 'грамот у правящего дома' },
        { v: live, l: `живых грамот из ${data.partners.length}`, tone: live <= data.minimum ? 'warn' : 'ok' },
        { v: data.minimum, l: 'меньше — Закрытые ворота' },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 450 330" role="group" aria-label="Дороги Дэодэсии: каждая живая торговая грамота окрашена в цвет дома-держателя" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="330" rx="12" fill="#12222c" />
          {data.partners.map((p, i) => {
            const a = (i / data.partners.length) * Math.PI * 2 - Math.PI / 2
            const x = CX + Math.cos(a) * 158
            const y = CY + Math.sin(a) * 116
            const h = holders[i] ? house(holders[i]) : null
            return (
              <Hot key={p.id} expanded={selected === p.id} tip={`${p.name}: ${h ? `грамота у дома ${h.name}` : 'грамоты нет'}`} onClick={() => select(selected === p.id ? null : p.id)}>
                <path d={`M${CX} ${CY}L${x} ${y}`} stroke={h?.color ?? '#46525c'} strokeWidth={h ? 5 : 2} strokeDasharray={h ? undefined : '4 6'} />
                <rect x={x - 52} y={y - 13} width="104" height="26" rx="13" fill="#0d171f" stroke={h?.color ?? '#46525c'} strokeWidth={selected === p.id ? 3 : 1.5} />
                <text x={x} y={y + 4} textAnchor="middle" fontSize="9.5" fill={h ? '#f4eee0' : '#8a96a0'}>{p.name}</text>
              </Hot>
            )
          })}
          <circle cx={CX} cy={CY} r="34" fill={leader ? house(leader).color : '#38424a'} stroke="#c7a95c" strokeWidth="3" />
          <text x={CX} y={CY + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill="#0c1218">{leader ? '♛' : '⛓'}</text>
          {rows.map((r, i) => (
            <g key={r.id} transform={`translate(${14 + i * 112} 312)`}>
              <rect width="10" height="10" y="-9" fill={house(r.id).color} />
              <text x="15" fontSize="10.5" fill="#dbe3ea">{house(r.id).name}: {r.votes}</text>
            </g>
          ))}
        </svg>
      }
      tap="Нажмите на дорогу: у кого грамота и что будет, если она сгорит"
      picked={picked >= 0 && (
        <>
          <h4>{data.partners[picked].name}</h4>
          {holders[picked]
            ? (
              <>
                <p>Грамоту держит дом <b>{house(holders[picked]).name}</b>. Пока она жива, объявить этому партнёру войну нельзя — лист должен порвать сам держатель.</p>
                <button type="button" className="vl2-btn" onClick={() => onOpen(house(holders[picked]).entryId)}>Глава дома →</button>
              </>
            )
            : <p>Грамоты нет: дорога закрыта или разорвана. Восстановить её может любой дом — и получить голос.</p>}
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Год' }}
      trouble={{
        text: 'Война сжигает дороги и вместе с ними голоса. Меньше пяти живых грамот — и Лавка не вправе решать ничего: дома ждут, кто первым принесёт пятую.',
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
            <li>Каждый торговый лист с чужим государством держит один дом.</li>
            <li>Живой лист — один голос в Лавке.</li>
            <li>У кого голосов больше, тот и архонт; при равенстве — прежний.</li>
            <li>Живых листов меньше {data.minimum} — Закрытые ворота.</li>
          </ol>
          <h4>Что может игрок</h4>
          <p>Добыть новую дорогу, перекупить лист, столкнуть партнёра с городом, раскрыть тайную торговлю.</p>
        </>
      }
    />
  )
}

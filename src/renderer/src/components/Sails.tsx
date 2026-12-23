import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface SailEmir { id: string; name: string; color: string; emir: string; entryId: string }
interface SailTrial {
  id: string
  label: string
  why: string
  sails?: Record<string, number>
  lost?: Record<string, number>
}
interface SailRecord {
  year: number
  date: number
  sails: Record<string, number>
  lost: Record<string, number>
  sultan: string
  sultanId: string
  holder: string
  holderId: string
  note: string
  trials?: SailTrial[]
}

export interface SailsData {
  emirs: SailEmir[]
  /** вилайетов всего и сколько должно быть сыто, чтобы правил султан */
  vilayets: number
  need: number
  records: SailRecord[]
  rules: string[]
}

/** Дошедший парус кормит один вилайет. Сытых меньше need — Тощий Диван: правит эмир с наибольшим числом дошедших. */
export function evaluateSails(data: SailsData, record: SailRecord, trials: SailTrial[] = []) {
  const rows = data.emirs.map((e) => {
    let sails = record.sails[e.id] ?? 0
    let lost = record.lost[e.id] ?? 0
    for (const t of trials) {
      sails += t.sails?.[e.id] ?? 0
      lost += t.lost?.[e.id] ?? 0
    }
    sails = Math.max(0, sails)
    return { ...e, sails, lost: Math.min(lost, sails), delivered: Math.max(0, sails - lost) }
  })
  const delivered = rows.reduce((sum, r) => sum + r.delivered, 0)
  const fed = Math.min(data.vilayets, delivered)
  const thin = fed < data.need
  const leader = rows.reduce((best, r) => (r.delivered > best.delivered ? r : best), rows[0])
  return { rows, delivered, fed, thin, leader, total: rows.reduce((sum, r) => sum + r.sails, 0) }
}

export function SailsView({ data, onOpen }: { data: SailsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <SailsSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function SailsSheet({ data, date, onOpen }: { data: SailsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateSails(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.thin ? 'Тощий Диван: правит кормилец' : 'Султан Офира' }
    : r.thin
      ? { id: r.leader.entryId, name: r.leader.emir, role: 'Тощий Диван: правит кормилец' }
      : { id: record.sultanId, name: record.sultan, role: 'Султан Офира' }
  // клетки вилайетов: цвет эмира, чей парус дошёл, по порядку; остальное — голод
  const cells: string[] = r.rows.flatMap((row) => Array<string>(row.delivered).fill(row.color)).slice(0, data.vilayets)
  const cols = 8

  return (
    <PowerScreen
      kind="sails"
      cls="of"
      title="Диван двадцати парусов в Рали-геде"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.thin ? 'Тощий Диван' : r.fed === data.need ? 'Султан на краю' : 'Вилайеты сыты'}
      tone={r.thin ? 'bad' : r.fed === data.need ? 'warn' : 'ok'}
      stats={[
        { v: r.fed, l: `вилайетов сыто из ${data.vilayets} (нужно ${data.need})`, tone: r.thin ? 'bad' : r.fed === data.need ? 'warn' : 'ok' },
        { v: r.delivered, l: `парусов дошло из ${r.total}` },
        { v: r.total - r.delivered, l: 'не дошли: буря, пираты, арест' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 310" role="group" aria-label="Шестнадцать вилайетов и паруса эмиров" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="310" rx="12" fill="#181410" />
          <text x="20" y="24" fontSize="11" fill="#e8dcc0">Вилайеты: цвет — чей парус их накормил</text>
          {Array.from({ length: data.vilayets }, (_, i) => {
            const x = 20 + (i % cols) * 52
            const y = 34 + Math.floor(i / cols) * 40
            const color = cells[i]
            return (
              <g key={i}>
                <rect x={x} y={y} width="46" height="32" rx="6" fill={color ?? '#2a2420'} stroke={color ? '#0e0a06' : '#6a4a3a'} strokeDasharray={color ? undefined : '3 3'} />
                {!color && <text x={x + 23} y={y + 21} textAnchor="middle" fontSize="13" fill="#a8806a">голод</text>}
              </g>
            )
          })}
          <text x="436" y="24" textAnchor="end" fontSize="10" fill="#fff1c4">султану нужно сытых: {data.need}</text>
          <text x="20" y="130" fontSize="11" fill="#e8dcc0">Эмиры-кормильцы: паруса (✕ — не дошли)</text>
          {r.rows.map((row, i) => {
            const y = 142 + i * 33
            const on1 = selected === row.id
            return (
              <Hot key={row.id} expanded={on1} tip={`${row.name}: ${row.delivered} из ${row.sails}`} onClick={() => select(on1 ? null : row.id)}>
                <rect x="14" y={y} width="422" height="27" rx="8" fill="#201a14" stroke={on1 ? '#fff' : '#3a3026'} strokeWidth={on1 ? 2 : 1} />
                <text x="24" y={y + 18} fontSize="11" fontWeight="700" fill={row.color}>{row.name}</text>
                {Array.from({ length: row.sails }, (_, j) => (
                  <g key={j} transform={`translate(${112 + j * 22} ${y + 6})`}>
                    <path d="M0 15l16 0l-3 5h-10zM8 0v14l8-1z" fill={j < row.delivered ? row.color : 'none'} stroke={row.color} strokeWidth="1.2" opacity={j < row.delivered ? 1 : 0.55} />
                    {j >= row.delivered && <path d="M2 2l12 14M14 2l-12 14" stroke="#e07a6a" strokeWidth="1.4" />}
                  </g>
                ))}
                {!r.thin ? null : r.leader.id === row.id && <Seal name="crown" x={413} y={y + 14} size={14} />}
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на эмира: сколько его парусов дошло и кто он"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Эмир <b>{picked.emir}</b>. Парусов <b>{picked.sails}</b>, не дошло <b>{picked.lost}</b>, накормил вилайетов <b>{picked.delivered}</b>.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>{picked.emir} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Весенний обоз' }}
      trouble={{
        text: `Сытых вилайетов меньше ${data.need} — Тощий Диван: султан теряет печать, и правит эмир, чьи паруса дошли в большем числе. Хаос запрещён и в Диване.`,
        tone: r.thin ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Султан правит, пока сыты не меньше двенадцати вилайетов из шестнадцати. Кормят их двадцать парусов, которыми заведуют пять эмиров. Не хватает хлеба — власть уходит в Диван.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Берём все паруса эмиров и вычитаем тех, кто не дошёл: штормы, пираты, аресты.</li>
            <li>Каждый дошедший парус кормит один вилайет, но не больше шестнадцати.</li>
            <li>Сыты не меньше двенадцати — правит султан. Меньше — Тощий Диван.</li>
            <li>В Тощем Диване правит эмир с наибольшим числом дошедших парусов; при равенстве — тот, кто выше в списке.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: из двадцати парусов восемь не дошли — сыты двенадцать вилайетов, ровно предел. Если у Дома Крони погибнут ещё два, их станет десять, и Диван передаст власть Дому Аль-Хайр, у которого дошло четыре паруса.</p>
          <h4>Что может игрок</h4>
          <p>Выделить паруса, закупить хлеб у соседей, договориться с пиратами, снять запрет с чёрного фрахта, попросить имперские зерновозы или отдать печать Дивану заранее.</p>
        </>
      }
    />
  )
}

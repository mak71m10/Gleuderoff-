import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Vein { id: string; name: string; chamber: string; place: string; color: string; start: number; head: string; entryId: string }
interface VeinTrial { id: string; label: string; why: string; delta: Record<string, number> }
interface VeinRecord {
  year: number
  date: number
  stock: Record<string, number>
  holder: string
  holderId: string
  note: string
  trials?: VeinTrial[]
}

export interface VeinsData {
  veins: Vein[]
  /** жила жива, пока запас не меньше этой доли первоначального */
  alive: number
  emperor: { name: string; entryId: string }
  master: { name: string; entryId: string }
  records: VeinRecord[]
  rules: string[]
}

/** Венец держится, пока жива Серебряная жила (ag) и ещё хотя бы одна; иначе Пустая гора. */
export function evaluateVeins(data: VeinsData, record: VeinRecord, trials: VeinTrial[] = []) {
  const rows = data.veins.map((v) => {
    const stock = Math.max(0, trials.reduce((sum, t) => sum + (t.delta[v.id] ?? 0), record.stock[v.id] ?? 0))
    const share = stock / v.start
    return { ...v, stock, share, live: share >= data.alive }
  })
  const silver = rows.find((r) => r.id === 'ag')?.live ?? false
  const others = rows.filter((r) => r.id !== 'ag' && r.live).length
  return { rows, empty: !(silver && others >= 1), silver, others }
}

export function VeinsView({ data, onOpen }: { data: VeinsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <VeinsSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function VeinsSheet({ data, date, onOpen }: { data: VeinsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateVeins(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.empty ? 'Пустая гора: правит горный мастер' : 'Император Йоты' }
    : r.empty
      ? { id: data.master.entryId, name: data.master.name, role: 'Пустая гора: правит горный мастер' }
      : { id: data.emperor.entryId, name: data.emperor.name, role: 'Император Йоты' }
  const sum = r.rows.reduce((s, row) => s + row.share, 0) || 1

  return (
    <PowerScreen
      kind="veins"
      cls="vns"
      title="Совет Трёх Палат в Равелоле"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.empty ? 'Пустая гора' : r.rows.some((row) => row.id === 'ag' && row.share < data.alive + 0.05) ? 'Серебро на черте' : 'Венец держится'}
      tone={r.empty ? 'bad' : r.rows.some((row) => row.id === 'ag' && row.share < data.alive + 0.05) ? 'warn' : 'ok'}
      stats={[
        { v: r.rows.filter((row) => row.live).length, l: 'жил из трёх живы', tone: r.empty ? 'bad' : 'ok' },
        { v: `${Math.round((r.rows.find((row) => row.id === 'ag')?.share ?? 0) * 100)}%`, l: `запас серебра от первоначального (нужно ${Math.round(data.alive * 100)}%)`, tone: r.silver ? 'ok' : 'bad' },
        { v: r.others, l: 'ещё живых жил, кроме серебряной' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 330" role="group" aria-label="Гора с тремя шахтами и запасом каждой жилы" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="450" height="330" rx="12" fill="#14161a" />
          <path d="M10 300 L120 90 L180 150 L225 40 L290 140 L345 100 L440 300 Z" fill="#2a2c34" stroke="#44474f" />
          <path d="M225 40 l-12 22 l12 -8 l12 8 z" fill={r.empty ? '#5a5a62' : '#d8c060'} />
          {!r.empty && <Seal name="crown" x={200} y={26} size={13} />}<text x="225" y="30" textAnchor="middle" fontSize="11" fill={r.empty ? '#e07a6a' : '#ffd45a'}>{r.empty ? 'венец снят на пороге' : 'венец'}</text>
          {r.rows.map((row, i) => {
            const x = 52 + i * 128
            const h = 150
            const fill = Math.max(0, Math.min(1, row.share)) * h
            const on1 = selected === row.id
            return (
              <Hot key={row.id} expanded={on1} tip={`${row.name}: запас ${row.stock} из ${row.start}`} onClick={() => select(on1 ? null : row.id)}>
                <rect x={x} y="125" width="96" height={h} rx="8" fill="#1c1e24" stroke={on1 ? '#fff' : row.live ? row.color : '#7a4a4a'} strokeWidth={on1 ? 2.5 : 1.5} />
                <rect x={x + 3} y={125 + h - fill} width="90" height={fill} rx="6" fill={row.color} opacity={row.live ? 0.9 : 0.4} />
                <line x1={x} x2={x + 96} y1={125 + h - h * data.alive} y2={125 + h - h * data.alive} stroke="#f4ecd0" strokeDasharray="4 3" />
                <text x={x + 48} y="116" textAnchor="middle" fontSize="11" fontWeight="700" fill={row.color}>{row.name.replace(' жила', '')}</text>
                <text x={x + 48} y={125 + h + 18} textAnchor="middle" fontSize="11" fill={row.live ? '#e8dcc0' : '#e07a6a'}>{row.stock} из {row.start}</text>
                <text x={x + 48} y={125 + h + 34} textAnchor="middle" fontSize="10" fill="#9a9aa6">голос палаты {Math.round((row.share / sum) * 100)}%</text>
                {!row.live && <text x={x + 48} y="215" textAnchor="middle" fontSize="13" fill="#e07a6a">мертва</text>}
              </Hot>
            )
          })}
          <text x="225" y="326" textAnchor="middle" fontSize="9" fill="#8a8a96">пунктир — четверть запаса: ниже него жила мертва</text>
        </svg>
      }
      tap="Нажмите на шахту: чья палата, кто старшина, сколько руды осталось"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>{picked.chamber} в {picked.place}, старшина <b>{picked.head}</b>. Запас <b>{picked.stock}</b> из {picked.start} возов — {Math.round(picked.share * 100)}%; {picked.live ? 'жила жива' : 'жила мертва'}.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>{picked.head} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Замер шнуром' }}
      trouble={{
        text: 'Серебряная жила умерла или обе другие — венец снимают на пороге штольни, и гору держит горный мастер до Находки.',
        tone: r.empty ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Император Йоты правит, пока жива Серебряная жила и ещё хотя бы одна. Жилу считают живой, пока в ней не меньше четверти первоначального запаса.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Раз в год горный мастер мерит запас каждой жилы шнуром и пишет в Книгу.</li>
            <li>Жила жива, если запас не меньше четверти: триста возов серебра, семьсот пятьдесят меди, тысяча двести пятьдесят железа.</li>
            <li>Серебро и ещё одна жила живы — правит император. Иначе — Пустая гора, и правит мастер.</li>
            <li>Голос каждой палаты в Совете — её доля общего запаса.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: по парадной книге серебра 300 возов — ровно четверть. Один обвал на 80 возов или вскрытая вторая книга Берго — и серебро мертво, наступает Пустая гора.</p>
          <h4>Что может игрок</h4>
          <p>Послать Искателей за новой жилой, закрыть шахту на передышку, подкупить мастера или открыть вторую книгу.</p>
        </>
      }
    />
  )
}

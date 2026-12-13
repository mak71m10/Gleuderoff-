import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Quarter { id: string; name: string; color: string; syndic: string; syndicId: string; share: number }
interface CondottaTrial {
  id: string
  label: string
  why: string
  /** изменение долга в месяцах */
  arrears: number
}
interface CondottaRecord {
  year: number
  date: number
  captain: string
  captainId: string
  arrears: number
  holder: string
  holderId: string
  note: string
  trials?: CondottaTrial[]
}

export interface CondottaData {
  captain: { name: string; id: string }
  /** месяцев «фермы» — жалованье по договору */
  firm: number
  /** месяцев «респетто» — льготный срок */
  respect: number
  /** долг, который Совет ещё терпит */
  limit: number
  /** долг, при котором ключи уходят капитану */
  keys: number
  quarters: Quarter[]
  records: CondottaRecord[]
  rules: string[]
}

/** Долг ≤ limit — правит Совет; keys и больше — ключи капитану; между ними — «Ропот». */
export function evaluateCondotta(data: CondottaData, record: CondottaRecord, trials: CondottaTrial[] = []) {
  let arrears = record.arrears
  for (const t of trials) arrears += t.arrears
  arrears = Math.max(0, arrears)
  const state: 'council' | 'murmur' | 'keys' = arrears >= data.keys ? 'keys' : arrears > data.limit ? 'murmur' : 'council'
  return { arrears, state, owed: arrears > 0 }
}

export function CondottaView({ data, onOpen }: { data: CondottaData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <CondottaSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function CondottaSheet({ data, date, onOpen }: { data: CondottaData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateCondotta(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const ruler = r.state === 'keys'
    ? { id: record.captainId, name: record.captain, role: 'Ключи капитану: правит капитан-генерал' }
    : { id: record.holderId, name: record.holder, role: 'Гонфалоньер Совета Пяти' }
  const cap = data.keys + 2
  const tone = r.state === 'keys' ? 'bad' : r.state === 'murmur' ? 'warn' : 'ok'
  const picked = selected ? data.quarters.find((q) => q.id === selected) : undefined

  return (
    <PowerScreen
      kind="condotta"
      cls="lz-sm"
      title="Счётная палата Альтико"
      ruler={ruler}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.state === 'keys' ? 'Ключи капитану' : r.state === 'murmur' ? 'Ропот' : 'Правит Совет'}
      tone={tone}
      stats={[
        { v: r.arrears, l: `мес. долга жалованья (терпим ≤ ${data.limit}, ключи при ${data.keys})`, tone },
        { v: data.firm, l: 'мес. фермы по договору' },
        { v: data.respect, l: 'мес. респетто — льготы' },
      ]}
      wide
      min={420}
      picture={
        <svg viewBox="0 0 440 250" role="group" aria-label="Долг по жалованью и кварталы города" style={{ display: 'block', width: '100%', maxHeight: 'min(420px, 85vh)' }}>
          <rect width="440" height="250" rx="12" fill="#17150f" />
          <text x="18" y="24" fontSize="11" fill="#e8dcc0">Долг по жалованью, месяцев</text>
          <text x="424" y="24" textAnchor="end" fontSize="10" fill="#fff1c4">{record.captain}</text>
          {Array.from({ length: cap + 1 }, (_, m) => {
            const x = 20 + m * (400 / cap)
            const w = 400 / cap - 4
            const fill = m === 0 ? '#2a2518' : m <= r.arrears ? (m >= data.keys ? '#c8483a' : m > data.limit ? '#d8a02a' : '#6a9a5a') : '#2a2518'
            return (
              <g key={m}>
                {m > 0 && <rect x={x - w} y="40" width={w} height="34" rx="4" fill={fill} stroke="#4a4030" />}
                {m > 0 && <text x={x - w / 2} y="62" textAnchor="middle" fontSize="11" fill="#fff">{m}</text>}
              </g>
            )
          })}
          <text x="20" y="92" fontSize="9" fill="#9a8a68">зелёное — Совет правит · жёлтое — ропот · красное — ключи капитану</text>
          {data.quarters.map((q, i) => {
            const y = 104 + i * 28
            const on1 = selected === q.id
            return (
              <Hot key={q.id} expanded={on1} tip={`${q.name}: синдик ${q.syndic}, доля ${q.share}`} onClick={() => select(on1 ? null : q.id)}>
                <rect x="14" y={y} width="412" height="24" rx="6" fill="#211c14" stroke={on1 ? '#fff' : '#3a3226'} strokeWidth={on1 ? 2 : 1} />
                <circle cx="30" cy={y + 12} r="6" fill={q.color} />
                <text x="44" y={y + 16} fontSize="11" fill="#e8dcc0">{q.name}</text>
                <rect x="170" y={y + 7} width={q.share * 24} height="10" rx="3" fill={q.color} opacity="0.85" />
                <text x="418" y={y + 16} textAnchor="end" fontSize="9" fill="#b8a888">доля {q.share}</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на квартал: кто его синдик и сколько он вносит"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Доля в уплате жалованья — <b>{picked.share}</b> из {data.quarters.reduce((s, q) => s + q.share, 0)}. Синдик квартала держит свой ключ городских ворот.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.syndicId)}>{picked.syndic} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Расчёт с капитаном' }}
      trouble={{
        text: `Долг ${data.keys} месяцев и больше — ключи у капитана: он правит городом, пока ему не заплатят.`,
        tone: r.state === 'keys' ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Совет Пяти нанимает капитана-генерала по кондотте. Пока ему платят, правит Совет. Долг растёт — растёт и власть капитана над воротами.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Берём долг по жалованью в месяцах на день расчёта.</li>
            <li>Два месяца и меньше — Совет правит.</li>
            <li>Три — «Ропот»: капитан ставит копья на постой, но ключи ещё у города.</li>
            <li>Четыре и больше — «Ключи капитану».</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: долг три месяца — ропот. Задержит пошлину Ноксворд — станет четыре, и Фальконьери берёт двенадцать ворот. Серафина ссудит два месяца — останется один.</p>
          <h4>Что может игрок</h4>
          <p>Занять у Серафины, обложить Акаре и Фериноне двойным налогом, принять ссуду Дресфента без расписки — или выжидать до ключей.</p>
        </>
      }
    />
  )
}

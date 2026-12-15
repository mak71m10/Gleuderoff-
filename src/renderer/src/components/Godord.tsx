import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Godi { from: number; name: string; entryId?: string }
interface Godord { id: string; name: string; herad: string; seat: string; color: string; godi: Godi[] }
interface GodordTrial {
  id: string
  label: string
  why: string
  delta?: Record<string, number>
  pacts?: { add?: [string, string][]; drop?: [string, string][] }
}
interface GodordRecord {
  year: number
  date: number
  homes: Record<string, number>
  pacts: [string, string][]
  holder: string
  holderId: string
  note: string
  trials?: GodordTrial[]
}

export interface GodordData {
  herads: { name: string; color: string }[]
  godords: Godord[]
  /** знаменатель доли: Лагман — у кого с союзниками не меньше 1/need всех дворов */
  need: number
  records: GodordRecord[]
  rules: string[]
}

/** Лагман — годи, за которым вместе с прямыми союзниками стоит не меньше трети дворов; выше тот, у кого больше. Никого — Пустой камень. */
export function evaluateGodord(data: GodordData, record: GodordRecord, trials: GodordTrial[] = []) {
  const homes: Record<string, number> = { ...record.homes }
  let pacts = record.pacts.map(([a, b]) => `${a}|${b}`)
  for (const t of trials) {
    for (const [id, n] of Object.entries(t.delta ?? {})) homes[id] = Math.max(0, (homes[id] ?? 0) + n)
    const key = (a: string, b: string) => [a, b]
    const drop = new Set((t.pacts?.drop ?? []).flatMap(([a, b]) => [key(a, b).join('|'), key(b, a).join('|')]))
    pacts = pacts.filter((p) => !drop.has(p))
    for (const [a, b] of t.pacts?.add ?? []) pacts.push(`${a}|${b}`)
  }
  const allies = (id: string) => pacts.flatMap((p) => { const [a, b] = p.split('|'); return a === id ? [b] : b === id ? [a] : [] })
  const total = data.godords.reduce((s, g) => s + (homes[g.id] ?? 0), 0)
  const need = Math.ceil(total / data.need)
  const rows = data.godords.map((g, order) => {
    const friends = [...new Set(allies(g.id))]
    const own = homes[g.id] ?? 0
    const coalition = own + friends.reduce((s, f) => s + (homes[f] ?? 0), 0)
    return { ...g, order, own, friends, coalition }
  })
  const best = rows.reduce((b, r) => (r.coalition > b.coalition || (r.coalition === b.coalition && r.own > b.own) ? r : b), rows[0])
  return { rows, total, need, best, lagman: best.coalition >= need ? best : undefined }
}

const godiAt = (g: Godord, year: number) => g.godi.filter((x) => x.from <= year).at(-1) ?? g.godi[0]

export function GodordView({ data, onOpen }: { data: GodordData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <GodordSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function GodordSheet({ data, date, onOpen }: { data: GodordData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateGodord(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const lead = r.lagman ?? r.best
  const leadGodi = godiAt(lead, record.year)
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.lagman ? 'Лагман Западной Яны' : 'Пустой камень' }
    : r.lagman
      ? { id: leadGodi.entryId ?? '', name: leadGodi.name, role: 'Лагман Западной Яны' }
      : null
  const maxHomes = Math.max(...r.rows.map((row) => row.own), 1)
  const bar = (n: number) => (n / maxHomes) * 150
  const circle = [lead.id, ...lead.friends]
  let acc = 0

  return (
    <PowerScreen
      kind="godord"
      cls="gdr"
      title="Камень Весланда"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.lagman ? 'Лагман на Камне' : 'Пустой камень'}
      tone={r.lagman ? (r.lagman.coalition - r.need < r.need * 0.15 ? 'warn' : 'ok') : 'bad'}
      stats={[
        { v: lead.coalition, l: `дворов за сильнейшим союзом (нужно ${r.need})`, tone: r.lagman ? 'ok' : 'bad' },
        { v: r.total, l: 'свободных дворов на Яне' },
        { v: r.rows.length, l: 'годорд в пяти херадах' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 340" role="group" aria-label="Дворы десяти годорд и союзы" style={{ display: 'block', width: '100%', maxHeight: 'min(480px, 88vh)' }}>
          <rect width="450" height="340" rx="12" fill="#14181e" />
          <text x="16" y="20" fontSize="11" fill="#e8dcc0">Сильнейший союз: {leadGodi.name} и союзники</text>
          <rect x="16" y="28" width="418" height="20" rx="6" fill="#222830" />
          {circle.map((id) => {
            const g = r.rows.find((row) => row.id === id)!
            const w = (g.own / Math.max(r.total, 1)) * 418 * 3
            const x = 16 + (acc / Math.max(r.total, 1)) * 418 * 3
            acc += g.own
            return <rect key={id} x={x} y="28" width={Math.min(w, 418 - (x - 16))} height="20" fill={g.color} />
          })}
          <line x1={16 + (r.need / r.total) * 418 * 3} x2={16 + (r.need / r.total) * 418 * 3} y1="22" y2="54" stroke="#fff" strokeWidth="2" />
          <text x={16 + (r.need / r.total) * 418 * 3 + 4} y="62" fontSize="9" fill="#fff">треть: {r.need}</text>
          {r.rows.map((row, i) => {
            const y = 74 + i * 25
            const on1 = selected === row.id
            const inCircle = circle.includes(row.id)
            return (
              <Hot key={row.id} expanded={on1} tip={`${row.name}: ${row.own} дворов, с союзниками ${row.coalition}`} onClick={() => select(on1 ? null : row.id)}>
                <rect x="10" y={y - 3} width="430" height="22" rx="6" fill="#1c222a" stroke={on1 ? '#fff' : inCircle ? '#ffd45a' : '#2c343e'} strokeWidth={on1 ? 2 : 1} />
                <text x="18" y={y + 12} fontSize="10" fontWeight="700" fill={row.color}>{row.name.replace('Годорд ', '')}</text>
                <text x="118" y={y + 12} fontSize="9" fill="#8a96a6">{row.herad}</text>
                <rect x="180" y={y + 2} width={bar(row.own)} height="11" rx="5" fill={row.color} />
                <text x={184 + bar(row.own)} y={y + 12} fontSize="10" fill="#e8dcc0">{row.own}</text>
                <text x="432" y={y + 12} textAnchor="end" fontSize="9" fill="#8a96a6">{row.friends.length ? `союз: ${row.friends.map((f) => r.rows.find((q) => q.id === f)?.seat).join(', ')}` : 'один'}</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на годорд: кто годи, сколько дворов, с кем в союзе"
      picked={picked && (() => {
        const g = godiAt(picked, record.year)
        return (
          <>
            <h4>{picked.name}</h4>
            <p>Годи — <b>{g.name}</b>. Дворов <b>{picked.own}</b>, вместе с союзниками <b>{picked.coalition}</b> из нужных {r.need}. Херад {picked.herad}.</p>
            {g.entryId && <button type="button" className="vl2-btn" onClick={() => onOpen(g.entryId!)}>{g.name} →</button>}
          </>
        )
      })()}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Весенний тинг' }}
      trouble={{
        text: 'Ни у одного годи с союзниками нет трети дворов — Пустой камень: закон читают по-старому, хирды не объявляют ни мира, ни войны.',
        tone: r.lagman ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Лагманом на Камне Весланда становится годи, за которым вместе с союзниками стоит треть всех свободных дворов Яны. Люди сами выбирают, за кем идти.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Каждый двор приписан к одному годи; раз в год можно уйти к другому.</li>
            <li>Союзные годорды считаются вместе: свои дворы плюс дворы прямых союзников.</li>
            <li>Нужна треть всех дворов, округляя вверх. Если таких двое, выше тот, у кого больше своих.</li>
            <li>Никто не дотянул — Пустой камень.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: Орм держит 650 дворов из 1550 при пределе 517. Если Кетиль Дымный уйдёт к Сигрид, у Сигрид станет 690, а у Орма 400 — Камень перейдёт к ней.</p>
          <h4>Что может игрок</h4>
          <p>Купить годорд, поддержать налёт, перекупить годи, подкупить Рагнхильд или объявить Пустой камень сразу после мора.</p>
        </>
      }
    />
  )
}

import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface LockKey { id: string; name: string; realm: 'up' | 'down' | 'drow'; label: string; color: string }
interface LockCase { id: string; text: string; realm: 'up' | 'down' | 'drow'; turned: string[] }
interface LockTrial {
  id: string
  label: string
  why: string
  off?: string[]
  share?: number
  on?: { q: string; key: string }[]
}
interface LockRecord {
  year: number
  date: number
  /** доля дроу, % */
  share: number
  prince: string
  princeId: string
  mother: string
  motherId: string
  court: string
  courtId: string
  decisions: LockCase[]
  note: string
  trials?: LockTrial[]
}

export interface LocksData {
  keys: LockKey[]
  /** ключ суда поворачивается, лишь если дроу не меньше этой доли, % */
  minShare: number
  /** столько запертых дел за год — Закрытая глубина */
  lockLimit: number
  people: Record<string, string>
  records: LockRecord[]
  rules: string[]
}

/** Дело идёт, если повёрнут ключ его области и ещё хоть один; ключ суда звучит лишь от minShare процентов */
export function evaluateLocks(data: LocksData, record: LockRecord, trials: LockTrial[] = []) {
  const share = trials.find((t) => t.share !== undefined)?.share ?? record.share
  const off = new Set(trials.flatMap((t) => t.off ?? []))
  const courtOn = share >= data.minShare
  const keyOf = (realm: LockCase['realm']) => data.keys.find((k) => k.realm === realm)!.id
  const cases = record.decisions.map((d) => {
    const added = trials.flatMap((t) => t.on ?? []).filter((o) => o.q === d.id).map((o) => o.key)
    const valid = [...new Set([...d.turned, ...added])].filter((k) => !off.has(k) && (k !== 'court' || courtOn))
    const pass = valid.includes(keyOf(d.realm)) && valid.length >= 2
    return { ...d, valid, pass }
  })
  const locked = cases.filter((c) => !c.pass).length
  return { cases, locked, closed: locked >= data.lockLimit, courtOn, share, off }
}

export function LocksView({ data, onOpen }: { data: LocksData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <LocksSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const REALM: Record<string, string> = { up: 'Верхнее', down: 'Нижнее', drow: 'дроу' }

function LocksSheet({ data, date, onOpen }: { data: LocksData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateLocks(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const holderOf: Record<string, { name: string; id: string }> = {
    prince: { name: record.prince, id: record.princeId },
    mother: { name: record.mother, id: record.motherId },
    court: { name: record.court, id: record.courtId },
  }
  const picked = selected ? r.cases.find((c) => c.id === selected) : undefined
  const open = r.cases.length - r.locked
  const keyFor = (id: string) => data.keys.find((k) => k.id === id)!

  return (
    <PowerScreen
      kind="locks"
      cls="gr"
      title="Совет трёх ключей в Хувудстаде"
      ruler={{ id: record.princeId, name: record.prince, role: r.closed ? 'князь, глубина закрыта' : 'князь, хранитель ключа Верхнего' }}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.closed ? 'Закрытая глубина' : r.locked ? 'Есть запертые дела' : 'Три запора согласны'}
      tone={r.closed ? 'bad' : r.locked ? 'warn' : 'ok'}
      stats={[
        { v: open, l: `дел открыто из ${r.cases.length}` },
        { v: r.locked, l: `заперто (с ${data.lockLimit} — Закрытая глубина)`, tone: r.closed ? 'bad' : r.locked ? 'warn' : 'ok' },
        { v: `${r.share}%`, l: `дроу в княжестве, суд звучит с ${data.minShare}%`, tone: r.courtOn ? 'ok' : 'warn' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 310" role="group" aria-label="Три ключа и дела, которым они нужны" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="310" rx="12" fill="#14111e" />
          {data.keys.map((k, i) => {
            const x = 75 + i * 150
            const dead = r.off.has(k.id) || (k.id === 'court' && !r.courtOn) || (k.id === 'court' && !record.court)
            return (
              <g key={k.id}>
                <circle cx={x} cy="42" r="26" fill={dead ? '#241f30' : k.color} stroke={dead ? '#4a4258' : '#fff'} strokeWidth="2" opacity={dead ? 0.6 : 1} />
                <path d={`M${x - 7} 36a7 7 0 1 1 14 0a7 7 0 0 1-14 0zM${x - 2} 43h4v18h-4zM${x + 2} 52h6v3h-6z`} fill={dead ? '#6a6078' : '#14111e'} />
                <text x={x} y="86" textAnchor="middle" fontSize="11" fontWeight="700" fill={dead ? '#8a809c' : k.color}>{k.name}</text>
                <text x={x} y="99" textAnchor="middle" fontSize="9" fill="#a89cbc">{k.label}{dead ? ' — спит' : ''}</text>
                <text x={x} y="111" textAnchor="middle" fontSize="9" fill="#a89cbc">{holderOf[k.id]?.name?.split(' ')[0] || 'суда ещё нет'}</text>
              </g>
            )
          })}
          {r.cases.map((c, i) => {
            const y = 128 + i * 34
            const on1 = selected === c.id
            return (
              <Hot key={c.id} expanded={on1} tip={`${c.text}: ${c.pass ? 'дело открыто' : 'дело заперто'}`} onClick={() => select(on1 ? null : c.id)}>
                <rect x="14" y={y} width="422" height="28" rx="8" fill={c.pass ? '#1f2c27' : '#2c1c24'} stroke={on1 ? '#fff' : c.pass ? '#4a8a6a' : '#8a4a5a'} strokeWidth={on1 ? 2 : 1} />
                {data.keys.map((k, j) => (
                  <circle key={k.id} cx={30 + j * 16} cy={y + 14} r="5.5" fill={c.valid.includes(k.id) ? k.color : 'none'} stroke={k.color} strokeWidth="1.2" />
                ))}
                <text x="84" y={y + 18} fontSize="10.5" fill="#ece6f6">{c.text.length > 50 ? c.text.slice(0, 49) + '…' : c.text}</text>
                <text x="398" y={y + 18} textAnchor="end" fontSize="9" fill="#a89cbc">{REALM[c.realm]}</text>
                {c.pass ? <text x="424" y={y + 19} textAnchor="end" fontSize="13">✓</text> : <Seal name="lock" x={417} y={y + 14} />}
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на дело: какие ключи повёрнуты и чего не хватает"
      picked={picked && (
        <>
          <h4>{picked.text}</h4>
          <p>Область: <b>{REALM[picked.realm]}</b>. Нужен ключ <b>{keyFor(data.keys.find((k) => k.realm === picked.realm)!.id).name}</b> и ещё один.</p>
          <p>Повёрнуто: {picked.valid.length ? picked.valid.map((k) => keyFor(k).name).join(', ') : 'ни одного'}. {picked.pass ? 'Дело открыто.' : 'Дело заперто до следующего года.'}</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Совет ключей' }}
      trouble={{
        text: `${data.lockLimit} запертых дела за год — Закрытая глубина: Нижнее княжество запирает тоннели, а князь правит лишь сверху. Ключ суда молчит, пока дроу меньше ${data.minShare}% народа.`,
        tone: r.closed ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Князь Верхнего княжества, Мать Привратниц Нижнего и старший судья дроу держат по ключу. Одним ключом дело не открыть: нужен ключ своей области и ещё любой.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Каждое дело относится к области: Верхнее, Нижнее или дроу.</li>
            <li>Смотрим, чьи ключи повернуты. Ключ суда считается, только если дроу не меньше десятой части народа.</li>
            <li>Если повёрнут ключ области и ещё хоть один — дело открыто. Иначе заперто.</li>
            <li>Три запертых дела за год — Закрытая глубина.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: пять дел, два заперты — жила Тихожилов (один ключ Матери) и отзыв стражи (один ключ князя). Если Мать уйдёт в склеп, запертыми окажутся ещё и наследница с жилой, и три дела закроют ворота.</p>
          <h4>Что может игрок</h4>
          <p>Уговорить князя повернуть ключ ради жилы, вернуть дроу доверие, поддержать Мать или судью, сорвать Совет, подкупить писаря, который «поворачивает» ключ князя.</p>
        </>
      }
    />
  )
}

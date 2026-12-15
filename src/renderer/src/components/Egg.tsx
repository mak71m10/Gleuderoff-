import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface EggRoot { id: string; name: string; color: string; head: string; entryId: string }
interface EggResult { best: number; broken: number; streak: number }
interface EggTrial {
  id: string
  label: string
  why: string
  /** выше этого уступа не поднимается никто */
  cap?: number
  /** подмена результата Рода: [лучший уступ, разбитых] */
  set?: Record<string, [number, number]>
  /** Роды, которым разрешена четвёртая весна */
  waive?: string[]
  /** лодки-свидетеля нет */
  blind?: boolean
}
interface EggRecord {
  year: number
  date: number
  roots: Record<string, EggResult>
  holder: string
  holderId: string
  note: string
  trials?: EggTrial[]
}

export interface EggData {
  roots: EggRoot[]
  ledges: number
  /** ниже этого уступа яйцо не засчитывается для Клюва */
  high: number
  /** сколько весен подряд можно держать Клюв */
  streakMax: number
  mother: { name: string; entryId: string }
  records: EggRecord[]
  rules: string[]
}

/** Клюв — у Рода с целым яйцом на самом высоком уступе (≥ high); три весны подряд нельзя; нет такого яйца или нет свидетеля — Пустое гнездо. */
export function evaluateEgg(data: EggData, record: EggRecord, trials: EggTrial[] = []) {
  const rows = data.roots.map((root, order) => {
    let { best, broken, streak } = record.roots[root.id] ?? { best: 0, broken: 0, streak: 0 }
    for (const t of trials) {
      if (t.cap !== undefined) best = Math.min(best, t.cap)
      const set = t.set?.[root.id]
      if (set) [best, broken] = set
      if (t.waive?.includes(root.id)) streak = 0
    }
    return { ...root, order, best, broken, streak, eligible: streak < data.streakMax }
  })
  const blind = trials.some((t) => t.blind)
  const pool = rows.filter((r) => r.eligible && r.best >= data.high)
  const winner = blind ? undefined : pool.reduce<(typeof rows)[number] | undefined>((top, r) => {
    if (!top) return r
    if (r.best !== top.best) return r.best > top.best ? r : top
    return r.broken < top.broken ? r : top
  }, undefined)
  return { rows, winner, empty: !winner, blind }
}

export function EggView({ data, onOpen }: { data: EggData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <EggSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function EggSheet({ data, date, onOpen }: { data: EggData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateEgg(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.empty ? 'Пустое гнездо: правит Мать Гнёзд' : 'Держатель Клюва' }
    : r.winner
      ? { id: r.winner.entryId, name: r.winner.head, role: 'Держатель Клюва' }
      : { id: data.mother.entryId, name: data.mother.name, role: 'Пустое гнездо: правит Мать Гнёзд' }
  const top = r.rows.reduce((m, row) => Math.max(m, row.eligible ? row.best : 0), 0)
  const ly = (n: number) => 290 - (n / data.ledges) * 240

  return (
    <PowerScreen
      kind="egg"
      cls="egg"
      title="Круг Старших на Столбе Матери"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.empty ? 'Пустое гнездо' : `Клюв: Род ${r.winner?.name}`}
      tone={r.empty ? 'bad' : r.winner && r.winner.streak >= data.streakMax - 1 ? 'warn' : 'ok'}
      stats={[
        { v: r.winner ? r.winner.best : top, l: `самый высокий уступ с целым яйцом (нужен ${data.high} или выше)`, tone: r.empty ? 'bad' : 'ok' },
        { v: r.rows.reduce((s, row) => s + row.broken, 0), l: 'разбитых яиц за подъём', tone: 'mute' },
        { v: r.rows.filter((row) => !row.eligible).length, l: 'Родов не допущено: три весны подряд' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 330" role="group" aria-label="Скала Звёздный Клюв с семью уступами и яйцами Родов" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="450" height="330" rx="12" fill="#101620" />
          <circle cx="226" cy="22" r="5" fill="#f4f0e0" /><text x="238" y="26" fontSize="10" fill="#c8d2e0">Звезда Клюва</text>
          <path d="M150 300 L190 90 L226 40 L262 90 L300 300 Z" fill="#2a3240" stroke="#4a5568" />
          <rect x="0" y="300" width="450" height="30" fill="#1a2a3c" />
          {Array.from({ length: data.ledges }, (_, i) => i + 1).map((n) => (
            <g key={n}>
              <line x1={150 + (n * 6)} x2={300 - (n * 6)} y1={ly(n)} y2={ly(n)} stroke={n >= data.high ? '#8a9ab8' : '#4a5568'} strokeDasharray={n >= data.high ? undefined : '3 3'} />
              <text x="38" y={ly(n) + 4} fontSize="10" fill="#8a9ab8">уступ {n}</text>
            </g>
          ))}
          {r.rows.map((row) => {
            const x = 318 + (row.order % 2) * 62
            const y = 60 + Math.floor(row.order / 2) * 78
            const on1 = selected === row.id
            const cx = 172 + row.order * 21
            const eggY = row.best > 0 ? ly(row.best) - 6 : 308
            const win = r.winner?.id === row.id
            return (
              <g key={row.id}>
                <line x1={cx} x2={cx} y1={eggY} y2="300" stroke={row.color} strokeDasharray="2 3" opacity="0.55" />
                <ellipse cx={cx} cy={eggY} rx="6" ry="8" fill={row.eligible ? row.color : 'none'} stroke={row.color} strokeWidth="1.5" opacity={row.best > 0 ? 1 : 0.35} />
                {row.broken > 0 && <path d={`M${cx + 9} ${eggY - 4}l4 4l-4 4`} stroke="#e07a6a" fill="none" />}
                <Hot expanded={on1} tip={`Род ${row.name}: яйцо с уступа ${row.best}, разбитых ${row.broken}`} onClick={() => select(on1 ? null : row.id)}>
                  <rect x={x} y={y} width="56" height="68" rx="8" fill="#1a2230" stroke={on1 ? '#fff' : win ? '#ffd45a' : '#33404f'} strokeWidth={on1 || win ? 2 : 1} />
                  <circle cx={x + 28} cy={y + 18} r="10" fill={row.color} />
                  <text x={x + 28} y={y + 40} textAnchor="middle" fontSize="10" fontWeight="700" fill={row.color}>{row.name}</text>
                  <text x={x + 28} y={y + 54} textAnchor="middle" fontSize="9" fill={row.eligible ? '#c8d2e0' : '#e07a6a'}>{row.eligible ? `весна ${row.streak + 1} из ${data.streakMax}` : 'три весны'}</text>
                  {win && <text x={x + 28} y={y + 22} textAnchor="middle" fontSize="12" fill="#101010">♛</text>}
                </Hot>
              </g>
            )
          })}
          <text x="225" y="323" textAnchor="middle" fontSize="9" fill="#8a9ab8">уступы 5–7 дают Клюв; ниже пятого целое яйцо не считается</text>
        </svg>
      }
      tap="Нажмите на Род: до какого уступа дошёл, сколько яиц разбито"
      picked={picked && (
        <>
          <h4>Род {picked.name}</h4>
          <p>Скалолаз дошёл до {picked.best > 0 ? <>уступа <b>{picked.best}</b></> : 'яйца не взял'}, разбито яиц <b>{picked.broken}</b>. {picked.eligible ? `Держал Клюв подряд ${picked.streak} весны.` : 'Три весны подряд: к Клюву не допущен.'} Глава Рода — <b>{picked.head}</b>.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>{picked.head} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Весенний подъём' }}
      trouble={{
        text: `Ни одного целого яйца выше четвёртого уступа, или нет лодки-свидетеля Рифлердера — Пустое гнездо: Клюва нет, год правит Мать Гнёзд.`,
        tone: r.empty ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Клюв на год получает Род, чей скалолаз принёс целое яйцо с самого высокого уступа скалы. Держатель водит клан на лов и в набег, делит соль и железо и говорит с Рифлердером.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Шесть Родов шлют на скалу по три скалолаза; считается самое высокое целое яйцо, донесённое до берега.</li>
            <li>Учитываются уступы с пятого по седьмой. Побеждает самый высокий; при равенстве — меньше разбитых яиц.</li>
            <li>Род, державший Клюв три весны подряд, на четвёртую не допускается.</li>
            <li>Нет яйца выше четвёртого уступа или нет свидетеля — Пустое гнездо.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: яйцо Поморника — с седьмого уступа, но это его четвёртая весна. Клюв достаётся Баклану: шестой уступ и ни одного разбитого.</p>
          <h4>Что может игрок</h4>
          <p>Подкупить лодочника-свидетеля, разрешить Поморнику четвёртую весну, закрыть уступы штормом или заменить крючья.</p>
        </>
      }
    />
  )
}

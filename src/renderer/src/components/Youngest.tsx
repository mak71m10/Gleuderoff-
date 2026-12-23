import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface YHouse { id: string; name: string; color: string; head: string; entryId: string }
interface YRow { elders: number; home: number; tribute: number }
interface YTrial { id: string; label: string; why: string; delta: Record<string, YRow> }
interface YRecord {
  year: number
  date: number
  houses: Record<string, YRow>
  holder: string
  holderId: string
  note: string
  trials?: YTrial[]
}

export interface YoungestData {
  houses: YHouse[]
  /** меньше стольки мужчин при очагах — Голый остров */
  bare: number
  mothers: { name: string; entryId: string }
  records: YRecord[]
  rules: string[]
}

/** Вес Дома = живые Старшие в море + десятая часть дани. Хозяин — Младший самого весомого Дома, где есть хоть один Старший; дома мужчин меньше bare — Голый остров. */
export function evaluateYoungest(data: YoungestData, record: YRecord, trials: YTrial[] = []) {
  const rows = data.houses.map((h, order) => {
    const base = record.houses[h.id] ?? { elders: 0, home: 0, tribute: 0 }
    const sum = trials.reduce((s, t) => ({
      elders: s.elders + (t.delta[h.id]?.elders ?? 0),
      home: s.home + (t.delta[h.id]?.home ?? 0),
      tribute: s.tribute + (t.delta[h.id]?.tribute ?? 0),
    }), base)
    const elders = Math.max(0, sum.elders)
    const home = Math.max(0, sum.home)
    const tribute = Math.max(0, sum.tribute)
    return { ...h, order, elders, home, tribute, weight: elders + Math.floor(tribute / 10) }
  })
  const pool = rows.filter((r) => r.elders > 0)
  const chief = pool.reduce<(typeof rows)[number] | undefined>((top, r) => (!top || r.weight > top.weight || (r.weight === top.weight && r.home > top.home) ? r : top), undefined)
  const homeTotal = rows.reduce((s, r) => s + r.home, 0)
  return { rows, chief, homeTotal, bare: homeTotal < data.bare }
}

export function YoungestView({ data, onOpen }: { data: YoungestData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <YoungestSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function YoungestSheet({ data, date, onOpen }: { data: YoungestData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateYoungest(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.bare ? 'Голый остров: правят Матери Берега' : 'Хозяин Острова' }
    : r.bare || !r.chief
      ? { id: data.mothers.entryId, name: data.mothers.name, role: 'Голый остров: правят Матери Берега' }
      : { id: r.chief.entryId, name: r.chief.head, role: 'Хозяин Острова' }

  return (
    <PowerScreen
      kind="youngest"
      cls="yng"
      title="Круг Младших в Хальвхауге"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.bare ? 'Голый остров' : r.homeTotal < data.bare + 8 ? 'Остров почти пуст' : 'Хозяин правит'}
      tone={r.bare ? 'bad' : r.homeTotal < data.bare + 8 ? 'warn' : 'ok'}
      stats={[
        { v: r.homeTotal, l: `мужчин при очагах (меньше ${data.bare} — Голый остров)`, tone: r.bare ? 'bad' : r.homeTotal < data.bare + 8 ? 'warn' : 'ok' },
        { v: r.chief?.weight ?? 0, l: 'вес первого Дома: Старшие в море и дань' },
        { v: r.rows.reduce((s, row) => s + row.elders, 0), l: 'Старших в море, вписанных в Книгу' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 330" role="group" aria-label="Шесть Домов: корабли старших в море и очаги младших" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="450" height="330" rx="12" fill="#101820" />
          <rect x="0" y="0" width="450" height="150" fill="#14283a" />
          <text x="16" y="18" fontSize="10" fill="#8ab0d0">В море: корабли Старших (каждый — один живой брат)</text>
          <rect x="0" y="150" width="450" height="180" fill="#1e1a14" />
          <text x="16" y="168" fontSize="10" fill="#c8a870">На берегу: очаги Младших и мужчины при очагах</text>
          {r.rows.map((row, i) => {
            const x = 12 + i * 72
            const on1 = selected === row.id
            const win = r.chief?.id === row.id && !r.bare
            return (
              <Hot key={row.id} expanded={on1} tip={`${row.name}: Старших ${row.elders}, дань ${row.tribute}, вес ${row.weight}`} onClick={() => select(on1 ? null : row.id)}>
                <rect x={x} y="26" width="66" height="116" rx="8" fill="#16304a" stroke={on1 ? '#fff' : win ? '#ffd45a' : '#24405a'} strokeWidth={on1 || win ? 2 : 1} />
                {Array.from({ length: row.elders }, (_, j) => (
                  <path key={j} d={`M${x + 8 + (j % 3) * 20} ${44 + Math.floor(j / 3) * 28}l14 0l-3 7h-8zM${x + 15 + (j % 3) * 20} ${34 + Math.floor(j / 3) * 28}v10l6 -2z`} fill={row.color} />
                ))}
                <text x={x + 33} y="138" textAnchor="middle" fontSize="9" fill="#8ab0d0">дань {row.tribute}</text>
                <rect x={x} y="176" width="66" height="132" rx="8" fill="#26201a" stroke={on1 ? '#fff' : win ? '#ffd45a' : '#3a3026'} strokeWidth={on1 || win ? 2 : 1} />
                <path d={`M${x + 33} 190 q-9 12 0 22 q9 -10 0 -22`} fill={row.color} />
                <rect x={x + 18} y="214" width="30" height="8" rx="2" fill="#4a3a2a" />
                {Array.from({ length: Math.min(row.home, 24) }, (_, j) => (
                  <circle key={j} cx={x + 10 + (j % 6) * 9.5} cy={236 + Math.floor(j / 6) * 10} r="3.4" fill={row.color} opacity="0.85" />
                ))}
                <text x={x + 33} y="290" textAnchor="middle" fontSize="10" fontWeight="700" fill={row.color}>{row.name}</text>
                <text x={x + 33} y="302" textAnchor="middle" fontSize="9" fill="#e8dcc0">вес {row.weight}</text>
                {win && <><Seal name="crown" x={x + 7} y={316} size={13} /><text x={x + 39} y="320" textAnchor="middle" fontSize="12" fill="#ffd45a">Хозяин</text></>}
              </Hot>
            )
          })}
          {r.bare && <text x="225" y="326" textAnchor="middle" fontSize="11" fill="#e07a6a">Голый остров: Хозяин не вправе созывать поход</text>}
        </svg>
      }
      tap="Нажмите на Дом: сколько Старших в море, сколько дани, кто Младший у очага"
      picked={picked && (
        <>
          <h4>Дом {picked.name}</h4>
          <p>Младший у очага — <b>{picked.head}</b>. Старших в море <b>{picked.elders}</b>, дань <b>{picked.tribute}</b> эйриров, мужчин при очаге <b>{picked.home}</b>. Вес Дома <b>{picked.weight}</b>.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>{picked.head} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Чтение Дальней Книги' }}
      trouble={{
        text: `При очагах меньше ${data.bare} мужчин — Голый остров: Хозяин не созывает поход, остров ведут Матери Берега, пока корабли не вернутся.`,
        tone: r.bare ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Остров принадлежит младшим сыновьям: очаг и земля — им, старшим — корабль и весло. Хозяин Острова — Младший самого весомого Дома.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Вес Дома — число живых Старших в море плюс десятая часть годовой дани в эйрирах.</li>
            <li>Хозяин — Младший Дома с наибольшим весом. Дом без единого Старшего в море Хозяином быть не может.</li>
            <li>Вернувшийся Старший очага не получает, вес Дома падает на него и его дань.</li>
            <li>При очагах меньше шестидесяти мужчин — Голый остров: правят Матери Берега.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: у Дома Бьёр семь Старших и 150 эйриров — вес 22 против 16 у Дома Хальв. Если бы Старшие Бьёр вернулись домой, Хозяином стал бы Хальвдан.</p>
          <h4>Что может игрок</h4>
          <p>Отправить или вернуть корабль, назначить Матерей, вычеркнуть мёртвых из Книги или раскрыть, чей хлеб в амбаре.</p>
        </>
      }
    />
  )
}

import { useState } from 'react'
import { useStore } from '../store'
import { Pic, TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'
import { FaceCard, MaskSwitch, type FaceData, type Mask } from './SecretFace'

/** Печать Литейщика: свой погреб-камера, свои расписки */
interface SalvoSeal { id: string; name: string; color: string; founder: string; entryId: string; chamber: string }
interface SalvoHolder { name: string; count: number; entryId?: string }
interface SalvoTrial {
  id: string
  label: string
  why: string
  /** держатель предъявляет расписки под печатью: [печать, сколько] */
  calls?: [string, number][]
  /** привезены залпы в погреб печати */
  stock?: Record<string, number>
  /** печать выдала новые расписки */
  issue?: Record<string, number>
}
interface SalvoRecord {
  year: number
  date: number
  /** на печать: залпов в погребе и расписок на руках */
  seals: Record<string, { stock: number; issued: number }>
  holders: SalvoHolder[]
  /** кастелян на виду */
  face: string
  faceId: string
  note: string
  trials?: SalvoTrial[]
}

export interface SalvosData {
  seals: SalvoSeal[]
  /** слово держится, пока залпов в погребе не меньше половины расписок (доля) */
  floor: number
  face: FaceData
  records: SalvoRecord[]
  rules: string[]
}

/**
 * Предъявленные расписки гасятся залпами своей печати, пока они есть; что не покрыто залпом — холостое.
 * Старший Литейщик — печать с лучшим покрытием (залпы / расписки); при равенстве — первая в списке.
 */
export function evaluateSalvos(data: SalvosData, record: SalvoRecord, trials: SalvoTrial[] = []) {
  const state = Object.fromEntries(data.seals.map((s) => [s.id, { ...(record.seals[s.id] ?? { stock: 0, issued: 0 }), blank: 0 }]))
  for (const t of trials) {
    for (const [id, n] of Object.entries(t.stock ?? {})) state[id].stock += n
    for (const [id, n] of Object.entries(t.issue ?? {})) state[id].issued += n
    for (const [id, n] of t.calls ?? []) {
      const paid = Math.min(n, state[id].stock, state[id].issued)
      state[id].stock -= paid
      state[id].issued -= paid
      state[id].blank += Math.min(n, state[id].issued + paid) - paid
    }
  }
  const rows = data.seals.map((s) => {
    const q = state[s.id]
    return { ...s, ...q, cover: q.issued === 0 ? q.stock : q.stock / q.issued }
  })
  const stock = rows.reduce((sum, r) => sum + r.stock, 0)
  const issued = rows.reduce((sum, r) => sum + r.issued, 0)
  const blank = rows.reduce((sum, r) => sum + r.blank, 0)
  const cover = issued === 0 ? stock : stock / issued
  const leader = rows.reduce((best, r) => (r.cover > best.cover ? r : best), rows[0])
  return { rows, stock, issued, blank, cover, leader, empty: blank > 0 || cover < data.floor, thin: cover < 1 }
}

export function SalvosView({ data, onOpen }: { data: SalvosData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <SalvosSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function SalvosSheet({ data, date, onOpen }: { data: SalvosData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const [mask, setMask] = useState<Mask>('secret')
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateSalvos(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const status = r.empty ? 'Холостой залп' : r.thin ? 'Заряд в долг' : 'Погреб полон'
  const tone = r.empty ? 'bad' : r.thin ? 'warn' : 'ok'
  const keeper = r.empty
    ? { id: null, name: 'Печати не держат слова', role: 'Холостой залп' }
    : { id: r.leader.entryId, name: r.leader.founder, role: `Старший Литейщик — ${r.leader.name}` }
  const pct = Math.round(r.cover * 100)

  const secret = (
    <Pic min={430}>
      <svg viewBox="0 0 450 330" role="group" aria-label="Погреб Дресфента: пять камер под пятью печатями" style={{ display: 'block', width: '100%', maxHeight: 'min(430px, 85vh)' }}>
        <rect width="450" height="330" rx="12" fill="#1a1510" />
        <path d="M0 70L60 50 90 62 130 36 170 58 215 28 262 56 300 40 350 60 400 44 450 66V330H0z" fill="#2c231a" />
        <path d="M168 58h62v-18h-10v8h-8v-8h-10v8h-8v-8h-10v8h-8v-8h-8z" fill="#5a4630" />
        <text x="199" y="36" textAnchor="middle" fontSize="9.5" fill="#e8d8b0">замок Верароне</text>
        <text x="20" y="96" fontSize="11" fill="#e8dcc0">Погреб в скале: ■ залп в камере, □ расписка на руках (пустая — не покрыта)</text>
        {r.rows.map((row, i) => {
          const x = 14 + i * 87
          const sel = selected === row.id
          const cells = Math.max(row.stock, row.issued)
          return (
            <Hot key={row.id} expanded={sel} tip={`${row.name}: залпов ${row.stock}, расписок ${row.issued}`} onClick={() => select(sel ? null : row.id)}>
              <rect x={x} y="106" width="80" height="170" rx="8" fill="#241d15" stroke={sel ? '#fff' : row.color} strokeWidth={sel ? 3 : 1.5} />
              <text x={x + 40} y="123" textAnchor="middle" fontSize="10.5" fontWeight="700" fill={row.color}>{row.name.replace(' печать', '')}</text>
              {Array.from({ length: cells }, (_, j) => {
                const cx = x + 8 + (j % 5) * 14
                const cy = 134 + Math.floor(j / 5) * 15
                const filled = j < row.stock
                const claimed = j < row.issued
                return <rect key={j} x={cx} y={cy} width="11" height="11" rx="2" fill={filled ? row.color : 'none'} stroke={claimed ? row.color : '#6a5a48'} strokeWidth="1.3" strokeDasharray={claimed && !filled ? '2 2' : undefined} opacity={filled || claimed ? 1 : 0.5} />
              })}
              <text x={x + 40} y="270" textAnchor="middle" fontSize="10" fill="#e8dcc0">{row.stock} / {row.issued}</text>
              {!r.empty && r.leader.id === row.id && <text x={x + 40} y="101" textAnchor="middle" fontSize="14" fill="#ffd45a">♛</text>}
              {row.blank > 0 && <text x={x + 40} y="290" textAnchor="middle" fontSize="10" fill="#e07a6a">холостых: {row.blank}</text>}
            </Hot>
          )
        })}
        <rect x="20" y="302" width="410" height="12" rx="6" fill="#2a2218" />
        <rect x="20" y="302" width={Math.min(410, 410 * Math.min(1, r.cover))} height="12" rx="6" fill={r.empty ? '#c0584a' : r.thin ? '#d6a548' : '#86b866'} />
        <line x1={20 + 410 * data.floor} x2={20 + 410 * data.floor} y1="296" y2="320" stroke="#fff" strokeWidth="2" />
        <text x={20 + 410 * data.floor} y="328" textAnchor="middle" fontSize="9.5" fill="#fff">половина</text>
        <text x="430" y="296" textAnchor="end" fontSize="10.5" fill="#e8dcc0">покрытие {pct}%</text>
      </svg>
    </Pic>
  )

  return (
    <PowerScreen
      kind="salvos"
      cls="df"
      title="Погреб Литейной ложи"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={status}
      tone={tone}
      stats={[
        { v: `${r.stock} / ${r.issued}`, l: 'залпов в погребе / расписок на руках', tone },
        { v: `${pct}%`, l: `покрытие (слово держится от ${Math.round(data.floor * 100)}%)` },
        { v: r.blank, l: 'холостых залпов: расписка не покрыта', tone: r.blank ? 'bad' : undefined },
      ]}
      wide
      min={0}
      picture={
        <>
          <MaskSwitch mask={mask} onChange={(m) => { setMask(m); select(null) }} secretLabel="Погреб: залпы и расписки" />
          {mask === 'face' ? <FaceCard face={data.face} onOpen={onOpen} /> : secret}
          {mask === 'secret' && (
            <ul className="sl-holders" aria-label="Кто держит расписки">
              {record.holders.map((h) => (
                <li key={h.name}>{h.entryId ? <button type="button" className="vl2-btn" onClick={() => onOpen(h.entryId!)}>{h.name}</button> : h.name}: <b>{h.count}</b></li>
              ))}
            </ul>
          )}
        </>
      }
      tap={mask === 'secret' ? 'Нажмите на камеру: чья печать, сколько залпов и расписок' : undefined}
      picked={mask === 'secret' && picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Литейщик <b>{picked.founder}</b>. В камере залпов <b>{picked.stock}</b>, расписок на руках <b>{picked.issued}</b>{picked.blank ? <>, не покрыто <b>{picked.blank}</b></> : null}. Покрытие печати: <b>{Math.round(picked.cover * 100)}%</b>.</p>
          <p>{picked.chamber}</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>{picked.founder} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Счёт Погреба' }}
      trouble={{
        text: `Залпов в Погребе меньше половины расписок, или хоть одна расписка предъявлена, а залпа для неё нет, — Холостой залп: дома узнают, что пушек у Ложи меньше, чем слов, и тайна Верароне становится долгом на виду.`,
        tone: r.empty ? 'bad' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>На виду Верароне держит кастелян и гарнизон. Тайно Ложей правит Старший Литейщик: у кого лучше покрыта печать, тот и держит ключ Погреба.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Пять Литейщиков выдают расписки: «один залп в назначенный день». Залпы лежат в камере своей печати.</li>
            <li>Покрытие — залпы, делённые на расписки. Старший — печать с лучшим покрытием.</li>
            <li>Предъявленная расписка гасится залпом своей печати; нет залпа — холостая.</li>
            <li>Всего залпов меньше половины расписок или есть холостая — Холостой залп.</li>
          </ol>
        </>
      }
    />
  )
}

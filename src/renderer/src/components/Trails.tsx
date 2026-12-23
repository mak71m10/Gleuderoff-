import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Trail { id: string; name: string; castle: string; color: string; master: string; masterId: string }
interface TrailTrial {
  id: string
  label: string
  why: string
  /** прибавка вех по тропам */
  hit: Record<string, number>
}
interface TrailRecord {
  year: number
  date: number
  standing: Record<string, number>
  emir: string
  emirId: string
  holder: string
  holderId: string
  note: string
  trials?: TrailTrial[]
}

export interface TrailsData {
  trails: Trail[]
  /** вех на каждой тропе */
  cairns: number
  /** сколько вех должно стоять, чтобы тропа была открыта */
  open: number
  /** сколько стёртых троп терпит эмир */
  limit: number
  records: TrailRecord[]
  rules: string[]
}

/** Тропа открыта, пока стоят не меньше open вех. Стёрто больше limit троп — Немые камни: правит Хозяин тропы с наибольшим числом вех. */
export function evaluateTrails(data: TrailsData, record: TrailRecord, trials: TrailTrial[] = []) {
  const rows = data.trails.map((t) => {
    let standing = record.standing[t.id] ?? 0
    for (const trial of trials) standing += trial.hit[t.id] ?? 0
    standing = Math.max(0, Math.min(data.cairns, standing))
    return { ...t, standing, fallen: data.cairns - standing, open: standing >= data.open }
  })
  const closed = rows.filter((r) => !r.open).length
  const thin = closed > data.limit
  const leader = rows.reduce((best, r) => (r.standing > best.standing ? r : best), rows[0])
  return { rows, closed, thin, leader, total: rows.reduce((sum, r) => sum + r.standing, 0) }
}

export function TrailsView({ data, onOpen }: { data: TrailsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <TrailsSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function TrailsSheet({ data, date, onOpen }: { data: TrailsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateTrails(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.thin ? 'Немые камни: правит Старший проводник' : 'Эмир Эль-Амура' }
    : r.thin
      ? { id: r.leader.masterId, name: r.leader.master, role: 'Немые камни: правит Старший проводник' }
      : { id: record.emirId, name: record.emir, role: 'Эмир Эль-Амура' }
  const all = data.trails.length * data.cairns

  return (
    <PowerScreen
      kind="trails"
      cls="lz-ea"
      title="Круг пяти Хозяев в Эль-Мираше"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.thin ? 'Немые камни' : r.closed === data.limit ? 'Эмир на краю' : 'Тропы слышат эмира'}
      tone={r.thin ? 'bad' : r.closed === data.limit ? 'warn' : 'ok'}
      stats={[
        { v: r.closed, l: `троп стёрто (эмира слышат, пока ≤ ${data.limit})`, tone: r.thin ? 'bad' : r.closed === data.limit ? 'warn' : 'ok' },
        { v: `${r.total}/${all}`, l: 'вех стоит' },
        { v: r.rows.filter((x) => x.open).length, l: `троп открыто из ${data.trails.length}` },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 290" role="group" aria-label="Пять троп и каменные вехи на них" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="290" rx="12" fill="#1a1710" />
          <text x="20" y="24" fontSize="11" fill="#e8dcc0">Пять троп: стоящая веха — залитый камень, упавшая — серая</text>
          <text x="436" y="24" textAnchor="end" fontSize="10" fill="#fff1c4">нужно стоять: {data.open} из {data.cairns}</text>
          {r.rows.map((row, i) => {
            const y = 36 + i * 49
            const on1 = selected === row.id
            return (
              <Hot key={row.id} expanded={on1} tip={`${row.name} тропа: стоит ${row.standing} из ${data.cairns}`} onClick={() => select(on1 ? null : row.id)}>
                <rect x="14" y={y} width="422" height="42" rx="8" fill="#211c14" stroke={on1 ? '#fff' : row.open ? '#3a3226' : '#6a3a2a'} strokeWidth={on1 ? 2 : 1} />
                <text x="22" y={y + 17} fontSize="11" fontWeight="700" fill={row.color}>{row.name}</text>
                <text x="22" y={y + 32} fontSize="8.5" fill="#b8a888">{row.castle}</text>
                <path d={`M96 ${y + 36}h300`} stroke="#3a3226" strokeWidth="1.5" strokeDasharray="3 3" />
                {Array.from({ length: data.cairns }, (_, j) => {
                  const up = j < row.standing
                  const x = 100 + j * 25
                  return up
                    ? <path key={j} d={`M${x} ${y + 36}l7 -20l7 20z M${x + 3} ${y + 28}h8`} fill={row.color} stroke="#0e0a06" strokeWidth="0.8" />
                    : <path key={j} d={`M${x} ${y + 36}l14 -3l-1 3z`} fill="none" stroke="#7a6a58" strokeWidth="1.2" opacity="0.7" />
                })}
                {r.thin && r.leader.id === row.id && <Seal name="crown" x={421} y={y + 12} size={14} />}
                {!row.open && <text x="428" y={y + 34} textAnchor="end" fontSize="9" fill="#e87a6a">стёрта</text>}
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на тропу: сколько вех стоит и кто её Хозяин"
      picked={picked && (
        <>
          <h4>{picked.name} тропа</h4>
          <p>Замок {picked.castle}. Стоит <b>{picked.standing}</b> вех из {data.cairns}, упало <b>{picked.fallen}</b>. {picked.open ? 'Тропа открыта.' : 'Тропа стёрта: караванов нет, замок без пошлин.'}</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.masterId)}>{picked.master} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Окликание камней' }}
      trouble={{
        text: `Стёрто больше ${data.limit} троп — Немые камни: эмира никто не слышит, правит Хозяин той тропы, где стоит больше вех.`,
        tone: r.thin ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Эль-Амуром правит эмир, пока горные тропы живы: каждую держит свой род проводников, а каждый род владеет замком на своей тропе. Упали вехи — упала и власть эмира.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>На каждой из пяти троп стоят двенадцать вех. Считаем, сколько уцелело после зимы.</li>
            <li>Стоят восемь и больше — тропа открыта. Меньше — стёрта.</li>
            <li>Стёрто не больше двух троп — эмир правит. Три и больше — Немые камни.</li>
            <li>В Немые камни правит Хозяин, у кого стоит больше вех; при равенстве — первый по списку.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: на Перевальной тропе шесть вех, на Морской семь — стёрты две тропы, на самом краю. Упадут ещё три вехи на Хлебной — и правит уже Мунира: у неё стоят десять.</p>
          <h4>Что может игрок</h4>
          <p>Нанять камнеукладчиков, выпросить рабочих у Офира, поймать Зухру на плате от Джаки, заставить Бахтияра убрать людей мытаря или выйти на обход и окликнуть камни самому.</p>
        </>
      }
    />
  )
}

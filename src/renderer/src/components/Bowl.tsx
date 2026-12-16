import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface BowlWho { id: string; name: string; weight: number }
interface BowlTrial {
  id: string
  label: string
  why: string
  pieces?: number
  caves?: number
  trolls?: number
  tyrantWeight?: number
}
interface BowlRecord {
  year: number
  date: number
  trolls: number
  caves: number
  /** каждый кусок кормит пятерых */
  pieces: number
  tyrant: BowlWho
  heir?: BowlWho
  challengers: BowlWho[]
  holder: string
  holderId: string
  holderName: string
  note: string
  trials?: BowlTrial[]
}

export interface BowlData {
  people: { id: string; name: string; entryId: string }[]
  records: BowlRecord[]
  rules: string[]
}

const MOUTHS_PER_PIECE = 5

/** Ворчащих — большее из двух: без пещеры или без куска. Больше трети — Ночь Дубины, правит самый тяжёлый удар. */
export function evaluateBowl(record: BowlRecord, trials: BowlTrial[] = []) {
  let { trolls, caves, pieces } = record
  let tyrantWeight = record.tyrant.weight
  for (const t of trials) {
    trolls += t.trolls ?? 0
    caves += t.caves ?? 0
    pieces += t.pieces ?? 0
    tyrantWeight += t.tyrantWeight ?? 0
  }
  trolls = Math.max(1, trolls)
  pieces = Math.max(0, pieces)
  const outside = Math.max(0, trolls - caves)
  const hungry = Math.max(0, trolls - pieces * MOUTHS_PER_PIECE)
  const grumblers = Math.min(trolls, Math.max(outside, hungry))
  const night = grumblers * 3 > trolls
  const heirWeight = record.heir ? Math.max(record.heir.weight, Math.ceil((tyrantWeight * 2) / 3)) : 0
  const clubs: (BowlWho & { role: string })[] = [
    { ...record.tyrant, weight: tyrantWeight, role: 'Самый Сильный' },
    ...(record.heir ? [{ ...record.heir, weight: heirWeight, role: 'сын с отцовской дубиной' }] : []),
    ...record.challengers.map((c) => ({ ...c, role: 'претендент' })),
  ]
  const strongest = clubs.reduce((best, c) => (c.weight > best.weight ? c : best), clubs[0])
  const holder = night ? strongest : clubs[0]
  return { trolls, caves, pieces, outside, hungry, grumblers, night, clubs, holder, tyrantWeight }
}

const BAR = 380

export function BowlView({ data, onOpen }: { data: BowlData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <BowlSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function BowlSheet({ data, date, onOpen }: { data: BowlData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateBowl(record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const entry = (id: string) => data.people.find((p) => p.id === id)?.entryId ?? ''
  const maxWeight = Math.max(12, ...r.clubs.map((c) => c.weight))
  const picked = selected ? r.clubs.find((c) => c.id === selected) : undefined
  const share = Math.round((r.grumblers / r.trolls) * 100)
  const keeper = !active.length
    ? { id: record.holderId, name: record.holderName, role: r.night ? 'взял дубину в Ночь' : 'держит Большую Миску' }
    : { id: entry(r.holder.id), name: r.holder.name, role: r.night ? 'берёт дубину в Ночь' : 'держит Большую Миску' }
  const broke = active.filter((t) => t.id)

  return (
    <PowerScreen
      kind="bowl"
      cls="ug"
      title="Большая Миска Углука"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{broke.map((t) => t.why).join(' ')}</> : record.note}
      status={r.night ? 'Ночь Дубины' : 'Миска держит'}
      tone={r.night ? 'bad' : share * 3 > 90 ? 'warn' : 'ok'}
      stats={[
        { v: r.grumblers, l: `ворчащих из ${r.trolls} (${share}%)`, tone: r.night ? 'bad' : share >= 30 ? 'warn' : 'ok' },
        { v: r.pieces * MOUTHS_PER_PIECE, l: `ртов накормлено: ${r.pieces} кусков по пять` },
        { v: r.caves, l: 'мест в пещерах' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 300" role="group" aria-label="Пещеры, куски Миски, ворчащие и дубины претендентов" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="300" rx="12" fill="#1b1610" />
          <text x="20" y="26" fontSize="11" fill="#d8c8a0">Пещеры</text>
          <rect x="20" y="32" width={BAR} height="14" rx="7" fill="#2c2418" />
          <rect x="20" y="32" width={Math.min(BAR, (BAR * Math.min(r.caves, r.trolls)) / r.trolls)} height="14" rx="7" fill="#b08a48" />
          <text x="20" y="64" fontSize="11" fill="#d8c8a0">Куски Миски (по пять ртов)</text>
          <rect x="20" y="70" width={BAR} height="14" rx="7" fill="#2c2418" />
          <rect x="20" y="70" width={Math.min(BAR, (BAR * Math.min(r.pieces * MOUTHS_PER_PIECE, r.trolls)) / r.trolls)} height="14" rx="7" fill="#c8602c" />
          <text x="20" y="102" fontSize="11" fill="#d8c8a0">Ворчащие — третья доля отмечена чертой</text>
          <rect x="20" y="108" width={BAR} height="18" rx="9" fill="#2c2418" />
          <rect x="20" y="108" width={(BAR * r.grumblers) / r.trolls} height="18" rx="9" fill={r.night ? '#d85a4a' : share >= 30 ? '#d8a040' : '#7ab070'} />
          <path d={`M${20 + BAR / 3} 100v34`} stroke="#fff1c4" strokeWidth="2" strokeDasharray="4 3" />
          <text x={20 + BAR / 3 + 4} y="142" fontSize="10" fill="#fff1c4">треть</text>
          <text x="20" y="170" fontSize="11" fill="#d8c8a0">Дубины (удар): чем выше, тем сильнее</text>
          {r.clubs.map((c, i) => {
            const x = 40 + i * (BAR / Math.max(3, r.clubs.length))
            const h = (c.weight / maxWeight) * 90
            const crown = c.id === r.holder.id
            const on1 = selected === c.id
            return (
              <Hot key={c.id} expanded={on1} tip={`${c.name}: удар ${c.weight}`} onClick={() => select(on1 ? null : c.id)}>
                <rect x={x} y={270 - h} width="36" height={h} rx="6" fill={crown ? '#d8a040' : '#6a5a40'} stroke={on1 ? '#fff' : '#120e08'} strokeWidth={on1 ? 2 : 1} />
                <text x={x + 18} y={270 - h - 5} textAnchor="middle" fontSize="12" fontWeight="700" fill="#f4e8c8">{c.weight}</text>
                {crown && <text x={x + 18} y={270 - h - 19} textAnchor="middle" fontSize="15" fill="#ffd45a">♛</text>}
                <text x={x + 18} y="286" textAnchor="middle" fontSize="8.5" fill="#d8c8a0">{c.name.split(' ')[0]}</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на дубину: чья она и что у неё в Ночь"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Удар <b>{picked.weight}</b>, {picked.role}. {r.night
            ? picked.id === r.holder.id ? 'В Ночь Дубины его удар тяжелее всех.' : 'В Ночь Дубины его удар не самый тяжёлый.'
            : picked.id === r.holder.id ? 'Миска держит: он остаётся Самым Сильным, как бы ни ударяли другие.' : 'Пока Миска держит, этот удар не решает ничего.'}</p>
          {entry(picked.id) && <button type="button" className="vl2-btn" onClick={() => onOpen(entry(picked.id))}>{picked.name} →</button>}
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Пересчёт ворчащих' }}
      trouble={{
        text: 'Ворчащих больше трети — Ночь Дубины: власть берёт самый тяжёлый удар, и никакая Миска это не отменит. Сын с отцовской дубиной считается не слабее двух третей её веса.',
        tone: r.night ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Самый Сильный держит дубину, пока в Углуке не больше трети ворчащих. Ворчит тот, кому не хватило пещеры или куска из Большой Миски; из этих двух чисел берут большее.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Считаем пещерных мест и кусков в Миске. Один кусок кормит пятерых.</li>
            <li>Без пещеры — троллей минус места. Без куска — троллей минус пять на каждый кусок.</li>
            <li>Большее из двух чисел — ворчащие. Умножаем на три и сравниваем со всеми троллями.</li>
            <li>Не больше трети — Самый Сильный остаётся. Больше — Ночь Дубины: правит самый тяжёлый удар, при равенстве — прежний.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: шестьсот троллей, четыреста двадцать мест в пещерах, сто кусков. Без пещеры сто восемьдесят, без куска — сто. Ворчащих сто восемьдесят — меньше трети. Дролг ударяет сильнее Углукуглука, но Миска полна — дубина остаётся у Углукуглука. Если Ютэсия не заплатит, кусков станет семьдесят, голодных — двести пятьдесят, и Дролг выиграет Ночь.</p>
          <h4>Что может игрок</h4>
          <p>Дать Миске новую добычу, раздать пещеры, поддержать сына, перекупить Дролга куском или выступить на стороне поляны. Мастер может подбросить Самому Сильному рану или лишнюю зиму.</p>
        </>
      }
    />
  )
}

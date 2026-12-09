import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface StoresCity { id: string; name: string; color: string; entryId: string; keeper: string }
interface StoresTrial {
  id: string
  label: string
  why: string
  /** ночной обоз: из города в город, в паях */
  moves?: { from: string; to: string; n: number }[]
  /** прибыль склада (урожай, добыча) */
  add?: { city: string; n: number }[]
  /** ревизор едет в другой город */
  visit?: string
  /** ревизор выехал раньше: обозы не успеют */
  blocks?: boolean
}
interface StoresRecord {
  year: number
  date: number
  /** лишние паи по городам, в порядке cities */
  stores: number[]
  /** город, где ревизор Хауссера считает амбары в этом году; пусто — ревизоров не пускали */
  visit: string
  inspector: string
  note: string
  trials?: StoresTrial[]
}

export interface StoresData {
  cities: StoresCity[]
  /** сколько лишних паёв допускается в проверяемом городе («на случай голода») */
  allowed: number
  /** сколько ночных обозов за год ревизор ещё не замечает */
  noiseLimit: number
  /** сумма лишних паёв, при которой можно объявлять День ключа */
  keyLimit: number
  /** паёв по уставу: стража 6 тысяч на три месяца */
  official: number
  records: StoresRecord[]
  rules: string[]
}

export type StoresOutcome = 'exposed' | 'tracks' | 'key' | 'quiet'

/**
 * Ревизия: считается склад только в проверяемом городе. Больше допуска — «Раскрытая опись».
 * Три и больше ночных обозов за год оставляют колею — «Лишние колеи». Иначе, если на всех складах
 * набралось на день ключа, граф может объявлять независимость.
 */
export function auditStores(data: StoresData, year: number, trials: StoresTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const stores: Record<string, number> = Object.fromEntries(data.cities.map((c, i) => [c.id, record.stores[i] ?? 0]))
  const blocked = trials.some((t) => t.blocks)
  let noise = 0
  for (const t of trials) for (const a of t.add ?? []) stores[a.city] += a.n
  for (const t of trials) {
    if (!t.moves?.length || blocked) continue
    noise += 1
    for (const m of t.moves) {
      const n = Math.min(m.n, stores[m.from])
      stores[m.from] -= n
      stores[m.to] += n
    }
  }
  const visit = trials.find((t) => t.visit)?.visit ?? record.visit
  const total = Object.values(stores).reduce((a, b) => a + b, 0)
  const surplus = visit ? stores[visit] : 0
  const outcome: StoresOutcome = visit && surplus > data.allowed ? 'exposed' : noise >= data.noiseLimit && visit ? 'tracks' : total >= data.keyLimit ? 'key' : 'quiet'
  return { stores, total, visit, surplus, noise, outcome, blocked }
}

export function StoresView({ data, onOpen }: { data: StoresData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <StoresSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const FLOOR = 238
const TOP = 70

function StoresSheet({ data, date, onOpen }: { data: StoresData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { stores, total, visit, noise, outcome, blocked } = auditStores(data, record.year, active)
  const city = (id: string) => data.cities.find((c) => c.id === id)!
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const max = Math.max(data.allowed * 3, ...Object.values(stores))
  const scale = (FLOOR - TOP) / max
  const picked = selected ? city(selected) : undefined
  const limitY = FLOOR - data.allowed * scale
  const status = { exposed: 'Раскрытая опись', tracks: 'Лишние колеи', key: 'Можно поворачивать ключ', quiet: record.visit ? 'Ревизия чиста' : 'Ревизоров нет' }[outcome]
  const tone = outcome === 'quiet' ? 'ok' : outcome === 'key' ? 'warn' : 'bad'

  return (
    <PowerScreen
      kind="quietStores"
      cls="mg"
      title="Тихие амбары"
      ruler={{ id: 'lore-mangenium-now', name: 'Граф Жан Наний Орнибуций', role: 'Граф: подати собирает сам' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={status}
      tone={tone}
      stats={[
        { v: visit ? stores[visit] : '—', l: visit ? `лишних паёв в ${city(visit).name} — допуск ${data.allowed}` : 'ревизор не приехал', tone: visit && stores[visit] > data.allowed ? 'bad' : undefined },
        { v: `${total} / ${data.keyLimit}`, l: 'паёв на всех складах до Дня ключа' },
        { v: `${noise} / ${data.noiseLimit}`, l: 'ночных обозов: на третьем колея видна', tone: noise >= data.noiseLimit ? 'bad' : undefined },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 450 312" role="group" aria-label="Четыре амбара графства: сколько лишних паёв в каждом и в какой город едет ревизор" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="312" rx="12" fill="#1e1c18" />
          <path d={`M12 ${limitY}H438`} stroke="#e0b25a" strokeDasharray="6 5" />
          <text x="438" y={limitY - 5} textAnchor="end" fontSize="9" fill="#e0b25a">допуск ревизору: {data.allowed}</text>
          {data.cities.map((c, i) => {
            const x = 62 + i * 108
            const n = stores[c.id]
            const h = Math.max(4, n * scale)
            const checked = visit === c.id
            const over = checked && n > data.allowed
            return (
              <Hot key={c.id} expanded={selected === c.id} tip={`${c.name}: ${n} лишних паёв`} onClick={() => select(selected === c.id ? null : c.id)}>
                <rect x={x - 34} y={FLOOR - h} width="68" height={h} rx="3" fill={c.color} stroke={over ? '#ff7a6a' : selected === c.id ? '#fff' : '#0d0b08'} strokeWidth={over || selected === c.id ? 2.5 : 1} />
                <path d={`M${x - 38} ${FLOOR - h}L${x} ${FLOOR - h - 14}L${x + 38} ${FLOOR - h}Z`} fill="#3a2d1c" stroke="#0d0b08" />
                <text x={x} y={FLOOR - h - 20} textAnchor="middle" fontSize="13" fontWeight="700" fill={over ? '#ff9c8c' : '#f1e6c8'}>{n}</text>
                <text x={x} y={FLOOR + 17} textAnchor="middle" fontSize="11.5" fill={c.color}>{c.name}</text>
                {checked && (
                  <g>
                    <path d={`M${x} 28V${FLOOR - h - 38}`} stroke="#c9d3e0" strokeDasharray="3 3" />
                    <rect x={x - 28} y="14" width="56" height="16" rx="3" fill="#2f3b4d" stroke="#c9d3e0" />
                    <text x={x} y="26" textAnchor="middle" fontSize="9.5" fill="#e9eef5">ревизор</text>
                  </g>
                )}
              </Hot>
            )
          })}
          <path d={`M12 ${FLOOR}H438`} stroke="#c9a45c" strokeWidth="2" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={400 + i * 14} cy="50" r="4.5" fill={i < noise ? '#e07a6a' : 'none'} stroke="#e07a6a" />
          ))}
          <text x="438" y="66" textAnchor="end" fontSize="8.5" fill="#b9a890">ночные обозы</text>
          <rect x="12" y="270" width="426" height="10" rx="5" fill="#2a2620" />
          <rect x="12" y="270" width={Math.min(1, total / data.keyLimit) * 426} height="10" rx="5" fill={total >= data.keyLimit ? '#e0b25a' : '#7a6a48'} />
          <text x="225" y="298" textAnchor="middle" fontSize="10" fill="#b9a890">
            {blocked ? 'ревизор выехал раньше: обозы не успели · ' : ''}лишних паёв {total} из {data.keyLimit} для Дня ключа
          </text>
        </svg>
      }
      tap="Нажмите на амбар: кто его держит и что в нём лежит"
      picked={picked && (
        <>
          <h4>Амбар: {picked.name}</h4>
          <p>Лишних паёв: <b>{stores[picked.id]}</b>. Хранитель — {picked.keeper}.</p>
          <p>{visit === picked.id ? (stores[picked.id] > data.allowed ? 'Ревизор считает именно этот амбар — и находит больше допуска.' : 'Ревизор считает этот амбар, но не находит лишнего.') : 'Сюда ревизор в этом году не едет: считать здесь могут только по уставу, раз в несколько лет.'}</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>Карточка →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: record.visit ? `Ревизия: ${city(record.visit).name}` : 'Без ревизии' }}
      trouble={{
        text: 'Если ревизор находит в своём городе больше допуска, это «Раскрытая опись»: Хауссер присылает пристава, граф откупается тремя десятками паёв, дочь Клара остаётся при дворе ещё на годы, а День ключа откладывается. Третий ночной обоз за год оставляет колею, и ревизор заметит её, даже если склад чист.',
        tone: outcome === 'quiet' || outcome === 'key' ? 'mute' : 'warn',
        children: (record.trials ?? []).map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>По Описи Жанны граф сам собирает подати и отдаёт Хауссеру готовую сумму. Что осталось сверх устава — «лишние паи»: месячный паёк на тысячу человек.</li>
            <li>По уставу страже в шесть тысяч положено {data.official} паёв. Всё остальное лежит в четырёх амбарах и по бумагам считается «запасом на случай голода».</li>
            <li>Раз в год Хауссер посылает ревизора в один город. Он считает только его амбар: больше {data.allowed} лишних паёв — раскрытая опись.</li>
            <li>Вторая канцелярия узнаёт город за три дня до приезда. Лишнее можно вывезти ночным обозом, но каждый обоз — шум, а {data.noiseLimit}-й оставляет колею.</li>
            <li>Когда на всех амбарах набирается {data.keyLimit} паёв (стража в пятнадцать тысяч на четыре месяца), граф вправе повернуть ключ: объявить независимость.</li>
          </ol>
          <h4>Что может игрок</h4>
          <p>Подкупить ревизора, узнать город раньше срока, перевезти обоз, замаскировать амбар под приют или сорвать ревизию беженским потоком.</p>
        </>
      }
    />
  )
}

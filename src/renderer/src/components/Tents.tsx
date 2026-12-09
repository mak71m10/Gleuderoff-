import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface TentsTrial { id: string; label: string; why: string; notches: number }
interface TentsRecord {
  year: number
  date: number
  notches: number
  /** красных лет подряд перед этим */
  prevRed: number
  /** продлила ли Мать Угольев второй красный год: null — вопрос не вставал */
  renewed: boolean | null
  note: string
  whiteName: string
  whiteId: string
  redName: string
  redId: string
  ruler: string
  rulerId: string
  trials?: TentsTrial[]
}

export interface TentsData {
  limits: { white: number; both: number }
  scale: number
  tents: { key: string; name: string; entryId: string }[]
  records: TentsRecord[]
  rules: string[]
}

/** Число зарубок за год решает, чей шатёр правит: белый, оба или красный; второй красный год подряд без продления гасит Красный шатёр. */
export function weighTents(data: TentsData, year: number, trials: TentsTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const notches = Math.max(0, record.notches + trials.reduce((s, t) => s + t.notches, 0))
  const raw: 'white' | 'both' | 'red' = notches <= data.limits.white ? 'white' : notches <= data.limits.both ? 'both' : 'red'
  const needsMother = raw === 'red' && record.prevRed >= 1
  const fallen = needsMother && record.renewed === false
  const mode: 'white' | 'both' | 'red' | 'fallen' = fallen ? 'fallen' : raw
  return { record, notches, mode, needsMother, holder: mode === 'red' ? 'red' : 'white' }
}

export function TentsView({ data, onOpen }: { data: TentsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <TentsSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const WORD = { white: 'Белый год', both: 'Оба шатра', red: 'Красный год', fallen: 'Красный шатёр сложен' }

function TentsSheet({ data, date, onOpen }: { data: TentsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<'white' | 'red' | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { notches, mode, needsMother, holder } = weighTents(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const rulerId = holder === 'red' ? record.redId : record.whiteId
  const rulerName = holder === 'red' ? record.redName : record.whiteName
  const step = 330 / data.scale
  const x = (n: number) => 60 + n * step
  const whiteUp = mode === 'white' || mode === 'both' || mode === 'fallen'
  const redUp = mode === 'red' || mode === 'both'

  return (
    <PowerScreen
      kind="tents"
      cls="orb-ar"
      title="Совет двух шатров"
      ruler={{ id: rulerId, name: rulerName, role: mode === 'both' ? 'Белый шатёр судит, Красный водит караулы' : holder === 'red' ? 'Бранный вождь' : 'Мирный вождь' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={WORD[mode]}
      tone={mode === 'white' ? 'ok' : mode === 'both' ? 'warn' : 'bad'}
      stats={[
        { v: notches, l: 'красных зарубок за год', tone: mode === 'white' ? 'ok' : 'warn' },
        { v: `${data.limits.white}/${data.limits.both + 1}`, l: 'пороги: Белый / Красный год' },
        { v: needsMother ? (record.renewed === false ? 'нет' : 'да') : '—', l: 'продление Матери Угольев', tone: needsMother ? 'warn' : 'mute' },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 450 220" role="group" aria-label="Шкала зарубок и два шатра: белый слева, красный справа" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="450" height="220" rx="12" fill="#1c1a1e" />
          <rect x={x(0)} y="120" width={x(data.limits.white + 1) - x(0)} height="22" fill="#d8d2bc" opacity="0.7" />
          <rect x={x(data.limits.white + 1)} y="120" width={x(data.limits.both + 1) - x(data.limits.white + 1)} height="22" fill="#b88a50" opacity="0.7" />
          <rect x={x(data.limits.both + 1)} y="120" width={x(data.scale) - x(data.limits.both + 1)} height="22" fill="#a8362f" opacity="0.8" />
          {Array.from({ length: data.scale }, (_, i) => (
            <path key={i} d={`M${x(i) + step / 2} 112v38`} stroke={i < notches ? '#fff' : '#44424a'} strokeWidth={i < notches ? 3 : 1.5} />
          ))}
          <text x={x(1)} y="165" textAnchor="middle" fontSize="10" fill="#e0dcc8">мир</text>
          <text x={x(5)} y="165" textAnchor="middle" fontSize="10" fill="#e0c090">оба</text>
          <text x={x(9)} y="165" textAnchor="middle" fontSize="10" fill="#e8a090">война</text>
          <text x={x(Math.min(notches, data.scale) - 0.5) + step / 2} y="108" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">{notches}</text>
          {(['white', 'red'] as const).map((k) => {
            const cx = k === 'white' ? 80 : 370
            const up = k === 'white' ? whiteUp : redUp
            return (
              <Hot key={k} expanded={selected === k} tip={`${k === 'white' ? 'Белый' : 'Красный'} шатёр: ${up ? 'у власти' : 'лишь стоит'}`} onClick={() => select(selected === k ? null : k)}>
                <path d={`M${cx - 38} 94L${cx} 30L${cx + 38} 94z`} fill={k === 'white' ? '#e8e2d0' : '#8a2a28'} opacity={up ? 1 : 0.35} stroke={selected === k ? '#fff' : '#0e0c10'} strokeWidth="2" />
                <path d={`M${cx} 94v-26`} stroke="#0e0c10" strokeWidth="2" />
                {up && <circle cx={cx} cy="22" r="5" fill="#ffd45a" />}
              </Hot>
            )
          })}
          <text x="225" y="200" textAnchor="middle" fontSize="10" fill="#b9b4c4">зарубки на межевых столбах за год</text>
        </svg>
      }
      tap="Нажмите на шатёр: кто его держит"
      picked={selected && (
        <>
          <h4>{selected === 'white' ? 'Белый шатёр' : 'Красный шатёр'}</h4>
          <p>{selected === 'white' ? `Мирный вождь: ${record.whiteName}. Судит, торгует, держит рынок.` : `Бранный вождь: ${record.redName}. Водит караулы и берёт пошлину с границы.`}</p>
          <p>В {record.year} г. зарубок: {notches}.</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Год на границе' }}
      trouble={{
        text: 'Семь зарубок и больше — Красный год. Если он второй подряд, Мать Угольев должна продлить его; отказ складывает Красный шатёр.',
        tone: mode === 'white' ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>За год зарубщики отмечают на межевых столбах каждую пролитую кровь при трёх свидетелях.</li>
            <li>Две зарубки и меньше — Белый год; от трёх до шести — правят оба; семь и больше — Красный.</li>
            <li>Красный год подряд с продления Матери Угольев; без него Красный шатёр складывают.</li>
          </ol>
          <h4>Пример</h4>
          <p>В 1010 году шесть зарубок: правят оба шатра. Ещё одна, и Закук получит весь закон.</p>
          <h4>Что может игрок</h4>
          <p>Оспорить зарубку, поднять набег, подкупить зарубщика, уговорить Мать Угольев.</p>
        </>
      }
    />
  )
}

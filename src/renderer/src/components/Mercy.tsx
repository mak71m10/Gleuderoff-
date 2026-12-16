import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface MercyTrial { id: string; label: string; why: string; sentences?: number; pardons?: number }
interface MercyRecord {
  year: number
  date: number
  sentences: number
  pardons: number
  /** записан ли на Магистра прошлый год */
  strike: boolean
  ruler: string
  rulerId: string
  note: string
  trials?: MercyTrial[]
}

export interface MercyData {
  low: number
  high: number
  records: MercyRecord[]
  rules: string[]
}

/** Доля милостей года: ниже low — каменный год, выше high — мягкий; два плохих года подряд — Магистра снимают */
export function weighMercy(data: MercyData, year: number, trials: MercyTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const sentences = record.sentences + trials.reduce((s, t) => s + (t.sentences ?? 0), 0)
  const pardons = record.pardons + trials.reduce((s, t) => s + (t.pardons ?? 0), 0)
  // сравнение целыми числами: ровно треть и ровно седьмая доля — в мере
  const state: 'stone' | 'ok' | 'soft' =
    pardons * 7 < sentences ? 'stone' : pardons * 3 > sentences ? 'soft' : 'ok'
  return { sentences, pardons, state, deposed: state !== 'ok' && record.strike }
}

export function MercyView({ data, onOpen }: { data: MercyData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <MercySheet key={date} data={data} date={date} onOpen={onOpen} />
}

const COLS = 12

function MercySheet({ data, date, onOpen }: { data: MercyData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<'stone' | 'gold' | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { sentences, pardons, state, deposed } = weighMercy(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  // коридор: меньше всего и больше всего милостей при этом числе приговоров
  const min = Math.ceil(sentences * data.low - 1e-9)
  const max = Math.floor(sentences * data.high + 1e-9)
  const share = sentences ? pardons / sentences : 0
  const x = (v: number) => 20 + Math.min(v, 0.5) * 820
  const word = deposed ? 'Магистра снимают' : state === 'ok' ? 'Милость в меру' : state === 'stone' ? 'Каменный год' : 'Мягкий год'
  const rows = Math.ceil(sentences / COLS)

  return (
    <PowerScreen
      kind="mercy"
      cls="zo"
      title="Собор семи Хранителей Скрижали"
      ruler={deposed ? { id: '', name: 'Кресло Магистра пустеет', role: 'Собор выбирает другого' } : { id: record.rulerId, name: record.ruler, role: 'Магистр Ордена Порядка' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={word}
      tone={deposed ? 'bad' : state === 'ok' ? 'ok' : 'warn'}
      stats={[
        { v: pardons, l: `помилованных из ${sentences}` },
        { v: `${min}–${max}`, l: 'мера на это число приговоров' },
        { v: record.strike ? 1 : 0, l: 'плохих лет уже записано', tone: record.strike ? 'warn' : 'ok' },
      ]}
      min={430}
      picture={
        <svg viewBox={`0 0 450 ${150 + rows * 18}`} role="group" aria-label="Камни приговоров года: золотые — помилованные; сверху мера от седьмой до трети" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="450" height={150 + rows * 18} rx="12" fill="#1d1f26" />
          <rect x={x(0)} y="30" width={x(data.low) - x(0)} height="18" fill="#5a5560" />
          <rect x={x(data.low)} y="30" width={x(data.high) - x(data.low)} height="18" fill="#3f6a4a" />
          <rect x={x(data.high)} y="30" width={x(0.5) - x(data.high)} height="18" fill="#7a4a3a" />
          <text x={(x(0) + x(data.low)) / 2} y="22" textAnchor="middle" fontSize="10" fill="#b9b4c4">камень</text>
          <text x={(x(data.low) + x(data.high)) / 2} y="22" textAnchor="middle" fontSize="10" fill="#9fd0ab">мера: 1/7 … 1/3</text>
          <text x={(x(data.high) + x(0.5)) / 2} y="22" textAnchor="middle" fontSize="10" fill="#e0a090">потачка</text>
          <path d={`M${x(share)} 52l-8 12h16z`} fill="#ffd45a" />
          <path d={`M${x(share)} 28v22`} stroke="#fff" strokeWidth="2" />
          <text x={x(share)} y="78" textAnchor="middle" fontSize="12" fontWeight="700" fill="#f4eee0">{Math.round(share * 100)}%</text>
          {(['gold', 'stone'] as const).map((kind) => (
            <Hot key={kind} expanded={selected === kind} tip={kind === 'gold' ? `Помилованные: ${pardons}` : `Приговорённые без милости: ${sentences - pardons}`} onClick={() => select(selected === kind ? null : kind)}>
              {Array.from({ length: sentences }, (_, i) => i).filter((i) => (i < pardons) === (kind === 'gold')).map((i) => (
                <ellipse key={i} cx={50 + (i % COLS) * 32} cy={100 + Math.floor(i / COLS) * 18} rx="12" ry="7" fill={kind === 'gold' ? '#e0b84a' : '#6a6670'} stroke={selected === kind ? '#fff' : '#0e0f14'} />
              ))}
            </Hot>
          ))}
          <text x="225" y={140 + rows * 18} textAnchor="middle" fontSize="10" fill="#b9c2cf">камни — приговорённые, золотые крошки — помилованные</text>
        </svg>
      }
      tap="Нажмите на камень: что значит милость и приговор"
      picked={selected && (
        <>
          <h4>{selected === 'gold' ? 'Помилованные' : 'Приговорённые'}</h4>
          <p>{selected === 'gold'
            ? 'Магистр кладёт самородок на камень — и семь строк Лето больше не тронут этого человека. Помилованный носит железный браслет.'
            : 'Приговор по Скрижали исполняется так, как записан. Смягчить его может только милость.'}</p>
          <p>В {record.year} г.: приговоров {sentences}, помилованных {pardons}.</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Год суда' }}
      trouble={{
        text: 'Два года подряд вне меры — каменные или мягкие, неважно — и семь Хранителей уводят Магистра с горы.',
        tone: state === 'ok' ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>За год складываем все приговоры суда Скрижали.</li>
            <li>Помиловать надо не меньше каждого седьмого и не больше каждого третьего.</li>
            <li>Год вне меры записывается на Магистра; второй подряд — его снимают.</li>
          </ol>
          <h4>Пример</h4>
          <p>60 приговоров: мера — от 9 до 20 милостей. В 1010 году их 19, а прошлый год был мягким: ещё две милости — и Лорен уйдёт.</p>
          <h4>Что может игрок</h4>
          <p>Просить милости или отказать в ней, привести осуждённых, вскрыть выдуманные приговоры, купить место в трети.</p>
        </>
      }
    />
  )
}

import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Family { name: string; dwarf: boolean; coast: boolean; mountain: boolean }
interface CauldronTrial {
  id: string
  label: string
  why: string
  all?: number
  mine?: number
  burn?: number
  gift?: number
  need?: number
}
interface CauldronRecord {
  year: number
  date: number
  tax: number
  /** достаток дворов по порядку families, в гривнах */
  wealth: number[]
  ruler: string
  rulerId: string
  note: string
  trials?: CauldronTrial[]
}

export interface CauldronsData {
  need: number
  half: number
  families: Family[]
  records: CauldronRecord[]
  rules: string[]
}

/** Двор, чей достаток меньше подати, переворачивает котёл и не платит */
export function evaluateCauldrons(data: CauldronsData, year: number, tax?: number, trials: CauldronTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const levy = tax ?? record.tax
  const sum = (pick: (t: CauldronTrial) => number | undefined) => trials.reduce((total, t) => total + (pick(t) ?? 0), 0)
  const burned = new Set(data.families.map((f, i) => (f.coast ? i : -1)).filter((i) => i >= 0).slice(0, sum((t) => t.burn)))
  const pots = data.families.map((family, i) => {
    const wealth = burned.has(i) ? 0 : Math.max(0, record.wealth[i] + sum((t) => t.all) + (family.mountain ? sum((t) => t.mine) : 0))
    return { ...family, wealth, burned: burned.has(i), turned: wealth < levy }
  })
  const turned = pots.filter((p) => p.turned).length
  const collected = levy * (pots.length - turned) + sum((t) => t.gift)
  const need = data.need + sum((t) => t.need)
  return { tax: levy, pots, turned, collected, need, broken: turned >= data.half, enough: collected >= need }
}

const POT = 'M-15 -8H15L12 6Q10 12 0 12Q-10 12 -12 6Z'

export function CauldronsView({ data, onOpen }: { data: CauldronsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <CauldronSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function CauldronSheet({ data, date, onOpen }: { data: CauldronsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<number | null>(null)
  const [on, setOn] = useState<string[]>([])
  const [levy, setLevy] = useState<number | null>(null)
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { tax, pots, turned, collected, need, broken, enough } = evaluateCauldrons(data, record.year, levy ?? undefined, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]); setLevy(null) }
  const picked = selected === null ? undefined : pots[selected]
  const own = tax === record.tax && !active.length

  return (
    <PowerScreen
      kind="cauldrons"
      cls="gt"
      title="Рада у сорока котлов"
      ruler={broken
        ? { id: record.rulerId, name: record.ruler, role: 'булаву ломают — Рада выбирает нового' }
        : { id: record.rulerId, name: record.ruler, role: record.year < 1002 ? 'держит трон' : 'держит булаву' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : own ? record.note : `Подать ${tax} гривен с двора вместо ${record.tax}.`}
      status={broken ? 'Булава сломана' : enough ? 'Войску хватает' : 'В поход — только охотники'}
      tone={broken ? 'bad' : enough ? 'ok' : 'warn'}
      stats={[
        { v: `${turned} из ${pots.length}`, l: `котлов дном вверх (${data.half} — конец)`, tone: broken ? 'bad' : turned > data.half - 8 ? 'warn' : 'ok' },
        { v: collected, l: `гривен собрано (нужно ${need})`, tone: enough ? 'ok' : 'warn' },
        { v: tax, l: 'гривен с каждого двора' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 292" role="group" aria-label="Сорок котлов на площади: перевёрнутые — дворы, которым подать не по силам" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="292" rx="12" fill="#1a1a1e" />
          {pots.map((p, i) => {
            const x = 36 + (i % 8) * 54
            const y = 30 + Math.floor(i / 8) * 54
            const color = p.burned ? '#2a2624' : p.dwarf ? '#c4723c' : '#c9a23c'
            return (
              <Hot key={p.name} expanded={selected === i} tip={`${p.name}: ${p.turned ? 'котёл перевёрнут' : 'платит'}`} onClick={() => select(selected === i ? null : i)}>
                <rect x={x - 26} y={y - 22} width="52" height="52" rx="6" fill={selected === i ? '#33323c' : 'transparent'} />
                <g transform={`translate(${x} ${y}) rotate(${p.turned ? 180 : 0})`}>
                  <path d={POT} fill={p.turned ? '#4a3a36' : color} stroke={p.turned ? '#e07a6a' : '#2b1c10'} strokeWidth="1.4" />
                  <path d="M-17 -8H17" stroke={p.turned ? '#e07a6a' : '#f1dfae'} strokeWidth="2.5" />
                </g>
                <text x={x} y={y + 27} textAnchor="middle" fontSize="8" fill={p.turned ? '#e8a090' : '#bdb9ac'}>{p.name.split(' ')[0]}</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на котёл: сколько двор может поднять. Подать меняется под картинкой"
      picked={picked && (
        <>
          <h4>Двор: {picked.name}</h4>
          <p>{picked.dwarf ? 'Дварфский род.' : 'Златайский род.'} Поднимет не больше <b>{picked.wealth}</b> гривен{picked.burned ? ' — двор сожжён' : ''}.</p>
          <p>{picked.turned ? 'Подать выше — котёл стоит дном вверх, и казна с этого двора не получает ничего.' : 'Платит и держит котёл дном вниз.'}</p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Осенний сбор' }}
      record={{
        title: 'Объявить подать',
        body: (
          <div className="vl2-try">
            <button type="button" className="vl2-btn" disabled={tax <= 1} onClick={() => setLevy(tax - 1)}>− гривна</button>
            <b>{tax} с двора</b>
            <button type="button" className="vl2-btn" disabled={tax >= 30} onClick={() => setLevy(tax + 1)}>+ гривна</button>
            {!own && <button type="button" className="vl2-btn" onClick={() => { setLevy(null); setOn([]) }}>Как было в {record.year} г.</button>}
          </div>
        ),
      }}
      trouble={{
        text: 'Двадцать один перевёрнутый котёл ломает булаву без суда и без боя. Выше подать — не значит больше серебра: каждый перевёрнутый котёл не платит ничего.',
        tone: broken ? 'bad' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Гетман называет одну подать для всех сорока дворов.</li>
            <li>Двор, который столько поднять не может, переворачивает котёл и не платит.</li>
            <li>Казна — подать, умноженная на число стоящих котлов.</li>
            <li>Двадцать один перевёрнутый — гетман уходит, Рада выбирает другого.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: при семи гривнах перевёрнуто 6 котлов, собрано 238. При девяти — 14 котлов и 234. При десяти — уже 24 котла: булаву ломают.</p>
          <h4>Что может игрок</h4>
          <p>Советовать гетману подать, выпросить дар у богатых, найти серебро в горах, защитить приморские дворы — или разорить их, чтобы котлы встали дном вверх.</p>
        </>
      }
    />
  )
}

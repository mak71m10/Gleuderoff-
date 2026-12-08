import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface Elder { id: string; name: string; born: number; died: number | null; entryId: string }
interface Custom { id: string; name: string; short: string; year: number; witnesses: string[]; text: string }
interface WitnessTrial {
  id: string
  label: string
  why: string
  gone?: string[]
  adopt?: { custom: string; witnesses: string[] }
}
interface WitnessRecord { year: number; date: number; head: string; note: string; trials?: WitnessTrial[] }

export interface WitnessData {
  need: number
  /** со скольких лет златай сидит в Круге */
  seat: number
  elders: Elder[]
  customs: Custom[]
  records: WitnessRecord[]
  rules: string[]
}

/** Обычай жив, пока не меньше need живых видели его принятие; глава — видевший больше всех живых обычаев */
export function evaluateWitness(data: WitnessData, year: number, trials: WitnessTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const gone = new Set(trials.flatMap((t) => t.gone ?? []))
  const alive = (e: Elder) => e.born <= record.year && (!e.died || e.died > record.year) && !gone.has(e.id)
  const living = new Set(data.elders.filter(alive).map((e) => e.id))
  const customs = data.customs.filter((c) => c.year <= record.year).map((c) => {
    const anew = trials.find((t) => t.adopt?.custom === c.id)?.adopt
    const live = (anew?.witnesses ?? c.witnesses).filter((id) => living.has(id))
    return { ...c, live, anew: !!anew, awake: live.length >= data.need }
  })
  const elders = data.elders
    .filter((e) => living.has(e.id) && record.year - e.born >= data.seat)
    .map((e) => ({ ...e, score: customs.filter((c) => c.awake && c.live.includes(e.id)).length }))
  const best = Math.max(0, ...elders.map((e) => e.score))
  const top = elders.filter((e) => e.score === best)
  const head = top.find((e) => e.id === record.head) ?? top[0] ?? null
  const asleep = customs.filter((c) => !c.awake).length
  return { customs, elders, head, asleep, lost: asleep * 2 > customs.length }
}

export function WitnessView({ data, onOpen }: { data: WitnessData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <WitnessSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function WitnessSheet({ data, date, onOpen }: { data: WitnessData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { customs, elders, head, asleep, lost } = evaluateWitness(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const weakest = Math.min(...customs.filter((c) => c.awake).map((c) => c.live.length))
  const elder = elders.find((e) => e.id === selected)
  const custom = customs.find((c) => c.id === selected)
  const step = 450 / customs.length
  const seat = 450 / Math.max(elders.length, 1)
  const held = (c: { live: string[] }) => !!elder && c.live.includes(elder.id)
  const name = (id: string) => data.elders.find((e) => e.id === id)?.name ?? id

  return (
    <PowerScreen
      kind="witness"
      cls="zo"
      title="Круг Помнящих в Хормунде"
      ruler={head ? { id: head.entryId, name: head.name, role: 'Глава Круга' } : { id: '', name: 'Пустая скамья', role: 'некому председательствовать' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={lost ? 'Беспамятный год' : asleep ? `Уснуло обычаев: ${asleep}` : 'Все обычаи живы'}
      tone={lost ? 'bad' : asleep ? 'warn' : 'ok'}
      stats={[
        { v: `${customs.length - asleep} из ${customs.length}`, l: 'обычаев действует' },
        { v: head?.score ?? 0, l: 'из них видел глава Круга' },
        { v: Number.isFinite(weakest) ? weakest : 0, l: `свидетелей у самого слабого (нужно ${data.need})`, tone: weakest <= data.need ? 'warn' : 'ok' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 292" role="group" aria-label="Камни обычаев: стоит камень, пока его принятие видели трое живых" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="292" rx="12" fill="#1b1d17" />
          <path d="M0 150H450" stroke="#6f6440" strokeWidth="2" />
          {customs.map((c, i) => {
            const x = i * step + step / 2
            const w = Math.min(46, step - 8)
            const mark = selected === c.id || held(c)
            return (
              <Hot key={c.id} expanded={selected === c.id} tip={`${c.name}: ${c.awake ? 'действует' : 'уснул'}, видевших ${c.live.length}`} onClick={() => select(selected === c.id ? null : c.id)}>
                <rect x={x - step / 2} y="8" width={step} height="188" fill="transparent" />
                <g transform={c.awake ? `translate(${x} 150)` : `translate(${x} 150) rotate(13) scale(.86 .6)`}>
                  <path d={`M${-w / 2} 0V-70Q${-w / 2} -96 0 -96Q${w / 2} -96 ${w / 2} -70V0Z`} fill={c.awake ? (c.anew ? '#bfe0b0' : '#e8e2cc') : '#6d695c'} stroke={mark ? '#ffd45a' : '#8d8670'} strokeWidth={mark ? 3 : 1.5} />
                  <text x="0" y="-52" textAnchor="middle" fontSize="11" fontWeight="700" fill="#2a281d">{c.short}</text>
                  <text x="0" y="-36" textAnchor="middle" fontSize="9" fill="#4a4634">{c.year}</text>
                </g>
                {c.live.map((id, k) => (
                  <circle key={id} cx={x - 12 + (k % 3) * 12} cy={164 + Math.floor(k / 3) * 11} r="4.5" fill={elder?.id === id ? '#ffd45a' : c.awake ? '#d9b95a' : '#b06a50'} />
                ))}
                <text x={x} y="197" textAnchor="middle" fontSize="9.5" fill={c.awake ? '#cfc8ac' : '#d9886c'}>{c.awake ? `${c.live.length} вид.` : 'спит'}</text>
              </Hot>
            )
          })}
          {elders.map((e, i) => {
            const x = i * seat + seat / 2
            const mark = selected === e.id || !!custom?.live.includes(e.id)
            return (
              <Hot key={e.id} expanded={selected === e.id} tip={`${e.name}, ${record.year - e.born} лет: видел ${e.score}`} onClick={() => select(selected === e.id ? null : e.id)}>
                <circle cx={x} cy="238" r="17" fill="#4b4630" stroke={mark ? '#ffd45a' : '#a2946a'} strokeWidth={mark ? 3 : 1.5} />
                <text x={x} y="243" textAnchor="middle" fontSize="14" fontWeight="700" fill="#f4ecd0">{e.score}</text>
                {head?.id === e.id && <text x={x} y="218" textAnchor="middle" fontSize="15" fill="#ffd45a">♛</text>}
                <text x={x} y="268" textAnchor="middle" fontSize="9.5" fill="#e6dfc4">{e.name}</text>
                <text x={x} y="281" textAnchor="middle" fontSize="8.5" fill="#a9a38a">{record.year - e.born} лет</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на старейшину — увидите, что он помнит; на камень — кто его помнит"
      picked={elder ? (
        <>
          <h4>{elder.name}</h4>
          <p>{record.year - elder.born} лет. Видел принятие живых обычаев: <b>{elder.score}</b>.</p>
          <ul>{customs.filter(held).map((c) => <li key={c.id}>{c.name}{c.awake && c.live.length <= data.need ? ' — без него уснёт' : ''}</li>)}</ul>
          <button type="button" className="vl2-btn" onClick={() => onOpen(elder.entryId)}>Открыть карточку →</button>
        </>
      ) : custom ? (
        <>
          <h4>{custom.name}</h4>
          <p>{custom.anew ? 'Принят заново: помощь шлёт только община, на которую напали саму или соседа через реку.' : custom.text}</p>
          <p>Помнят живые: <b>{custom.live.length ? custom.live.map(name).join(', ') : 'никто'}</b>. Нужно {data.need}.</p>
        </>
      ) : undefined}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Памятный год' }}
      trouble={{
        text: 'Когда видевших принятие остаётся двое, обычай засыпает без всякого указа. Если спит больше половины — Беспамятный год: Круг не судит и войска не созывает.',
        tone: lost || asleep ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>У каждого обычая берём тех, кто сидел в день его принятия.</li>
            <li>Из них оставляем живых. Три и больше — обычай действует, камень стоит.</li>
            <li>Для каждого старейшины от двухсот лет считаем, сколько действующих обычаев он видел.</li>
            <li>У кого больше всех — тот во главе стола. Поровну — остаётся прежний.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: «Общий щит» помнят трое — Гаронд, Вышата и Милонега. Не станет Вышаты, останется двое, и камень упадёт: равнина вправе не идти на троллей.</p>
          <h4>Что может игрок</h4>
          <p>Беречь или торопить стариков, проверить, помнит ли свидетель на самом деле, уговорить Круг принять обычай заново своими словами — или помешать этому.</p>
        </>
      }
    />
  )
}

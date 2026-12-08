import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface AditHouse { id: string; name: string; color: string; entryId: string }
interface AditShaft { id: string; name: string; short: string; ore: string; province: number; house: string }
interface Warden { name: string; clan: string; entryId: string }
interface Adit { id: string; name: string; house: string; outflow: string; warden?: Warden }
interface AditLink { year: number; adit: string; shaft: string; depth: number }
interface AditTrial {
  id: string
  label: string
  why: string
  pumped?: string[]
  /** на кого записан насос, если не на хозяина шахты */
  owner?: string
  closed?: string[]
  links?: { adit: string; shaft: string; depth: number }[]
  drop?: { adit: string; shaft: string }[]
}
interface AditRecord { year: number; date: number; keeper: string; keeperId: string; note: string; trials?: AditTrial[] }

export interface AditData {
  need: number
  step: number
  houses: AditHouse[]
  shafts: AditShaft[]
  adits: Adit[]
  links: AditLink[]
  records: AditRecord[]
  rules: string[]
}

export interface ShaftState {
  shaft: string
  /** штольня-наследница; null — ни одна не дошла */
  adit: string | null
  depth: number
  /** кому достаётся голос; null — залита или никому */
  house: string | null
  status: 'adit' | 'pump' | 'flood' | 'none'
}

/** Наследство переходит только к штольне, что подошла на step саженей глубже нынешней наследницы */
export function evaluateAdit(data: AditData, year: number, trials: AditTrial[] = []) {
  const drops = trials.flatMap((t) => t.drop ?? [])
  const links = [
    ...data.links.filter((l) => l.year <= year && !drops.some((d) => d.adit === l.adit && d.shaft === l.shaft)),
    ...trials.flatMap((t) => (t.links ?? []).map((l) => ({ ...l, year }))),
  ]
  const closed = new Set(trials.flatMap((t) => t.closed ?? []))
  const pumped = new Map(trials.flatMap((t) => (t.pumped ?? []).map((id) => [id, t.owner] as const)))
  const shafts: ShaftState[] = data.shafts.map((shaft) => {
    let heir: AditLink | null = null
    for (const l of links) {
      if (l.shaft !== shaft.id) continue
      if (!heir || l.depth >= heir.depth + data.step) heir = l
      else if (l.adit === heir.adit && l.depth > heir.depth) heir = l
    }
    const base = { shaft: shaft.id, adit: heir?.adit ?? null, depth: heir?.depth ?? 0 }
    if (pumped.has(shaft.id)) return { ...base, house: pumped.get(shaft.id) ?? shaft.house, status: 'pump' }
    if (!heir) return { ...base, house: null, status: 'none' }
    if (closed.has(heir.adit)) return { ...base, house: null, status: 'flood' }
    return { ...base, house: data.adits.find((a) => a.id === heir!.adit)!.house, status: 'adit' }
  })
  const tally = data.houses
    .map((house) => ({ house: house.id, votes: shafts.filter((s) => s.house === house.id).length }))
    .sort((a, b) => b.votes - a.votes)
  const leader = tally[0] && tally[0].votes >= data.need ? tally[0] : null
  return { shafts, tally, leader }
}

const SURFACE = 58
const DEEP = 50
const PX = 3.6
const colX = (i: number) => 38 + i * 47

export function AditView({ data, onOpen }: { data: AditData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <AditSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function AditSheet({ data, date, onOpen }: { data: AditData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { shafts, tally, leader } = evaluateAdit(data, record.year, active)
  const house = (id: string | null) => data.houses.find((h) => h.id === id)
  const adit = (id: string | null) => data.adits.find((a) => a.id === id)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const leaderHouse = leader ? house(leader.house) : undefined
  const keeper = !active.length
    ? { id: record.keeperId, name: record.keeper, role: record.keeperId ? 'Хранитель Стока' : 'Правит в Мутную воду' }
    : leaderHouse
      ? { id: leaderHouse.entryId, name: `Дом ${leaderHouse.name}`, role: 'пятый голос' }
      : { id: '', name: 'Горный суд', role: 'Мутная вода' }
  const picked = selected ? data.shafts.find((s) => s.id === selected) : undefined
  const pickedState = shafts.find((s) => s.shaft === selected)
  const history = picked ? data.links.filter((l) => l.shaft === picked.id && l.year <= record.year) : []

  return (
    <PowerScreen
      kind="adit"
      cls="kf"
      title="Горный двор Эшфельда — двор имперских домов"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={leader ? 'Пятый голос есть' : 'Мутная вода'}
      tone={leader ? 'ok' : 'warn'}
      stats={[
        { v: `${tally[0]?.votes ?? 0} из ${data.shafts.length}`, l: `голосов у сильнейшего (нужно ${data.need})`, tone: leader ? 'ok' : 'warn' },
        { v: data.step, l: 'саженей — чтобы отнять наследство' },
        { v: shafts.filter((s) => s.status === 'flood' || s.status === 'none').length, l: 'шахт без голоса', tone: 'mute' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 308" role="group" aria-label="Разрез горы: девять шахт, штольни и голоса домов" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="308" rx="12" fill="#1f2429" />
          <path d={`M8 ${SURFACE}L40 34L75 50L118 18L160 44L200 28L250 52L300 22L345 48L392 30L442 ${SURFACE}V250H8Z`} fill="#3a3632" />
          <path d={`M8 ${SURFACE}H442`} stroke="#8b7b66" strokeWidth="1.5" />
          {[10, 20, 30, 40, 50].map((d) => (
            <g key={d} opacity=".5">
              <path d={`M20 ${SURFACE + d * PX}H442`} stroke="#6d655a" strokeDasharray="2 5" />
              <text x="6" y={SURFACE + d * PX + 3} fontSize="8" fill="#b8ad9b">{d}</text>
            </g>
          ))}
          {data.adits.map((a) => {
            const color = house(a.house)!.color
            const pts = shafts.map((s, i) => (s.adit === a.id ? [colX(i), SURFACE + s.depth * PX] : null)).filter(Boolean) as number[][]
            if (!pts.length) return null
            return <path key={a.id} d={pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')} fill="none" stroke={color} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" opacity=".75" />
          })}
          {data.shafts.map((shaft, i) => {
            const state = shafts[i]
            const color = house(state.house)?.color ?? '#6d6a66'
            const x = colX(i)
            const bottom = SURFACE + DEEP * PX
            const water = state.status === 'flood' || state.status === 'none' ? SURFACE + 5 : state.status === 'pump' ? bottom - 6 : SURFACE + state.depth * PX + 4
            const tried = data.links.filter((l) => l.shaft === shaft.id && l.year <= record.year && l.adit !== state.adit)
            return (
              <Hot key={shaft.id} expanded={selected === shaft.id} tip={`${shaft.name}, ${shaft.ore}`} onClick={() => select(selected === shaft.id ? null : shaft.id)}>
                <rect x={x - 22} y={SURFACE - 28} width="44" height="276" fill="transparent" />
                <rect x={x - 8} y={SURFACE} width="16" height={bottom - SURFACE} fill="#141719" stroke={selected === shaft.id ? '#fff2cc' : '#857969'} />
                <rect x={x - 7} y={water} width="14" height={Math.max(0, bottom - water - 1)} fill="#3f7fa8" opacity=".85" />
                {tried.map((l) => <circle key={`${l.adit}-${l.year}`} cx={x} cy={SURFACE + l.depth * PX} r="2.5" fill="none" stroke={house(adit(l.adit)!.house)!.color} />)}
                {state.adit && <circle cx={x} cy={SURFACE + state.depth * PX} r="5" fill={color} stroke="#1f2429" strokeWidth="1.5" />}
                <path d={`M${x - 11} ${SURFACE}L${x} ${SURFACE - 15}L${x + 11} ${SURFACE}Z`} fill="#755b45" stroke="#c9ab86" />
                {state.status === 'pump' && <g fill="#c7c1b8"><circle cx={x + 4} cy={SURFACE - 21} r="4" /><circle cx={x + 10} cy={SURFACE - 28} r="5" opacity=".7" /></g>}
                <circle cx={x} cy="263" r="11" fill={state.house ? color : 'none'} stroke={state.house ? '#fff2cc' : '#86807a'} strokeDasharray={state.house ? undefined : '3 3'} />
                {state.status === 'flood' && <text x={x} y="267" textAnchor="middle" fontSize="12" fill="#8fc4e0">≈</text>}
                <text x={x} y={i % 2 ? 247 : 238} textAnchor="middle" fontSize="9.5" fill="#eadfca">{shaft.short}</text>
              </Hot>
            )
          })}
          <g fontSize="10" fill="#eadfca">
            {tally.filter((t) => t.votes).map((t, i) => (
              <g key={t.house} transform={`translate(${16 + i * 108} 292)`}>
                <rect width="10" height="10" y="-9" rx="2" fill={house(t.house)!.color} />
                <text x="14">{house(t.house)!.name} {t.votes}</text>
              </g>
            ))}
          </g>
        </svg>
      }
      tap="Нажмите на шахту: чей голос, чьи руки чистят ход и сколько не хватает до наследства"
      picked={picked && pickedState && (
        <>
          <h4>{picked.name} · {picked.ore}</h4>
          <p>
            {pickedState.status === 'pump' ? 'Поднимает воду сама и голосует за своего хозяина.'
              : pickedState.status === 'flood' ? 'Залита: затвор опущен, голоса нет.'
              : pickedState.status === 'none' ? 'Ни одна штольня сюда не дошла.'
              : <>Голос и девятина: <b>{house(pickedState.house)?.name}</b>. {adit(pickedState.adit)?.name}, {pickedState.depth} саж., вода уходит в {adit(pickedState.adit)?.outflow}.</>}
          </p>
          {pickedState.status !== 'pump' && adit(pickedState.adit)?.warden && (
            <p>Ход чистит и пьёт из него род <b>{adit(pickedState.adit)!.warden!.clan}</b>, без голоса.{' '}
              <button type="button" className="vl2-btn" onClick={() => onOpen(adit(pickedState.adit)!.warden!.entryId)}>{adit(pickedState.adit)!.warden!.name} →</button></p>
          )}
          {pickedState.adit && pickedState.status !== 'pump' && <p>Чтобы отнять наследство, новая штольня должна подойти на <b>{pickedState.depth + data.step}</b> саж.</p>}
          <ul>
            {history.map((l) => <li key={`${l.year}-${l.adit}`}>{l.year}: {adit(l.adit)?.name} на {l.depth} саж.{l.adit === pickedState.adit && l.depth === pickedState.depth ? ' — наследница' : ''}</li>)}
          </ul>
          {house(pickedState.house) && <button type="button" className="vl2-btn" onClick={() => onOpen(house(pickedState.house)!.entryId)}>{house(pickedState.house)!.name} →</button>}
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Весенний замер' }}
      trouble={{
        text: 'Если пяти голосов нет ни у кого, наступает Мутная вода: Горный суд держит девятину и порядок, новых законов нет. У местных голоса нет, но уведут копателей — и штольня встанет.',
        tone: leader ? 'mute' : 'warn',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Только имперские дома, наследники колонии. Дом, у которого {data.need} голосов из {data.shafts.length}, даёт Хранителя Стока: войну, талер и легатов решает он. Пяти нет ни у кого — правит Горный суд и новых законов не выпускает.</p>
          <h4>На чьих руках это держится</h4>
          <ul>{data.adits.map((a) => a.warden && <li key={a.id}>{a.name}: {a.warden.clan}, {a.warden.name}. Вода уходит в {a.outflow}.</li>)}</ul>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Берём девять великих шахт: каждая стоит один голос и девятую корзину руды.</li>
            <li>Смотрим, чья штольня спускает из шахты воду: это «наследница».</li>
            <li>Новая штольня отнимает наследство, только если подошла хотя бы на {data.step} саженей глубже.</li>
            <li>Залитая шахта не голосует: хозяин опустил затвор или местный род увёл копателей. Шахта с насосом голосует за того, на кого записан насос.</li>
            <li>Складываем голоса по домам: {data.need} и больше — власть, меньше — Мутная вода.</li>
          </ol>
          <h4>Пример</h4>
          <p>Эринский ход подошёл под Норельберг на 25 саженей. Аурихи пробились на 31: это на 6 глубже, а нужно 7 — шахта остаётся у Фернау. На 32 саженях она перешла бы Аурихам.</p>
          <h4>Что может игрок</h4>
          <p>За имперцев: копать глубже и перебивать наследство, опустить затвор, поставить насос, оспорить замер перед Горным судом. За местных: увести людей из штольни, выторговать воду, записать насос на свой род.</p>
          <ul>{data.rules.map((r) => <li key={r}>{r.replace(/\*\*/g, '')}</li>)}</ul>
        </>
      }
    />
  )
}

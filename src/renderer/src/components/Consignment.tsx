import { useState } from 'react'
import { useStore } from '../store'
import { toParts } from '../calendar'
import { PowerScreen, Hot, type Tone } from './PowerScreen'
import { YearSlider } from './PowerFrame'
import { EMBLEMS } from './Heraldry'
import './consignment.css'
import { PLAYER } from '../player/full'

export interface ConsignmentData {
  lot: number
  norm: number
  pledge: number
  artelCap: number
  dayLoss: number
  limit: number
  recount: number
  receiptsPer10: number
  outsiderSacks: number
  debtNow: number
  startYear: number
  yearFrom: number
  yearTo: number
  keeperId: string
  keeperName: string
  outsiderId: string
  outsiderName: string
  stations: {
    key: string
    name: string
    city: string
    provId: number
    house: string
    houseId: string
    houseName: string
    holderId: string
    holderName: string
    days: number
    color: string
    veto: string
    block: string
  }[]
  years: { y: number; state: 'keeper' | 'pora'; keeper: string; keeperId: string; debt: number; note: string }[]
  orders: { key: string; text: string; until: 'voyage' | 'pier' | 'keeper' | 'always' | 'pora' }[]
  rules: string[]
}

type Phase = 'voyage' | 'accepted' | 'pora'
const EMBLEM_OF: Record<string, string> = { bertani: 'key', zanotti: 'anchor', orsanti: 'cog', vellani: 'scales' }
const MAX_DAY = 80
const W = 640
const H = 322
const BOX = 112
const centers = [66, 194, 322, 450, 578]

/**
 * «Устав перевоза» Лагосы: партия зерна идёт от двора через пристань, мельницу и артель.
 * Игрок перекрывает любое хозяйство и видит, кто платит за простой, какие распоряжения ещё действуют
 * и когда можно выпустить новый рейс.
 */
export function ConsignmentView({ data, onOpen }: { data: ConsignmentData; onOpen?: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const [year, setYear] = useState(() => Math.max(data.yearFrom, Math.min(toParts(world.calendar, date).year, data.yearTo)))
  const [day, setDay] = useState(25)
  const [blocked, setBlocked] = useState<number | null>(null)
  const [delay, setDelay] = useState(20)
  const [outsider, setOutsider] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)

  const live = year >= data.startYear
  const past = data.years.find((x) => x.y === year) ?? data.years[data.years.length - 1]

  // расписание рейса: простой начинается, когда груз приходит в перекрытое хозяйство
  let cursor = 0
  const plan = data.stations.map((s, i) => {
    const start = cursor
    const wait = live && blocked === i ? delay : 0
    cursor = start + wait + s.days
    return { start, wait, end: cursor }
  })
  const finish = cursor
  const fails = finish > data.limit
  const block = live && blocked != null ? plan[blocked] : null
  const idle = block ? Math.max(0, Math.min(day, data.limit, block.start + block.wait) - block.start) : 0
  const loss = idle * data.dayLoss
  const paidPledge = Math.min(loss, data.pledge)
  const paidArtel = Math.min(Math.max(0, loss - data.pledge), data.artelCap)
  const phase: Phase = !live ? (past.state === 'pora' ? 'pora' : 'accepted') : fails ? (day > data.limit ? 'pora' : 'voyage') : day >= finish ? 'accepted' : 'voyage'
  const nextDay = Math.max(data.limit, block ? block.start + block.wait : 0) + data.recount
  const debt = !live ? past.debt : data.debtNow + (phase === 'pora' ? Math.floor((day - data.limit) / 10) * data.receiptsPer10 : 0)
  const pierShut = !!block && blocked === 1 && day >= block.start && day < block.start + block.wait && phase !== 'accepted'

  // где сейчас груз
  // после срыва груз остаётся там, где его застал пятидесятый день
  const posDay = live && phase === 'pora' ? data.limit : day
  let at = plan.findIndex((p) => posDay < p.end)
  if (at < 0) at = plan.length
  let cargoX = centers[4]
  let waiting = false
  if (at < plan.length) {
    const p = plan[at]
    const moved = posDay - p.start - p.wait
    waiting = moved < 0
    cargoX = waiting ? centers[at] : centers[at] + (centers[at + 1] - centers[at]) * (moved / data.stations[at].days)
  }
  if (!live) cargoX = past.state === 'pora' ? centers[0] : centers[4]

  const mandate = !live
    ? past.state === 'pora' ? null : { id: past.keeperId, name: past.keeper }
    : phase === 'pora' ? null : phase === 'accepted' && outsider ? { id: data.outsiderId, name: data.outsiderName } : { id: data.keeperId, name: data.keeperName }

  const tone: Tone = phase === 'pora' ? 'bad' : live && (idle > 0 || fails) ? 'warn' : 'ok'
  const status = !live
    ? past.state === 'pora' ? 'Расписочная пора' : 'Мандат у Хранителя'
    : phase === 'pora' ? 'Партия сорвана: расписочная пора' : phase === 'accepted' ? (outsider ? 'Партия принята: мандат у чужака' : 'Партия принята') : waiting ? 'Груз стоит' : 'Партия в пути'

  const why = !live
    ? `${year} г. ${past.note}`
    : phase === 'pora'
      ? `${day}-й день: к ${data.limit}-му дню мука не принята. Хранителя нет, склады открывают управители под расписку.`
      : phase === 'accepted'
        ? outsider ? `Мука принята на ${finish}-й день. Больше ${data.outsiderSacks - 1} мешков внёс чужак, поэтому по забытой статье мандат переходит ему.` : `Мука принята на ${finish}-й день из ${data.limit}. Мандат подтверждён на год.`
        : fails ? `${day}-й день: простой сдвигает приёмку на ${finish}-й день, позже срока. Мандат ещё держится, но партия уже не успевает.` : `${day}-й день рейса: партия идёт, приёмка ожидается на ${finish}-й день из ${data.limit}.`

  const active = (until: ConsignmentData['orders'][number]['until']): boolean => {
    if (until === 'always') return true
    if (until === 'pora') return phase === 'pora'
    if (phase === 'pora') return false
    if (until === 'voyage') return phase === 'voyage'
    if (until === 'pier') return !pierShut
    return true
  }

  const toggle = (i: number): void => {
    if (!live) setYear(data.startYear)
    setBlocked((b) => (b === i ? null : i))
  }
  const sel = picked == null ? null : data.stations[picked]

  return (
    <PowerScreen
      kind="consignment"
      cls="csg"
      title="Устав перевоза"
      ruler={mandate ? { id: mandate.id, name: mandate.name, role: 'Мандат перевоза' } : null}
      onOpen={onOpen}
      why={why}
      status={status}
      tone={tone}
      stats={live
        ? [
            { v: `${Math.min(day, MAX_DAY)} / ${data.limit}`, l: 'день рейса и срок приёмки', tone: day > data.limit && fails ? 'bad' : undefined },
            { v: `${loss}`, l: 'мешков убытка за простой', tone: loss > data.pledge ? 'bad' : loss ? 'warn' : 'ok' },
            { v: `${debt}`, l: 'мешков непогашенных расписок', tone: debt > data.debtNow ? 'bad' : 'warn' },
          ]
        : [
            { v: past.state === 'pora' ? 'нет' : '1200', l: past.state === 'pora' ? 'законной партии в пути' : 'мешков в законной партии', tone: past.state === 'pora' ? 'bad' : 'ok' },
            { v: `${past.debt}`, l: 'мешков непогашенных расписок', tone: past.debt ? 'warn' : 'ok' },
          ]}
      min={560}
      wide
      tap="Нажмите на хозяйство: кто держит его печать и как перекрыть путь"
      picture={
        <svg viewBox={`0 0 ${W} ${H}`} className="csg-svg" role="group" aria-label="Путь законной партии от зернового двора до раздачи">
          <rect width={W} height={H} rx="12" fill="#10191a" stroke="#2f4e50" />
          <path d={`M0 176 Q160 160 320 176 T640 176 V${H} H0Z`} fill="#0c2426" opacity=".8" />
          <text x="16" y="22" fill="#e8c47a" fontSize="11" fontWeight="700">
            {live ? `ЗАКОННАЯ ПАРТИЯ ${data.lot} МЕШКОВ · ДЕНЬ ${day}` : `ПЕРЕВОЗ В ${year} ГОДУ`}
          </text>
          <line x1={centers[0]} y1="118" x2={centers[4]} y2="118" stroke="#4b6e68" strokeWidth="4" strokeDasharray="8 6" />

          {data.stations.map((s, i) => {
            const x = centers[i] - BOX / 2
            const shut = live && blocked === i
            const done = live ? posDay >= plan[i].end : past.state === 'keeper'
            const closed = !live && past.state === 'pora'
            return (
              <Hot key={s.key} tip={`${s.name}, ${s.city}: ${s.houseName}`} onClick={() => setPicked(picked === i ? null : i)}>
                <path d={`M${x - 2} 56 Q${centers[i]} 30 ${x + BOX + 2} 56 L${x + BOX - 6} 62 H${x + 6}Z`} fill={s.color} opacity=".9" />
                <rect x={x + 4} y="62" width={BOX - 8} height="106" rx="6" fill="#17201f" stroke={shut ? '#f0705c' : picked === i ? '#fff' : s.color} strokeWidth={shut || picked === i ? 2.6 : 1.2} />
                <circle cx={centers[i]} cy="90" r="17" fill="#0f1514" stroke={s.color} />
                <g transform={`translate(${centers[i] - 12} 78) scale(.24)`}>{EMBLEMS[EMBLEM_OF[s.house]]?.draw(s.color, '#0f1514')}</g>
                <text x={centers[i]} y="140" textAnchor="middle" fill="#f2ead8" fontSize="11.5" fontWeight="700">{i === 3 ? 'Артель' : s.name}</text>
                <text x={centers[i]} y="155" textAnchor="middle" fill="#a9bdb7" fontSize="10">{s.city}</text>
                <circle cx={x + BOX - 12} cy="70" r="9" fill={done ? s.color : '#0f1514'} stroke={s.color} />
                <text x={x + BOX - 12} y="73.5" textAnchor="middle" fill={done ? '#111' : '#8aa'} fontSize="10" fontWeight="700">{done ? '✓' : i + 1}</text>
                {(shut || closed) && (
                  <>
                    <rect x={x + 4} y="100" width={BOX - 8} height="22" fill="#8c2c24" opacity=".94" />
                    <text x={centers[i]} y="115" textAnchor="middle" fill="#fff" fontSize="10.5" fontWeight="700">{closed ? 'ПОД РАСПИСКУ' : `ПЕРЕКРЫТО ${delay} СУТ.`}</text>
                  </>
                )}
              </Hot>
            )
          })}
          <g>
            <rect x={centers[4] - 48} y="62" width="96" height="106" rx="6" fill={phase === 'accepted' ? '#1c3325' : '#17201f'} stroke="#8aa87a" />
            <text x={centers[4]} y="96" textAnchor="middle" fill="#dfeccb" fontSize="22">⌂</text>
            <text x={centers[4]} y="140" textAnchor="middle" fill="#f2ead8" fontSize="11.5" fontWeight="700">Раздача</text>
            <text x={centers[4]} y="155" textAnchor="middle" fill="#a9bdb7" fontSize="10">мука людям</text>
          </g>

          {/* сама партия: мешки с клеймом */}
          <g transform={`translate(${cargoX - 17} 181)`}>
            <path d="M17 -4v-11" stroke="#e8c47a" strokeWidth="2" strokeDasharray="3 2" />
            {[0, 12, 24].map((dx) => (
              <path key={dx} d={`M${dx} 22q-2 -14 4 -18l2 -4h2l2 4q7 4 4 18z`} fill={phase === 'pora' ? '#8a7a66' : '#d6b676'} stroke="#5a4524" />
            ))}
            <text x="17" y="36" textAnchor="middle" fill="#f4dfae" fontSize="10" fontWeight="700">{phase === 'pora' ? 'стоит' : waiting && live ? 'ждёт' : 'партия'}</text>
          </g>

          {/* кто платит */}
          <text x="16" y="240" fill="#e8c47a" fontSize="11" fontWeight="700">КТО ПЛАТИТ ЗА ПРОСТОЙ</text>
          {[
            { label: live && outsider ? 'Залог чужака' : 'Залог кандидата', paid: paidPledge, cap: data.pledge, y: 248, color: '#e0a64c' },
            { label: 'Артель', paid: paidArtel, cap: data.artelCap, y: 270, color: '#d06454' },
          ].map((b) => (
            <g key={b.label}>
              <text x="16" y={b.y + 13} fill="#d8d0bc" fontSize="11">{b.label}</text>
              <rect x="140" y={b.y} width="360" height="17" rx="4" fill="#0a0f0f" stroke="#3a5350" />
              <rect x="140" y={b.y} width={360 * ((live ? b.paid : 0) / b.cap)} height="17" rx="4" fill={b.color} />
              <text x="510" y={b.y + 13} fill="#e8e0cc" fontSize="11">{live ? b.paid : 0} из {b.cap}</text>
            </g>
          ))}
          <text x="16" y="309" fill={phase === 'pora' ? '#f6a08c' : '#bfd8c8'} fontSize="11.5" fontWeight="700">
            {!live
              ? past.state === 'pora' ? 'Новый рейс ждёт кандидата с залогом' : 'Следующая партия — в первый день Ячори'
              : phase === 'pora' ? `Новый рейс возможен не раньше ${nextDay}-го дня и только законченный прекратит пору` : fails ? `Если не снять простой: срыв после ${data.limit}-го дня, новый рейс с ${nextDay}-го` : `В запасе ${data.limit - finish} сут.`}
          </text>
        </svg>
      }
      onUnpick={() => setPicked(null)}
      picked={
        sel && (
          <div className="csg-card">
            <small>Хозяйство {picked! + 1} из {data.stations.length} · {sel.city}</small>
            <b>{sel.name}</b>
            <p>{sel.veto}</p>
            <div className="csg-row">
              <button type="button" className="vl2-btn" onClick={() => onOpen?.(sel.houseId)}>{sel.houseName} →</button>
              <button type="button" className="vl2-btn" onClick={() => onOpen?.(sel.holderId)}>{sel.holderName} →</button>
            </div>
            <div className="csg-row">
              {!PLAYER && <button type="button" className={`vl2-btn${live && blocked === picked ? ' on' : ''}`} aria-pressed={live && blocked === picked} onClick={() => toggle(picked!)}>{sel.block}</button>}
            </div>
          </div>
        )
      }
      year={{ min: data.yearFrom, max: data.yearTo, value: year, onChange: setYear }}
      trouble={{
        tone,
        text: live
          ? `Партию не приняли к ${data.limit}-му дню — склады открывают управители под расписку. Проверьте, что будет, если перекрыть путь.`
          : `Выберите ${data.startYear} год, чтобы самому провести новогоднюю партию Ливии Веллани.`,
        children: PLAYER ? undefined : live ? (
          <>
            <div className="csg-row" role="group" aria-label="Что перекрыть">
              {data.stations.map((s, i) => (
                <button key={s.key} type="button" className={`vl2-btn${blocked === i ? ' on' : ''}`} aria-pressed={blocked === i} onClick={() => toggle(i)}>{s.block}</button>
              ))}
              <button type="button" className={`vl2-btn${outsider ? ' on' : ''}`} aria-pressed={outsider} onClick={() => setOutsider(!outsider)}>Подвезти {data.outsiderSacks} чужой мешок</button>
            </div>
            {blocked != null && (
              <div className="csg-slider">
                <YearSlider label="Простой, суток" min={1} max={40} value={delay} onChange={setDelay} />
              </div>
            )}
            <div className="csg-slider">
              <YearSlider label="День рейса" min={0} max={MAX_DAY} value={day} onChange={setDay} />
            </div>
            <ul className="csg-orders" aria-live="polite" aria-label="Какие распоряжения действуют">
              {data.orders.map((o) => {
                const on = active(o.until)
                return (
                  <li key={o.key} className={on ? 'on' : 'off'}>
                    <span aria-hidden="true">{on ? '✓' : '✕'}</span>
                    {o.text}
                    <small>{on ? 'действует' : 'не действует'}</small>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <button type="button" className="vl2-btn" onClick={() => setYear(data.startYear)}>Перейти в {data.startYear} год</button>
        ),
      }}
      rules={data.rules}
      sections={[
        {
          title: 'Летопись перевоза',
          body: (
            <div className="csg-years">
              {data.years.map((y) => (
                <button key={y.y} type="button" className={`${y.state}${y.y === year ? ' on' : ''}`} onClick={() => setYear(y.y)} title={y.note}>
                  <b>{y.y}</b>
                  <small>{y.state === 'pora' ? 'расписки' : y.keeper}</small>
                </button>
              ))}
            </div>
          ),
        },
      ]}
    />
  )
}

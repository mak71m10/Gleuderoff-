import { useState } from 'react'
import { useStore } from '../store'
import { Hot, PowerScreen } from './PowerScreen'
import { TrialToggle } from './PowerFrame'

interface TideReport {
  year: number
  date: number
  keeperId: string | null
  keeper: string | null
  east: [number, number, number]
  west: [number, number, number]
  repeat?: [number, number, number]
  confirmations?: [boolean, boolean]
  repeatConfirmations?: [boolean, boolean]
  ships: { name: string; cargo: string }[]
  note: string
}

export interface TideWindowsData {
  banks: [TideBank, TideBank]
  width: number
  maxGap: number
  reports: TideReport[]
  rules: string[]
}

interface TideBank {
  name: string
  keeperId: string
  from: number
}

export function readTideWindows(report: TideReport, width: number, maxGap: number, repeat: boolean) {
  const repeated = repeat && report.repeat
  const secondBank = repeated || report.west
  const tides = report.east.map((east, i) => {
    const west = secondBank[i]
    const start = Math.max(east, west)
    const end = Math.min(east, west) + width
    const gap = Math.abs(east - west)
    return { east, west, start, end, gap, approved: gap <= maxGap && start < end }
  })
  const matched = tides.every((tide) => tide.approved)
  // Старый архив хранит сверенные таблицы, но не отдельные отметки берегов.
  const confirmations = (repeated ? report.repeatConfirmations : report.confirmations) ?? [matched, matched]
  return { tides, confirmations, open: matched && confirmations.every(Boolean) && Boolean(report.keeper) }
}

const eastInk = '#9bdaea'
const westInk = '#f2c488'
const readyInk = '#99e0aa'
const heldInk = '#f3a292'
const axis = 123
const scale = 8
const xAt = (minute: number) => axis + minute * scale

function Tower({ x, name, ink, open, onClick }: { x: number; name: string; ink: string; open: boolean; onClick?: () => void }) {
  const drawing = (
    <g transform={`translate(${x} 37)`} fill={ink}>
      <path d="M-26 35h52v29h-52z M-19 20h38v10h-38z" opacity=".34" />
      <path d="M-36 37-21 25h42l15 12z M-28 21-14 9h28l14 12z" />
      <circle cy="48" r="10" fill="#192c36" stroke={ink} />
      <path d="M0 42v6l4 4" fill="none" stroke={ink} strokeWidth="2" />
      <circle cy="3" r="4" fill={open ? readyInk : heldInk} />
      <text y="85" fill={ink} textAnchor="middle" fontSize="13">{name}</text>
    </g>
  )
  return onClick ? <Hot tip={`Смотритель башни — ${name}`} onClick={onClick}>{drawing}</Hot> : drawing
}

export function TideWindowsView({ data, onOpen }: { data: TideWindowsData; onOpen: (id: string) => void }) {
  const date = useStore((s) => s.date)
  if (!data.reports.length) return null
  return <TideReportView key={date} data={data} date={date} onOpen={onOpen} />
}

function TideReportView({ data, date, onOpen }: { data: TideWindowsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.reports.reduce((latest, report, i) => report.date <= date ? i : latest, 0))
  const [selectedTide, selectTide] = useState<number | null>(null)
  const [repeat, setRepeat] = useState(false)
  const report = data.reports[index]
  const { tides, confirmations, open } = readTideWindows(report, data.width, data.maxGap, repeat)
  const matching = tides.filter((tide) => tide.approved).length
  const maxGap = Math.max(...tides.map((tide) => tide.gap))
  const selected = selectedTide == null ? null : tides[selectedTide]
  const [east, west] = data.banks
  const setReport = (next: number): void => {
    setIndex(next)
    selectTide(null)
    setRepeat(false)
  }
  const queue = (
    <ol>
      {report.ships.map((ship, i) => (
        <li key={ship.name}>
          <b>{ship.name}</b> · {ship.cargo} · {open && i < tides.length ? `проводка в прилив №${i + 1}` : 'ждёт у внешнего буя'}
        </li>
      ))}
    </ol>
  )

  return (
    <PowerScreen
      kind="tideWindows"
      cls="oz"
      title="Служба двух башен"
      ruler={report.keeper
        ? { id: report.keeperId ?? undefined, name: report.keeper, role: open ? 'Подписывает проход' : 'Хранит часы, подпись приостановлена' }
        : { name: 'Часы без держателя', role: 'Вакансия' }}
      onOpen={onOpen}
      why={repeat ? (open ? 'Пробный протокол принят. Проход разрешён на три прилива.' : 'Пробный протокол не принят. Заморский вход остаётся закрытым.') : report.note}
      status={open ? 'Рейд открыт по расписанию' : 'Глухой рейд'}
      tone={open ? 'ok' : 'bad'}
      stats={[
        { v: `${matching} из ${tides.length}`, l: 'приливов согласовано', tone: open ? 'ok' : 'bad' },
        { v: `${maxGap} мин`, l: `разница, допуск ${data.maxGap} мин`, tone: open ? 'ok' : 'bad' },
        { v: open ? Math.max(0, report.ships.length - tides.length) : report.ships.length, l: 'судов ждут у буя' },
      ]}
      wide
      min={420}
      picture={(
        <svg viewBox="0 0 560 390" role="group" aria-label="Две башни, окна трёх приливов и очередь судов">
          <rect width="560" height="390" rx="12" fill="#142832" />
          <path d="M0 90Q70 64 159 84L189 132H0ZM560 85Q477 62 399 87L372 132H560Z" fill="#32413d" />
          <path d="M171 114q55-12 109 0t109 0m-200 9q44-9 91 0t92 0" fill="none" stroke="#719299" />
          <Tower x={88} name={east.name} ink={eastInk} open={open} onClick={report.date >= east.from ? () => onOpen(east.keeperId) : undefined} />
          <Tower x={472} name={west.name} ink={westInk} open={open} onClick={report.date >= west.from ? () => onOpen(west.keeperId) : undefined} />
          <text x="280" y="61" fill="#e1eff0" textAnchor="middle" fontSize="18">Северный пролив</text>
          <text x="280" y="84" fill={open ? readyInk : heldInk} textAnchor="middle" fontSize="13">{open ? 'Проход с лоцманом' : 'Заморский вход закрыт'}</text>

          <g fontSize="12" fill="#cbdadd">
            {[10, 15, 20, 25, 30, 35, 40].map((n) => (
              <g key={n}>
                <path d={`M${xAt(n)} 157v153`} stroke="#324854" />
                <text x={xAt(n)} y="151" textAnchor="middle">{n}</text>
              </g>
            ))}
            <text x="459" y="151">мин</text>
          </g>
          {tides.map((tide, i) => {
            const y = 164 + i * 49
            const resultColor = tide.approved ? readyInk : heldInk
            return (
              <Hot key={i} tip={`Прилив №${i + 1}, расхождение ${tide.gap} мин`} expanded={selectedTide === i} onClick={() => selectTide(selectedTide === i ? null : i)}>
                <rect x="14" y={y} width="530" height="43" rx="6" fill={selectedTide === i ? '#2d4450' : '#1a303a'} stroke={selectedTide === i ? '#d5ecea' : 'transparent'} />
                <text x="30" y={y + 26} fill="#e1eff0" fontSize="14">Прилив {i + 1}</text>
                <rect x={xAt(tide.east)} y={y + 8} width={data.width * scale} height="10" rx="3" fill={eastInk} />
                <rect x={xAt(tide.west)} y={y + 24} width={data.width * scale} height="10" rx="3" fill={westInk} />
                {tide.approved && (
                  <rect x={xAt(tide.start)} y={y + 5} width={(tide.end - tide.start) * scale} height="32" fill={resultColor} fillOpacity=".15" stroke={resultColor} strokeDasharray="3 2" />
                )}
                <text x="485" y={y + 26} fill={resultColor} fontSize="14">{tide.gap} мин</text>
              </Hot>
            )
          })}
          <path d="M23 327h514" stroke="#49636b" />
          <g fontSize="12" fill="#e1eff0">
            {report.ships.map((ship, i) => {
              const x = (i + 0.5) * 560 / report.ships.length
              return (
                <g key={ship.name} transform={`translate(${x} 350)`} textAnchor="middle">
                  <path d="M-13 0h26l-5 5H-8z M-7-2 0-13 7-2z" fill={open ? readyInk : heldInk} />
                  <text y="24">{ship.name}</text>
                </g>
              )
            })}
          </g>
        </svg>
      )}
      tap="Башня открывает карточку смотрителя, прилив — протокол замера."
      picked={selected && selectedTide != null ? (
        <>
          <b>Прилив №{selectedTide + 1}</b>
          <p>{east.name} · {selected.east}–{selected.east + data.width} мин<br />{west.name} · {selected.west}–{selected.west + data.width} мин</p>
          <p>{open ? `Проход открыт с ${selected.start}-й до ${selected.end}-й минуты.` : selected.approved ? 'Окно совпало. Заморский вход ждёт утверждения всей тройки.' : `Расхождение превышает допуск в ${data.maxGap} мин. Действует Глухой рейд.`}</p>
        </>
      ) : null}
      onUnpick={() => selectTide(null)}
      year={{ min: 0, max: data.reports.length - 1, value: index, onChange: setReport, from: data.reports[0].year, to: data.reports.at(-1)?.year, now: `${report.year} г.`, label: 'Год сверки' }}
      trouble={{
        text: 'Один спорный замер закрывает весь внешний рейд. Местные лодки продолжают ходить внутри гаваней по своим часам.',
        tone: open ? 'mute' : 'bad',
        children: report.repeat && (
          <TrialToggle label="Повторный замер" pressed={repeat} onClick={() => setRepeat((value) => !value)} />
        ),
      }}
      record={{
        title: 'Журнал сверки',
        body: <ul>
          {data.banks.map((bank, i) => <li key={bank.name}><b>Подпись · {bank.name}</b> · {confirmations[i] ? 'подтверждена' : 'не получена'}</li>)}
          <li><b>Срок расписания</b> · {open ? 'действует на три прилива; затем нужна новая сверка' : 'приостановлен до годной сверки'}</li>
          <li><b>Место держателя часов</b> · {report.keeper ? `занято · ${report.keeper}` : 'свободно до принятия годной таблицы с двумя подписями'}</li>
        </ul>,
      }}
      sections={[{ title: 'Очередь у внешнего буя', body: queue }]}
      rules={data.rules}
    />
  )
}

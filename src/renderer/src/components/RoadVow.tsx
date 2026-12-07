import { useState } from 'react'
import { useStore } from '../store'
import { Hot, PowerScreen } from './PowerScreen'
import { TrialToggle } from './PowerFrame'

interface RoadPost {
  province: number
  name: string
  available: boolean
  guides: number
  beds: number
  overlap: number
  blocked?: boolean
  holder?: string
  holderId?: string
}

interface RoadRoute {
  id: string
  name: string
  posts: number[]
  bypassFor?: string
}

interface RoadReport {
  year: number
  date: number
  keeper: string
  keeperId: string
  note: string
  nights: number
  posts: RoadPost[]
  trial?: { post: number; guides: number; overlap: number }
}

export interface RoadVowData {
  days: number
  minGuides: number
  minBeds: number
  routes: RoadRoute[]
  reports: RoadReport[]
  rules: string[]
}

export function evaluateRoadVow(data: RoadVowData, report: RoadReport, trial: boolean) {
  const change = trial ? report.trial : undefined
  const posts = report.posts.map((row) => {
    const post = change?.post === row.province ? { ...row, guides: change.guides, overlap: change.overlap } : row
    const problems = [
      !post.available && 'Приют ещё не построен',
      post.blocked && 'Переправа повреждена',
      post.guides < data.minGuides && 'Мало проводников',
      post.beds < data.minBeds && 'Мало свободных мест',
      post.overlap < report.nights && 'Смены не провели ночь вместе',
    ].filter(Boolean)
    return { ...post, ready: problems.length === 0, problems }
  })
  const postById = new Map(posts.map((post) => [post.province, post]))
  const chains = data.routes.map((route) => {
    const firstBreak = route.posts.findIndex((id) => !postById.get(id)?.ready)
    const lastPost = postById.get(route.posts[firstBreak - 1])
    return { ...route, firstBreak, lastPost, open: firstBreak < 0 }
  })
  const routes = chains.map((route) => {
    const main = chains.find(({ id }) => id === route.bypassFor)
    return {
      ...route,
      reserve: route.open && Boolean(main?.open),
      authority: main?.lastPost,
      operating: route.open && !main?.open,
    }
  })
  return { posts, routes }
}

const POINTS: Record<number, [number, number]> = {
  3975: [345, 257], 3957: [189, 205], 3939: [140, 103], 3983: [64, 56],
  4026: [282, 85], 4039: [437, 162], 4094: [541, 89],
}
const ROAD_COLORS = { open: '#9de0c5', closed: '#f3a596', waiting: '#beaca6', reserve: '#f3cd87' }

export function RoadVowView({ data, onOpen }: { data: RoadVowData; onOpen: (id: string) => void }) {
  const date = useStore((s) => s.date)
  if (!data.reports.length) return null
  return <RoadArchive key={date} data={data} date={date} onOpen={onOpen} />
}

function RoadArchive({ data, date, onOpen }: { data: RoadVowData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.reports.reduce((latest, report, i) => report.date <= date ? i : latest, 0))
  const [selectedId, select] = useState<number | null>(null)
  const [trial, setTrial] = useState(false)
  const report = data.reports[index]
  const { posts, routes } = evaluateRoadVow(data, report, trial)
  const selected = posts.find((post) => post.province === selectedId)
  const main = routes.find((route) => route.id === 'salt')
  const bypass = routes.find((route) => route.bypassFor === 'salt')
  const rootOpen = posts.find((post) => post.province === 3975)?.ready
  const holderId = selected?.holderId
  const status = !rootOpen ? 'Первый двор закрыт' : main?.open ? 'Соляной тракт открыт' : bypass?.operating ? 'Обход открыт' : 'Пустая дверь'
  const colorBySegment = new Map<string, { points: [number, number][]; ink: string; dashed: boolean }>()
  for (const route of routes) {
    for (let i = 1; i < route.posts.length; i++) {
      const pair = route.posts.slice(i - 1, i + 1)
      const key = pair.join('-')
      if (colorBySegment.has(key)) continue
      const broken = route.firstBreak === i
      const downstream = route.firstBreak >= 0 && route.firstBreak < i
      const ink = broken ? ROAD_COLORS.closed : downstream ? ROAD_COLORS.waiting : route.reserve ? ROAD_COLORS.reserve : ROAD_COLORS.open
      colorBySegment.set(key, { points: pair.map((id) => POINTS[id]), ink, dashed: broken || downstream || route.reserve })
    }
  }

  return (
    <PowerScreen
      kind="roadVow"
      cls="gv"
      title="Обет дороги"
      ruler={{ id: report.keeperId, name: report.keeper, role: rootOpen ? 'Ведёт общий реестр' : 'Хранит книги' }}
      onOpen={onOpen}
      why={trial && bypass?.operating && bypass.authority?.holder ? `${bypass.authority.holder} открывает обход. Мост у Обербрука по-прежнему закрыт.` : report.note}
      status={status}
      tone={!rootOpen || !main?.open && !bypass?.operating ? 'bad' : bypass?.operating ? 'warn' : 'ok'}
      stats={[
        { v: routes.filter((route) => route.operating).length, l: 'открытых путей' },
        { v: `${data.days} дней`, l: 'длится обет' },
        { v: `${data.minGuides} / ${data.minBeds}`, l: 'проводники / места' },
      ]}
      wide
      min={450}
      picture={
        <svg className="gv-routes" viewBox="0 0 600 325" role="group" aria-label="Соляной тракт, запасной и восточный ходы">
          <rect width="600" height="325" rx="12" fill="#222c35" />
          <path d="M0 125 71 33 104 54 148 9 189 65 235 43 261 70 308 16 365 123 413 78 459 17 495 47 537 24 600 118V291H0Z" fill="#3c4650" />
          <path d="m71 33 33 21 44-45 41 56-23-11-18 17-17-27-12 25-16-5-32 19-16-13zM308 16l57 107-38-44-11 13-16-23-34 20zM459 17l36 30 42-23 63 94-47-51-19 13-17-25-24 13-36-14-35 22z" fill="#ddd9cd" opacity=".72" />
          <path d="M0 292Q108 193 201 239T399 232 600 197V325H0Z" fill="#313b42" />
          <g stroke="#53616b" fill="none" opacity=".55">
            <path d="M0 149 64 110l65 32 67-35 64 23 43-34 76 77 57-51 63 25 101-26" />
            <path d="M0 169l67-35 61 36 68-43 62 25 44-30 78 72 57-48 61 25 102-23" />
            <path d="M0 187l75-35 57 41 70-41 56 24 45-29 75 68 59-42 61 21 102-22" />
          </g>
          {[...colorBySegment].map(([key, { points: [[x1, y1], [x2, y2]], ink, dashed }]) => (
            <path key={key} d={`M${x1} ${y1} L${x2} ${y2}`} stroke={ink} strokeWidth="4" strokeDasharray={dashed ? '7 6' : undefined} strokeLinecap="round" />
          ))}
          {posts.map((post) => {
            const [x, y] = POINTS[post.province]
            const tint = !post.available ? ROAD_COLORS.waiting : post.ready ? ROAD_COLORS.open : ROAD_COLORS.closed
            return (
              <Hot key={post.province} tip={`${post.name} — ${post.ready ? 'пост готов' : 'пост закрыт'}`} expanded={selectedId === post.province} onClick={() => select(selectedId === post.province ? null : post.province)}>
                <g transform={`translate(${x} ${y})`}>
                  <rect x="-28" y="-28" width="56" height="56" fill="transparent" />
                  <circle r="20" fill="#1e272d" stroke={tint} strokeWidth={selectedId === post.province ? 3 : 1.5} />
                  <path d="M-11-4 0-13 11-4ZM-9-2h18v13H3V3h-6v8h-6Z" fill={tint} />
                  <text y={post.province === 4026 ? -28 : 39} textAnchor="middle" fill="#fff2db" stroke="#222c35" strokeWidth="4" paintOrder="stroke" fontSize="18" fontWeight="600">{post.name}</text>
                </g>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Выберите пост для сведений о дежурстве. Сплошная — проход, красный штрих — разрыв, жёлтый — резерв."
      picked={selected && (
        <>
          <b>{selected.name}</b>
          <p>Проводники — {selected.guides} · свободные места — {selected.beds} · общие ночи — {selected.overlap}</p>
          <p>{selected.ready ? 'Дежурство принято по условиям обета.' : selected.problems.join('. ') + '.'}</p>
          {holderId && <button type="button" className="vl2-btn" onClick={() => onOpen(holderId)}>{selected.holder}</button>}
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.reports.length - 1, value: index, onChange: (next) => {
        setIndex(next)
        select(null)
        setTrial(false)
      }, from: data.reports[0].year, to: data.reports.at(-1)?.year, now: `${report.year} г.`, label: 'Год обета' }}
      trouble={{
        text: 'Ближайший открытый пост организует спасение. Обход принимает караваны после проверки всей запасной цепи.',
        tone: main?.open ? 'mute' : 'warn',
        children: report.trial && (
          <TrialToggle label="Смена в Хольцштейне" pressed={trial} onClick={() => setTrial((value) => !value)} />
        ),
      }}
      record={{
        title: 'Книга двора',
        body: <>
          <p>{rootOpen ? `Смена первого двора принята по состоянию на ${report.year} г. · ${report.keeper}` : 'Первый двор ждёт новой приёмки смены.'}</p>
          <ul>
            {routes.map((route) => <li key={route.id}>
              <b>{route.name}</b>{' · '}
              {route.reserve ? 'резерв, пошлина не взимается' : route.operating ? `пошлина действует · ${route.authority?.holder ?? report.keeper}` : 'пошлина приостановлена до приёмки'}
            </li>)}
          </ul>
          <p><b>Спасение</b> · приюты принимают путников и высылают помощь без пошлины.</p>
          <ul>
            {routes.filter((route) => !route.open && route.lastPost).map((route) => (
              <li key={route.id}>{route.name} · помощь с поста {route.lastPost?.name}</li>
            ))}
          </ul>
        </>,
      }}
      rules={data.rules}
    />
  )
}

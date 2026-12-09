import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface DrumsTrial { id: string; label: string; why: string; set: Record<number, string> }
interface DrumsRecord { year: number; date: number; oaths: string; head: string; note: string; ruler: string; rulerId: string; trials?: DrumsTrial[] }
interface DrumsHead { key: string; name: string; post: number; entryId: string; leaderId: string; color: string }

export interface DrumsData {
  threshold: number
  posts: { province: number; name: string; x: number; y: number }[]
  links: [number, number][]
  heads: DrumsHead[]
  records: DrumsRecord[]
  rules: string[]
}

/**
 * Барабанная цепь: бой головы идёт от поста к соседу, пока пост присягнул этой голове или нейтрален.
 * Голова цепи — та, чей бой дошёл не меньше чем до `threshold` постов; при равенстве остаётся прежняя.
 */
export function hearDrums(data: DrumsData, year: number, trials: DrumsTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const oath = new Map<number, string>(data.posts.map((p, i) => [p.province, record.oaths[i]]))
  for (const t of trials) for (const [post, letter] of Object.entries(t.set)) oath.set(Number(post), letter)
  for (const h of data.heads) oath.set(h.post, h.key)
  const near = new Map<number, number[]>()
  for (const [a, b] of data.links) {
    near.set(a, [...(near.get(a) ?? []), b])
    near.set(b, [...(near.get(b) ?? []), a])
  }
  const reach: Record<string, Set<number>> = {}
  for (const head of data.heads) {
    const seen = new Set([head.post])
    const queue = [head.post]
    while (queue.length) {
      for (const next of near.get(queue.shift()!) ?? []) {
        const letter = oath.get(next)
        if (!seen.has(next) && (letter === head.key || letter === 'n')) { seen.add(next); queue.push(next) }
      }
    }
    reach[head.key] = seen
  }
  const best = Math.max(...data.heads.map((h) => reach[h.key].size))
  const top = data.heads.filter((h) => reach[h.key].size === best)
  const incumbent = top.find((h) => h.leaderId === record.rulerId)
  const leader = best < data.threshold ? null : top.length === 1 ? top[0] : incumbent ?? null
  return { record, oath, reach, leader, best }
}

export function DrumsView({ data, onOpen }: { data: DrumsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <DrumsSheet key={date} data={data} date={date} onOpen={onOpen} />
}

const LETTER_COLOR: Record<string, string> = { n: '#8a8a90', x: '#2a2a30' }

function DrumsSheet({ data, date, onOpen }: { data: DrumsData; date: number; onOpen: (id: string) => void }) {
  const world = useStore((state) => state.world)
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [watch, setWatch] = useState<string | null>(null)
  const [post, setPost] = useState<number | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { oath, reach, leader, best } = hearDrums(data, record.year, active)
  const shown = data.heads.find((h) => h.key === (watch ?? leader?.key)) ?? data.heads.find((h) => reach[h.key].size === best)!
  const nameOf = (id: string) => world?.entries.find((e) => e.id === id)?.base.name ?? ''
  const colorOf = (letter: string) => LETTER_COLOR[letter] ?? data.heads.find((h) => h.key === letter)?.color ?? '#888'
  const change = (next: number) => { setIndex(next); setPost(null); setOn([]); setWatch(null) }
  const pos = (p: { x: number; y: number }) => ({ x: 30 + p.x * 3.7, y: 22 + p.y * 2.5 })
  const at = new Map(data.posts.map((p) => [p.province, pos(p)]))
  const silent = [...oath.values()].filter((l) => l === 'x').length
  const picked = data.posts.find((p) => p.province === post)

  return (
    <PowerScreen
      kind="drums"
      cls="orb-nz"
      title="Круг барабанщиков Уграг-Тара"
      ruler={leader ? (leader.key === record.head ? { id: record.rulerId, name: record.ruler, role: 'Голова цепи' } : { id: leader.leaderId, name: nameOf(leader.leaderId), role: 'Голова цепи' }) : { id: '', name: 'Немой лес', role: 'Вождя нет, решает Ратуша' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={leader ? `Слышен «${leader.name}»` : 'Немой лес'}
      tone={leader ? (best === data.threshold ? 'warn' : 'ok') : 'bad'}
      stats={[
        { v: `${reach[shown.key].size}/${data.posts.length}`, l: `постов слышат «${shown.name}»`, tone: reach[shown.key].size >= data.threshold ? 'ok' : 'warn' },
        { v: data.threshold, l: 'нужно для Головы цепи' },
        { v: silent, l: 'молчащих барабанщиков', tone: silent ? 'warn' : 'ok' },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 440 290" role="group" aria-label="Семнадцать постов цепи: цвет поста — чья лента на нём; кольцом отмечены посты, слышащие выбранную голову" style={{ display: 'block', width: '100%', maxHeight: 'min(460px, 85vh)' }}>
          <rect width="440" height="290" rx="12" fill="#14201a" />
          {data.links.map(([a, b]) => {
            const p = at.get(a)!, q = at.get(b)!
            const heard = reach[shown.key].has(a) && reach[shown.key].has(b)
            return <line key={`${a}-${b}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={heard ? shown.color : '#3a4a40'} strokeWidth={heard ? 3 : 1} />
          })}
          {data.posts.map((p) => {
            const c = at.get(p.province)!
            const letter = oath.get(p.province)!
            const head = data.heads.find((h) => h.post === p.province)
            return (
              <Hot key={p.province} expanded={post === p.province} tip={`${p.name}: ${letter === 'x' ? 'молчит' : letter === 'n' ? 'нейтральный пост' : `лента «${data.heads.find((h) => h.key === letter)?.name}»`}`} onClick={() => setPost(post === p.province ? null : p.province)}>
                {reach[shown.key].has(p.province) && <circle cx={c.x} cy={c.y} r={head ? 19 : 14} fill="none" stroke={shown.color} strokeWidth="2" strokeDasharray="3 2" />}
                <circle cx={c.x} cy={c.y} r={head ? 14 : 9} fill={colorOf(letter)} stroke={post === p.province ? '#fff' : '#0c1410'} strokeWidth="2" />
                {head && <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#10140e">Б</text>}
                {letter === 'x' && <text x={c.x} y={c.y + 4} textAnchor="middle" fontSize="12" fill="#e0a090">×</text>}
                <text x={c.x} y={c.y + (head ? 29 : 22)} textAnchor="middle" fontSize="8.5" fill="#c8d4c8">{p.name}</text>
              </Hot>
            )
          })}
        </svg>
      }
      tap="Нажмите на пост: чья на нём лента. Ниже — выбор головы"
      picked={
        <>
          <div role="group" aria-label="Чей бой смотреть">
            {data.heads.map((h) => (
              <TrialToggle key={h.key} label={`${h.name}: ${reach[h.key].size}`} pressed={shown.key === h.key} onClick={() => setWatch(h.key)} />
            ))}
          </div>
          {picked && (
            <>
              <h4>{picked.name}</h4>
              <p>{oath.get(picked.province) === 'x' ? 'Барабанщик молчит: бой через этот пост не идёт.' : oath.get(picked.province) === 'n' ? 'Нейтральный пост повторяет любой бой.' : `Лента «${data.heads.find((h) => h.key === oath.get(picked.province))?.name}»: пост повторяет только её бой.`}</p>
            </>
          )}
        </>
      }
      onUnpick={() => setPost(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Год цепи' }}
      trouble={{
        text: `Если ни одна голова не дошла до ${data.threshold} постов, наступает Немой лес: Ратуша Уграг-Тара решает без вождя.`,
        tone: leader ? 'mute' : 'bad',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((v) => v !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Каждый из семнадцати постов носит ленту одной из четырёх голов или остаётся нейтральным.</li>
            <li>Бой идёт от барабана головы к соседнему посту, если на нём та же лента или никакой.</li>
            <li>Голова цепи — та, чей бой дошёл не меньше чем до одиннадцати постов.</li>
          </ol>
          <h4>Пример</h4>
          <p>В 1010 году Старый Рык слышен на одиннадцати постах, Дальний Бой — на десяти. Узел Угрул-Дум перейдёт к Вугору — и ни у кого не останется одиннадцати.</p>
          <h4>Что может игрок</h4>
          <p>Склонить барабанщика на свою ленту, заставить пост замолчать, найти нужную шкуру для Старого Рыка.</p>
        </>
      }
    />
  )
}

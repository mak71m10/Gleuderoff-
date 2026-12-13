import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface WeightVilayet { id: string; name: string; color: string }
interface WeightMarket { id: string; name: string; vilayet: string }
interface WeightTrial {
  id: string
  label: string
  why: string
  /** сдвиг расхождения каждой гири (Мать легче Камня) */
  shift?: number
  /** вилайеты или рынки, где гири выправлены до нуля */
  fix?: string[]
  /** вилайеты или рынки, где гири подточены на столько зёрен */
  bend?: { ids: string[]; by: number }[]
}
interface WeightRecord {
  year: number
  date: number
  /** расхождение двадцати шести гирь в ячменных зёрнах, по порядку рынков */
  drift: number[]
  sheikh: string
  sheikhId: string
  holder: string
  holderId: string
  note: string
  trials?: WeightTrial[]
}

export interface WeightsData {
  vilayets: WeightVilayet[]
  markets: WeightMarket[]
  /** сколько ровных гирь нужно шейху */
  need: number
  guild: { name: string; id: string }
  records: WeightRecord[]
  rules: string[]
}

type Kind = 'even' | 'curved' | 'light'
const kindOf = (grains: number): Kind => (grains <= 1 ? 'even' : grains <= 3 ? 'curved' : 'light')
const COLOR: Record<Kind, string> = { even: '#8fc47a', curved: '#e0b050', light: '#d8604a' }

/** Ровная гиря — расхождение с Матерью не больше зерна. Ровных меньше need — Лёгкий год: правит Ряд Весовщиков. */
export function evaluateWeights(data: WeightsData, record: WeightRecord, trials: WeightTrial[] = []) {
  const rows = data.markets.map((m, i) => {
    let grains = record.drift[i] ?? 0
    for (const t of trials) {
      if (t.fix?.some((id) => id === m.vilayet || id === m.id)) grains = 0
    }
    for (const t of trials) {
      grains += t.shift ?? 0
      for (const b of t.bend ?? []) if (b.ids.some((id) => id === m.vilayet || id === m.id)) grains += b.by
    }
    grains = Math.max(0, grains)
    return { ...m, grains, kind: kindOf(grains) }
  })
  const count = (kind: Kind) => rows.filter((r) => r.kind === kind).length
  const even = count('even')
  return { rows, even, curved: count('curved'), light: count('light'), thin: even < data.need }
}

export function WeightsView({ data, onOpen }: { data: WeightsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <WeightsSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function WeightsSheet({ data, date, onOpen }: { data: WeightsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateWeights(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const keeper = !active.length
    ? { id: record.holderId, name: record.holder, role: r.thin ? 'Лёгкий год: правит Ряд' : 'Шейх Базара' }
    : r.thin
      ? { id: data.guild.id, name: data.guild.name, role: 'Лёгкий год: правит Ряд' }
      : { id: record.sheikhId, name: record.sheikh, role: 'Шейх Базара' }
  const total = r.rows.length
  const barW = 330

  return (
    <PowerScreen
      kind="weights"
      cls="lz-ks"
      title="Весовая палата Ибн-Ира"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={r.thin ? 'Лёгкий год' : r.even === data.need ? 'Шейх на краю' : 'Гири ровные'}
      tone={r.thin ? 'bad' : r.even === data.need ? 'warn' : 'ok'}
      stats={[
        { v: r.even, l: `ровных гирь из ${total} (нужно ${data.need})`, tone: r.thin ? 'bad' : r.even === data.need ? 'warn' : 'ok' },
        { v: r.curved, l: 'кривых (расхождение 2–3 зерна)', tone: r.curved > 6 ? 'warn' : undefined },
        { v: r.light, l: 'лёгких (4 зерна и больше)', tone: r.light ? 'bad' : undefined },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 300" role="group" aria-label="Двадцать шесть гирь рынков и их расхождение с Матерью" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="300" rx="12" fill="#17130e" />
          <text x="20" y="24" fontSize="11" fill="#e8dcc0">Поверка: каждая гиря против Матери (число — зёрен расхождения)</text>
          {/* полоса «ровных»: сколько из 26 */}
          <rect x="20" y="34" width={barW} height="10" rx="5" fill="#2a2418" />
          <rect x="20" y="34" width={(barW * r.even) / total} height="10" rx="5" fill={r.thin ? '#d8604a' : '#8fc47a'} />
          <line x1={20 + (barW * data.need) / total} x2={20 + (barW * data.need) / total} y1="30" y2="48" stroke="#fff1c4" strokeWidth="2" />
          <text x={20 + (barW * data.need) / total} y="60" textAnchor="middle" fontSize="9" fill="#fff1c4">{data.need}</text>
          <text x="436" y="43" textAnchor="end" fontSize="12" fontWeight="700" fill={r.thin ? '#e87a6a' : '#b8e0a0'}>{r.even}/{total}</text>
          {data.vilayets.map((v, vi) => {
            const row = r.rows.filter((m) => m.vilayet === v.id)
            const y = 74 + vi * 56
            return (
              <g key={v.id}>
                <text x="20" y={y + 22} fontSize="10" fontWeight="700" fill={v.color}>{v.name.replace('Вилайет ', '')}</text>
                {row.map((m, j) => {
                  const x = 84 + j * 35
                  const on1 = selected === m.id
                  return (
                    <Hot key={m.id} expanded={on1} tip={`${m.name}: ${m.grains} зёрен`} onClick={() => select(on1 ? null : m.id)}>
                      <rect x={x} y={y} width="31" height="44" rx="6" fill="#211c14" stroke={on1 ? '#fff' : '#3a3224'} strokeWidth={on1 ? 2 : 1} />
                      <path d={`M${x + 8} ${y + 22}h15l3 10h-21zM${x + 11} ${y + 22}v-4h9v4`} fill={COLOR[m.kind]} stroke="#0e0a06" strokeWidth="0.8" />
                      <text x={x + 15.5} y={y + 14} textAnchor="middle" fontSize="11" fontWeight="700" fill={COLOR[m.kind]}>{m.grains}</text>
                      <text x={x + 15.5} y={y + 41} textAnchor="middle" fontSize="6.5" fill="#b8a888">{m.name.length > 7 ? m.name.slice(0, 6) + '…' : m.name}</text>
                    </Hot>
                  )
                })}
              </g>
            )
          })}
        </svg>
      }
      tap="Нажмите на гирю: рынок, расхождение в зёрнах и что с ней делать"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>
            Расхождение с Матерью — <b>{picked.grains}</b> {picked.grains === 1 ? 'зерно' : 'зёрен'}:{' '}
            {picked.kind === 'even' ? 'гиря ровная, рынок под клеймом.' : picked.kind === 'curved' ? 'гиря кривая, в счёт ровных не идёт.' : 'гиря лёгкая, клеймо с рынка снимают.'}
          </p>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'День Поверки' }}
      trouble={{
        text: `Ровных гирь меньше ${data.need} — Лёгкий год: Ряд Весовщиков закрывает рынки и правит от имени Матери; шейх не издаёт указов весь год.`,
        tone: r.thin ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>Шейх Базара издаёт указы, пока на двадцати шести рынках стоят ровные гири — не меньше восемнадцати. Проверяет их Ряд Весовщиков, и он же правит в Лёгкий год.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>В день Поверки каждую гирю кладут на весы против Матери-гири и меряют расхождение в ячменных зёрнах.</li>
            <li>Ноль или одно зерно — гиря ровная. Два-три — кривая. Четыре и больше — лёгкая (или тяжёлая).</li>
            <li>Ровных не меньше восемнадцати — правит шейх. Меньше — Лёгкий год.</li>
            <li>Раз в тридцать лет Мать-гирю кладут на Камень Храма: если она легче, расхождение каждой гири сдвигается на то же число зёрен.</li>
          </ol>
          <h4>Пример с числами</h4>
          <p>1010 год: ровных ровно восемнадцать. Если Мать на Камне окажется легче на зерно, ровными останутся только гири с нулём — одиннадцать из двадцати шести, и начнётся Лёгкий год.</p>
          <h4>Что может игрок</h4>
          <p>Перелить гири у Юсуфа Гирника, поймать Хасана на подточке, договориться с Лю Чжэнем о ляне, отказать Джаке в тяжёлой мере или открыть Поверку Матери раньше срока.</p>
        </>
      }
    />
  )
}

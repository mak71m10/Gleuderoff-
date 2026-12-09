import { useStore } from '../store'
import { Hot, PowerScreen } from './PowerScreen'
import { clamp, TrialButtons, useSheet, yearSlider, type SheetRecord } from './orcsA'

interface Folk { id: string; name: string; color: string; elderId: string; clause: string }
interface OathTrial { id: string; label: string; why: string; crack: Record<string, number> }
interface OathRecord extends SheetRecord {
  /** трещины на камне каждого народа к концу года (по порядку folks) */
  cracks: number[]
  trials?: OathTrial[]
}

export interface OathStonesData {
  folks: Folk[]
  /** с какой трещины камень считается лопнувшим */
  limit: number
  /** сколько камней должно быть целыми, чтобы Союз держался */
  need: number
  /** предел трещин на камне */
  max: number
  records: OathRecord[]
  rules: string[]
}

export function readOath(data: OathStonesData, year: number, trials: OathTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const stones = data.folks.map((f, i) => {
    const cracks = clamp(record.cracks[i] + trials.reduce((s, t) => s + (t.crack[f.id] ?? 0), 0), 0, data.max)
    return { ...f, cracks, whole: cracks < data.limit }
  })
  const wholeCount = stones.filter((s) => s.whole).length
  return { stones, wholeCount, held: wholeCount >= data.need, united: wholeCount === stones.length }
}

export function OathStonesView({ data, onOpen }: { data: OathStonesData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <OathSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function OathSheet({ data, date, onOpen }: { data: OathStonesData; date: number; onOpen: (id: string) => void }) {
  const { index, record, active, on, selected, select, change, toggle } = useSheet(data.records, date)
  const { stones, wholeCount, held, united } = readOath(data, record.year, active)
  const picked = stones.find((s) => s.id === selected)
  const step = 420 / stones.length
  const tone = united ? 'ok' : held ? 'warn' : 'bad'

  return (
    <PowerScreen
      kind="oathStones"
      cls="oa oa-oath"
      title="Круг Камней присяги"
      ruler={{ id: record.rulerId, name: record.ruler, role: 'Король из дома Норец' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={united ? 'Единый стяг' : held ? 'Союз держится' : 'Союз распался'}
      tone={tone}
      stats={[
        { v: `${wholeCount} из ${stones.length}`, l: `камней целы (нужно ${data.need})`, tone },
        { v: Math.max(...stones.map((s) => s.cracks)), l: 'трещин на самом больном камне' },
        { v: data.limit, l: 'трещины — камень лопается, народ уходит' },
      ]}
      wide
      min={430}
      picture={
        <svg viewBox="0 0 450 270" role="group" aria-label="Четыре камня присяги: трещины показывают обиды народа" style={{ display: 'block', width: '100%', maxHeight: 'min(420px, 85vh)' }}>
          <defs>
            <linearGradient id="oath-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1f2430" /><stop offset="1" stopColor="#12151c" /></linearGradient>
          </defs>
          <rect width="450" height="270" rx="12" fill="url(#oath-sky)" />
          <path d="M0 205Q60 190 120 205T250 205T380 205T450 200V270H0Z" fill="#2a2a24" />
          <path d="M215 40l10-14l10 14l-3 8h-14z" fill="#d8c48a" opacity="0.85" />
          {stones.map((s, i) => {
            const x = 15 + i * step + step / 2
            const top = 70
            return (
              <Hot key={s.id} expanded={selected === s.id} tip={`${s.name}: трещин ${s.cracks}`} onClick={() => select(selected === s.id ? null : s.id)}>
                <rect x={x - 40} y="58" width="80" height="150" fill={selected === s.id ? '#ffffff12' : 'transparent'} />
                <path d={`M${x - 26} 205L${x - 22} ${top + 18}L${x - 8} ${top}L${x + 12} ${top + 6}L${x + 24} ${top + 24}L${x + 28} 205Z`} fill={s.whole ? '#6e6a5e' : '#403d36'} stroke={s.color} strokeWidth="2.5" />
                {Array.from({ length: s.cracks }, (_, k) => (
                  <path key={k} d={`M${x - 14 + k * 7} ${top + 14 + (k % 2) * 8}l5 18l-6 16l7 18l-5 20`} stroke={s.whole ? '#1c1b18' : '#e0735a'} strokeWidth="1.6" fill="none" />
                ))}
                <text x={x} y="228" textAnchor="middle" fontSize="9.5" fill={s.color}>{s.name}</text>
                <text x={x} y="244" textAnchor="middle" fontSize="10" fontWeight="700" fill="#ece8dc">{s.whole ? `трещин ${s.cracks}` : 'лопнул'}</text>
              </Hot>
            )
          })}
          <text x="225" y="262" textAnchor="middle" fontSize="9.5" fill="#b9b49f">{`${data.limit} трещины — камень лопается и народ уходит из Союза`}</text>
        </svg>
      }
      tap="Нажмите на камень: чей он и какую оговорку берегут"
      picked={picked && (
        <>
          <h4>Камень народа «{picked.name}»</h4>
          <p>Оговорка присяги: {picked.clause} Трещин <b>{picked.cracks}</b> — {picked.whole ? 'камень цел' : 'камень лопнул, народ вышел из Союза'}.</p>
          <p>Каждый указ против оговорки даёт трещину. Подарки и уступки залечивают одну в год.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.elderId)}>Старейшина народа →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={yearSlider(data.records, index, change)}
      trouble={{
        text: `Целых камней меньше ${data.need} — «Союз распался»: король остаётся королём одной столицы, горцы, поречане, мернеры и пастухи расходятся по своим долинам.`,
        tone: held ? 'mute' : 'bad',
        children: <TrialButtons record={record} on={on} toggle={toggle} />,
      }}
      rules={data.rules}
    />
  )
}

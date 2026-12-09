import { useState } from 'react'
import { useStore } from '../store'
import { TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'

interface SealKeeper { id: string; name: string; short: string; color: string; entryId: string; text: string }
interface SealTrial {
  id: string
  label: string
  why: string
  /** кто меняет мнение об оттиске: true — признаёт, false — сомневается */
  flip: { keeper: string; to: boolean }[]
}
interface SealRecord {
  year: number
  date: number
  /** где лежит Малая печать и каким оттиском скреплён указ */
  holder: string
  stamp: 'genuine' | 'copy'
  /** признаёт ли оттиск каждый из исполнителей, в порядке keepers */
  trust: boolean[]
  note: string
  trials?: SealTrial[]
}

export interface SealsData {
  keepers: SealKeeper[]
  /** сколько исполнителей должно признать оттиск */
  quorum: number
  records: SealRecord[]
  rules: string[]
}

/** Указ силён, пока оттиск признают не меньше quorum исполнителей; иначе — «Пустой оттиск». */
export function checkSeals(data: SealsData, year: number, trials: SealTrial[] = []) {
  const record = data.records.find((r) => r.year === year) ?? data.records.at(-1)!
  const trust: Record<string, boolean> = Object.fromEntries(data.keepers.map((k, i) => [k.id, record.trust[i] ?? false]))
  for (const t of trials) for (const f of t.flip) trust[f.keeper] = f.to
  const yes = data.keepers.filter((k) => trust[k.id]).length
  return { trust, yes, outcome: yes >= data.quorum ? ('valid' as const) : ('void' as const), record }
}

export function SealsView({ data, onOpen }: { data: SealsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <SealsSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function SealsSheet({ data, date, onOpen }: { data: SealsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const { trust, yes, outcome } = checkSeals(data, record.year, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? data.keepers.find((k) => k.id === selected) : undefined
  const copy = record.stamp === 'copy'
  const step = 426 / data.keepers.length

  return (
    <PowerScreen
      kind="seals"
      cls="em"
      title="Две печати Империи"
      ruler={{ id: 'lore-teyber-2', name: 'Император Тейбер II', role: 'Номинально: печать носит его имя' }}
      onOpen={onOpen}
      why={active.length ? active.map((t) => t.why).join(' ') : record.note}
      status={outcome === 'valid' ? 'Указ в силе' : 'Пустой оттиск'}
      tone={outcome === 'valid' ? (yes === data.quorum ? 'warn' : 'ok') : 'bad'}
      stats={[
        { v: `${yes} / ${data.keepers.length}`, l: `исполнителей признают оттиск; нужно ${data.quorum}`, tone: yes < data.quorum ? 'bad' : yes === data.quorum ? 'warn' : undefined },
        { v: copy ? 'копия' : 'подлинная', l: `Малая печать: ${record.holder}` },
      ]}
      min={430}
      picture={
        <svg viewBox="0 0 450 312" role="group" aria-label="Указ Совета под двумя печатями и пять исполнителей, признающих или не признающих оттиск" style={{ display: 'block', width: '100%', maxHeight: 'min(440px, 85vh)' }}>
          <rect width="450" height="312" rx="12" fill="#1c1a1d" />
          <rect x="105" y="14" width="240" height="96" rx="4" fill="#d9cfb4" stroke="#7a6a48" />
          <path d="M125 36H325M125 50H325M125 64H290" stroke="#8a7d5c" strokeWidth="2" />
          <circle cx="158" cy="88" r="15" fill="#8e2a2a" stroke="#4a1010" strokeWidth="2" />
          <text x="158" y="92" textAnchor="middle" fontSize="9" fontWeight="700" fill="#f0d6d6">Совет</text>
          <circle cx="292" cy="88" r="15" fill={copy ? 'none' : '#2a4a8e'} stroke={copy ? '#2a4a8e' : '#10204a'} strokeWidth="2" strokeDasharray={copy ? '3 3' : undefined} />
          <text x="292" y="92" textAnchor="middle" fontSize="9" fontWeight="700" fill={copy ? '#2a4a8e' : '#d6def0'}>{copy ? 'копия' : 'Малая'}</text>
          <text x="225" y="128" textAnchor="middle" fontSize="10.5" fill="#d8cfb0">{outcome === 'valid' ? `оттиск признан: ${yes} из ${data.keepers.length}` : `оттиск не признан: ${data.keepers.length - yes} из ${data.keepers.length}`}</text>
          {data.keepers.map((k, i) => {
            const x = 12 + step * i + step / 2
            const ok = trust[k.id]
            return (
              <Hot key={k.id} expanded={selected === k.id} tip={`${k.name}: ${ok ? 'признаёт оттиск' : 'сомневается'}`} onClick={() => select(selected === k.id ? null : k.id)}>
                <path d={`M${x} 136V170`} stroke={ok ? '#8fc28f' : '#c97a6a'} strokeWidth="2" strokeDasharray={ok ? undefined : '4 3'} />
                <rect x={x - step / 2 + 5} y="170" width={step - 10} height="78" rx="6" fill="#26232a" stroke={selected === k.id ? '#fff' : ok ? '#6f9f6f' : '#9a5a4a'} strokeWidth={selected === k.id ? 2.5 : 1.5} />
                <circle cx={x} cy="194" r="12" fill={k.color} stroke="#0d0b10" />
                <text x={x} y="198" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{ok ? '✓' : '?'}</text>
                <text x={x} y="226" textAnchor="middle" fontSize="10" fill="#e8dfd0">{k.short}</text>
                <text x={x} y="240" textAnchor="middle" fontSize="8.5" fill={ok ? '#9cc89c' : '#d09a8a'}>{ok ? 'признаёт' : 'сомневается'}</text>
              </Hot>
            )
          })}
          <rect x="12" y="266" width="426" height="10" rx="5" fill="#2a262c" />
          <rect x="12" y="266" width={(yes / data.keepers.length) * 426} height="10" rx="5" fill={outcome === 'valid' ? '#6f9f6f' : '#9a5a4a'} />
          <path d={`M${12 + (data.quorum / data.keepers.length) * 426} 260V282`} stroke="#fff" strokeDasharray="3 3" />
          <text x="225" y="300" textAnchor="middle" fontSize="9.5" fill="#b0a898">порог: {data.quorum} из {data.keepers.length}</text>
        </svg>
      }
      tap="Нажмите на исполнителя: почему он верит или не верит оттиску"
      picked={picked && (
        <>
          <h4>{picked.name}</h4>
          <p>{trust[picked.id] ? 'Признаёт оттиск.' : 'Сомневается в оттиске.'} {picked.text}</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.entryId)}>Карточка →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change,
        from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Малая печать' }}
      trouble={{
        text: `Если оттиск признают меньше ${data.quorum} исполнителей, указ Совета остаётся бумагой: Ставка не двигает полки, Церковь не венчает, города не платят. Это «Пустой оттиск». Совет в таком случае обычно требует новых сверок и ссорится с Мангениумом.`,
        tone: outcome === 'valid' ? 'mute' : 'warn',
        children: (record.trials ?? []).map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Верховный совет и Ставка принимают указ по своим правилам: места, голоса, акты. Это знает зал Совета.</li>
            <li>Чтобы указ дошёл до людей, на него кладут две печати: Большую (Совета) и Малую (императорскую).</li>
            <li>Малая печать после 978 года у Хауссера — только копия. Подлинную увезли в Манген.</li>
            <li>Пять исполнителей (Ставка, Церковь, города, вассалы, наместники) сами решают, признать ли оттиск.</li>
            <li>Признали не меньше {data.quorum} — указ в силе. Меньше — «Пустой оттиск», и Совету нужен новый ход.</li>
          </ol>
          <h4>Что может игрок</h4>
          <p>Передать исполнителю письмо Тейбера II, показать подлинную печать, потребовать сверки или оспорить оттиск у вассала.</p>
        </>
      }
    />
  )
}

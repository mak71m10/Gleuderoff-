import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { Pic, TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'
import { FaceCard, MaskSwitch, type FaceData, type Mask } from './SecretFace'

/** Голова Гидры: чьи цены она знает. Шея — один человек */
interface HeadBase { id: string; name: string; seat: string; color: string; knows: string; holder: string; holderId: string }
interface HeadRow {
  /** id строки; у отросших голов — id срубленной + «+a» / «+b» */
  id: string
  base: string
  necks: number
  /** если голову в этом году держит другой человек */
  holder?: string
  holderId?: string
}
interface HeadTrial {
  id: string
  label: string
  why: string
  /** рубка: голова и сила удара — сколько шей схвачено */
  cuts?: { head: string; force: number }[]
  feed?: { head: string; necks: number }[]
}
interface HeadRecord {
  year: number
  date: number
  heads: HeadRow[]
  /** староста весов на виду */
  face: string
  faceId: string
  note: string
  trials?: HeadTrial[]
}

export interface HeadsData {
  bases: HeadBase[]
  /** шей у полной головы и сколько полных голов нужно Телу */
  fullNecks: number
  needFull: number
  /** больше стольких голов — Перерост */
  maxHeads: number
  face: FaceData
  records: HeadRecord[]
  rules: string[]
}

/**
 * Рубка: остаток r = шей − сила. r < 2 — голова прижжена. Иначе отрастают две, остаток делится пополам (с округлением вверх у первой),
 * а голова из одной шеи гибнет. Тело живо, пока полных голов не меньше needFull.
 */
export function evaluateHeads(data: HeadsData, record: HeadRecord, trials: HeadTrial[] = []) {
  let heads = record.heads.map((h) => ({ ...h }))
  const stumps: { id: string; base: string; force: number; regrown: number }[] = []
  for (const t of trials) {
    for (const f of t.feed ?? []) heads = heads.map((h) => (h.id === f.head ? { ...h, necks: h.necks + f.necks } : h))
    for (const c of t.cuts ?? []) {
      const target = heads.find((h) => h.id === c.head)
      if (!target) continue
      const rest = target.necks - c.force
      const born = rest >= 2 ? [Math.ceil(rest / 2), Math.floor(rest / 2)].filter((n) => n >= 2) : []
      heads = heads.filter((h) => h.id !== c.head)
      born.forEach((necks, i) => heads.push({ id: `${c.head}+${i ? 'b' : 'a'}`, base: target.base, necks, holder: target.holder, holderId: target.holderId }))
      stumps.push({ id: c.head, base: target.base, force: c.force, regrown: born.length })
    }
  }
  const total = heads.reduce((sum, h) => sum + h.necks, 0)
  const fullCount = heads.filter((h) => h.necks >= data.fullNecks).length
  const leader = heads.reduce((best, h) => (h.necks > best.necks ? h : best), heads[0])
  return {
    heads, stumps, total, fullCount, count: heads.length, leader,
    mute: fullCount < data.needFull,
    overgrown: heads.length > data.maxHeads,
    edge: fullCount === data.needFull,
  }
}

export function HeadsView({ data, onOpen }: { data: HeadsData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <HeadsSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function HeadsSheet({ data, date, onOpen }: { data: HeadsData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const [mask, setMask] = useState<Mask>('secret')
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluateHeads(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const base = (id: string) => data.bases.find((b) => b.id === id)!
  const picked = selected ? r.heads.find((h) => h.id === selected) : undefined
  const pickedBase = picked && base(picked.base)
  const status = r.mute ? 'Немое тело' : r.overgrown ? 'Перерост' : r.edge ? 'Тело на краю' : 'Тело живо'
  const tone = r.mute ? 'bad' : r.overgrown ? 'warn' : r.edge ? 'warn' : 'ok'
  const leaderBase = base(r.leader.base)
  const keeper = {
    id: r.leader.holderId ?? leaderBase.holderId,
    name: r.leader.holder ?? leaderBase.holder,
    role: r.mute ? 'Голов не хватает: говорить некому' : `Старшая Голова — ${leaderBase.name}`,
  }
  const n = r.heads.length
  const xs = (i: number) => (n === 1 ? 225 : 50 + (i * 350) / (n - 1))
  const ys = (i: number) => 70 + Math.abs(i - (n - 1) / 2) * 12

  const secret = (
    <Pic min={430}>
      <svg viewBox="0 0 450 330" role="group" aria-label="Гидра: Головы на общем Теле" style={{ display: 'block', width: '100%', maxHeight: 'min(430px, 85vh)' }}>
        <rect width="450" height="330" rx="12" fill="#101a1a" />
        <path d="M120 330C130 270 180 250 225 250S320 270 330 330z" fill="#d8e4e0" opacity=".9" />
        <path d="M150 330C158 292 190 270 225 270S292 292 300 330z" fill="#b6c8c4" opacity=".9" />
        <text x="225" y="312" textAnchor="middle" fontSize="12" fontWeight="700" fill="#24403c">Тело: соль Солерате</text>
        {r.heads.map((h, i) => {
          const b = base(h.base)
          const x = xs(i)
          const y = ys(i)
          const thin = h.necks < data.fullNecks
          const sel = selected === h.id
          const lead = r.leader.id === h.id && !r.mute
          return (
            <g key={h.id}>
              <path d={`M225 255C${225 + (x - 225) * 0.1} ${190},${x} ${y + 100},${x} ${y + 18}`} fill="none" stroke={b.color} strokeWidth={Math.min(16, 3 + h.necks * 1.4)} strokeLinecap="round" opacity={thin ? 0.5 : 0.9} strokeDasharray={thin ? '4 5' : undefined} />
              <Hot expanded={sel} tip={`${b.name}: ${h.necks} шей`} onClick={() => select(sel ? null : h.id)}>
                <circle cx={x} cy={y} r={sel ? 22 : 19} fill={thin ? '#1c2c2a' : b.color} stroke={sel ? '#fff' : b.color} strokeWidth={sel ? 3 : 2} strokeDasharray={thin ? '4 3' : undefined} />
                <circle cx={x - 6} cy={y - 3} r="2.4" fill="#0c1414" /><circle cx={x + 6} cy={y - 3} r="2.4" fill="#0c1414" />
                <text x={x} y={y + 9} textAnchor="middle" fontSize="12" fontWeight="800" fill={thin ? b.color : '#0c1414'}>{h.necks}</text>
                {lead && <Seal name="crown" x={x} y={y - 31} size={15} />}
                <text x={x} y={y + 36} textAnchor="middle" fontSize="9.5" fill="#d8e4e0">{b.seat}</text>
              </Hot>
            </g>
          )
        })}
        {r.stumps.map((s, i) => (
          <g key={s.id + i} transform={`translate(${18 + i * 56} 300)`}>
            <path d="M0 0h34v-14H0z" fill="#403030" /><path d="M-3 -14l14 -9 8 6 10 -6 8 9z" fill="#6a3a3a" />
            <Seal name="staffcut" x={6} y={-34} size={12} /><text x="22" y="-30" textAnchor="middle" fontSize="12" fill="#e07a6a">{s.force}</text>
          </g>
        ))}
        <text x="436" y="20" textAnchor="end" fontSize="10.5" fill="#d8e4e0">полных голов (≥{data.fullNecks} шей): {r.fullCount} · нужно {data.needFull}</text>
      </svg>
    </Pic>
  )

  return (
    <PowerScreen
      kind="heads"
      cls="gi"
      title="Тело и Головы Гидры"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}</> : record.note}
      status={status}
      tone={tone}
      stats={[
        { v: r.fullCount, l: `полных голов из ${r.count} (нужно ${data.needFull})`, tone: r.mute ? 'bad' : r.edge ? 'warn' : 'ok' },
        { v: r.total, l: 'шей всего: людей в обществе' },
        { v: r.count, l: `голов из ${data.maxHeads} допустимых`, tone: r.overgrown ? 'warn' : undefined },
      ]}
      wide
      min={0}
      picture={
        <>
          <MaskSwitch mask={mask} onChange={(m) => { setMask(m); select(null) }} secretLabel="Тело: Головы Гидры" />
          {mask === 'face' ? <FaceCard face={data.face} onOpen={onOpen} /> : secret}
        </>
      }
      tap={mask === 'secret' ? 'Нажмите на голову: чьи цены она знает и кто это' : undefined}
      picked={mask === 'secret' && picked && pickedBase && (
        <>
          <h4>{pickedBase.name}</h4>
          <p>Знает: <b>{pickedBase.knows}</b>. Шей — <b>{picked.necks}</b>{picked.necks < data.fullNecks ? ' — тощая голова, не держит тайну' : ''}. Срубят и схватят одну шею — останется {picked.necks - 1}: {picked.necks - 1 >= 2 ? `отрастут две головы по ${Math.ceil((picked.necks - 1) / 2)} и ${Math.floor((picked.necks - 1) / 2)}` : 'голова прижжена'}.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(picked.holderId ?? pickedBase.holderId)}>{picked.holder ?? pickedBase.holder} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Весенние цены' }}
      trouble={{
        text: `Полных голов меньше ${data.needFull} — Немое тело: никто не решается говорить за Гидру, шеи расходятся по домам. Голов больше ${data.maxHeads} — Перерост: головы жрут друг друга и продают чужие цены.`,
        tone: r.mute ? 'bad' : r.overgrown ? 'warn' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>На виду Солерате ведёт староста весов, которого каждую весну переизбирают двенадцать весовщиков. Тайно говорит за Гидру её Старшая Голова — голова с наибольшим числом шей.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>У каждой головы свои шеи: люди, знающие цены одного дома или службы до их объявления.</li>
            <li>Рубка схватывает силу шей. Остаток меньше двух — голова прижжена. Больше — отрастает две.</li>
            <li>Голова из двух-трёх шей тощая: тайну она не держит. Полных голов должно быть не меньше {data.needFull}.</li>
            <li>Голов больше {data.maxHeads} — Перерост.</li>
          </ol>
        </>
      }
    />
  )
}

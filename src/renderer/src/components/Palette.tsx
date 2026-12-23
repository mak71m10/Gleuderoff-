import { Seal } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import { Pic, TrialToggle } from './PowerFrame'
import { Hot, PowerScreen } from './PowerScreen'
import { FaceCard, MaskSwitch, type FaceData, type Mask } from './SecretFace'

/** Краска — подложное свидетельство о происхождении груза */
interface Paint { id: string; name: string; origin: string; color: string; dyer: string }
interface Dyer { id: string; name: string; entryId: string }
interface PaintTrial {
  id: string
  label: string
  why: string
  /** перегоны под краской: яркость падает на столько, сколько обозов прошло */
  runs?: Record<string, number>
  /** таможня узнала краски: все теряют */
  all?: number
  /** перекраска: [краска, прибавка]; стоит dyeCost старой монеты, а без монеты не удаётся */
  dye?: [string, number][]
  /** изменение кошеля старой монеты */
  coin?: number
}
interface PaintRecord {
  year: number
  date: number
  bright: Record<string, number>
  /** кошель старой монеты */
  coin: number
  face: string
  faceId: string
  note: string
  trials?: PaintTrial[]
}

export interface PaletteData {
  paints: Paint[]
  dyers: Dyer[]
  /** краска жива с этой яркости; Тракт держится при stayLive живых красках */
  alive: number
  stayLive: number
  max: number
  dyeCost: number
  face: FaceData
  records: PaintRecord[]
  rules: string[]
}

/** Яркость 0–max. Перекраска оплачивается старой монетой по порядку; не хватило монеты — краска не обновилась. */
export function evaluatePalette(data: PaletteData, record: PaintRecord, trials: PaintTrial[] = []) {
  const bright: Record<string, number> = { ...record.bright }
  let coin = record.coin
  const failed: string[] = []
  const clamp = (v: number) => Math.min(data.max, Math.max(0, v))
  for (const t of trials) {
    coin += t.coin ?? 0
    for (const [id, n] of Object.entries(t.runs ?? {})) bright[id] = clamp((bright[id] ?? 0) - n)
    if (t.all) for (const p of data.paints) bright[p.id] = clamp((bright[p.id] ?? 0) - t.all)
    for (const [id, plus] of t.dye ?? []) {
      if (coin < data.dyeCost) { failed.push(id); continue }
      coin -= data.dyeCost
      bright[id] = clamp((bright[id] ?? 0) + plus)
    }
  }
  const rows = data.paints.map((p) => ({ ...p, bright: bright[p.id] ?? 0, live: (bright[p.id] ?? 0) >= data.alive }))
  const live = rows.filter((r) => r.live).length
  const sums = data.dyers.map((d) => ({ ...d, sum: rows.filter((r) => r.dyer === d.id && r.live).reduce((s, r) => s + r.bright, 0) }))
  const leader = sums.reduce((best, d) => (d.sum > best.sum ? d : best), sums[0])
  return { rows, live, coin, failed, sums, leader, grey: live < data.stayLive, burnt: live === 0, edge: live === data.stayLive }
}

export function PaletteView({ data, onOpen }: { data: PaletteData; onOpen: (id: string) => void }) {
  const date = useStore((state) => state.date)
  if (!data.records.length) return null
  return <PaletteSheet key={date} data={data} date={date} onOpen={onOpen} />
}

function PaletteSheet({ data, date, onOpen }: { data: PaletteData; date: number; onOpen: (id: string) => void }) {
  const [index, setIndex] = useState(() => data.records.reduce((latest, record, i) => (record.date <= date ? i : latest), 0))
  const [selected, select] = useState<string | null>(null)
  const [on, setOn] = useState<string[]>([])
  const [mask, setMask] = useState<Mask>('secret')
  const record = data.records[index]
  const active = (record.trials ?? []).filter((t) => on.includes(t.id))
  const r = evaluatePalette(data, record, active)
  const change = (next: number) => { setIndex(next); select(null); setOn([]) }
  const picked = selected ? r.rows.find((row) => row.id === selected) : undefined
  const status = r.burnt ? 'Выгоревшая палитра' : r.grey ? 'Серый перегон' : r.edge ? 'Тракт на краю' : 'Тракт открыт'
  const tone = r.grey ? 'bad' : r.edge ? 'warn' : 'ok'
  const keeper = r.grey
    ? { id: null, name: 'Красильщики расходятся', role: status }
    : { id: r.leader.entryId, name: r.leader.name, role: 'Старшая Окраска' }

  const secret = (
    <Pic min={430}>
      <svg viewBox="0 0 450 320" role="group" aria-label="Хамелига: восемь красок и яркость каждой" style={{ display: 'block', width: '100%', maxHeight: 'min(430px, 85vh)' }}>
        <rect width="450" height="320" rx="12" fill="#171320" />
        <path d="M30 80C60 40 140 34 220 46 300 58 360 40 410 70 430 84 424 108 404 112 352 122 330 98 292 112 240 130 210 120 160 126 110 134 70 126 40 116 22 108 20 92 30 80z" fill="#2a2238" stroke="#50446a" strokeWidth="1.5" />
        <circle cx="398" cy="78" r="6" fill="#e8dcc0" /><circle cx="399" cy="78" r="2.5" fill="#171320" />
        <text x="225" y="92" textAnchor="middle" fontSize="11" fill="#cbbfe0">Хамелига меняет цвет под любой тракт</text>
        {r.rows.map((p, i) => {
          const x = 18 + (i % 4) * 107
          const y = 140 + Math.floor(i / 4) * 86
          const sel = selected === p.id
          const h = 8 * p.bright + 2
          return (
            <Hot key={p.id} expanded={sel} tip={`${p.name}: яркость ${p.bright} из ${data.max}`} onClick={() => select(sel ? null : p.id)}>
              <rect x={x} y={y} width="99" height="78" rx="8" fill="#201a2c" stroke={sel ? '#fff' : p.live ? p.color : '#5a5266'} strokeWidth={sel ? 3 : 1.4} strokeDasharray={p.live ? undefined : '4 3'} />
              <rect x={x + 8} y={y + 70 - h / 1.4} width="20" height={h / 1.4} rx="3" fill={p.color} opacity={p.live ? 1 : 0.35} />
              <text x={x + 36} y={y + 24} fontSize="11" fontWeight="700" fill={p.live ? p.color : '#8a8296'}>{p.name}</text>
              <text x={x + 36} y={y + 41} fontSize="9.5" fill="#cbbfe0">{(p.origin.split(', ')[1] ?? '').slice(0, 15)}</text>
              <text x={x + 36} y={y + 62} fontSize="15" fontWeight="800" fill={p.live ? '#fff' : '#a05a52'}>{p.bright}</text>
              {!p.live && <text x={x + 62} y={y + 62} fontSize="10" fill="#e07a6a">выцвела</text>}
              {r.leader.id === p.dyer && p.live && !r.grey && <Seal name="crown" x={x + 81.5} y={y + 9} size={13} />}
            </Hot>
          )
        })}
        <text x="20" y="312" fontSize="11" fill="#e8dcc0">старая монета в кошеле: {r.coin}</text>
        <text x="430" y="312" textAnchor="end" fontSize="11" fill="#e8dcc0">живых красок {r.live} из {data.paints.length}; нужно {data.stayLive}</text>
      </svg>
    </Pic>
  )

  return (
    <PowerScreen
      kind="palette"
      cls="ml"
      title="Палитра Хамелиги"
      ruler={keeper}
      onOpen={onOpen}
      why={active.length ? <>{active.map((t) => t.why).join(' ')}{r.failed.length ? ' Старой монеты на перекраску не хватило.' : ''}</> : record.note}
      status={status}
      tone={tone}
      stats={[
        { v: r.live, l: `живых красок из ${data.paints.length} (нужно ${data.stayLive})`, tone: r.grey ? 'bad' : r.edge ? 'warn' : 'ok' },
        { v: r.coin, l: `старой монеты в кошеле (перекраска — ${data.dyeCost})` },
        { v: r.rows.reduce((s, p) => s + p.bright, 0), l: 'яркости всех красок' },
      ]}
      wide
      min={0}
      picture={
        <>
          <MaskSwitch mask={mask} onChange={(m) => { setMask(m); select(null) }} secretLabel="Палитра: восемь красок" />
          {mask === 'face' ? <FaceCard face={data.face} onOpen={onOpen} /> : secret}
        </>
      }
      tap={mask === 'secret' ? 'Нажмите на краску: чьё это свидетельство и кто её красит' : undefined}
      picked={mask === 'secret' && picked && (
        <>
          <h4>{picked.name}</h4>
          <p>Груз идёт как «{picked.origin}». Яркость <b>{picked.bright}</b> из {data.max}: {picked.live ? 'таможни ещё верят' : 'краска выцвела, по ней пускать нельзя'}.</p>
          <p>Красит <b>{data.dyers.find((d) => d.id === picked.dyer)?.name}</b>.</p>
          <button type="button" className="vl2-btn" onClick={() => onOpen(data.dyers.find((d) => d.id === picked.dyer)!.entryId)}>{data.dyers.find((d) => d.id === picked.dyer)?.name} →</button>
        </>
      )}
      onUnpick={() => select(null)}
      year={{ min: 0, max: data.records.length - 1, value: index, onChange: change, from: data.records[0].year, to: data.records.at(-1)?.year, now: `${record.year} г.`, label: 'Смоляной обоз' }}
      trouble={{
        text: `Живых красок меньше ${data.stayLive} — Серый перегон: каждый груз Хамелиги идёт под своим именем и платит пошлину дважды. Выцвели все — Выгоревшая палитра, и общество остаётся с одной смолой.`,
        tone: r.grey ? 'bad' : 'mute',
        children: record.trials?.map((t) => (
          <TrialToggle key={t.id} label={t.label} pressed={on.includes(t.id)} onClick={() => setOn(on.includes(t.id) ? on.filter((x) => x !== t.id) : [...on, t.id])} />
        )),
      }}
      rules={data.rules}
      about={
        <>
          <h4>Кто решает</h4>
          <p>На виду в Сиенано правит староста смолокуров. Тайно тракт ведёт Старшая Окраска — красильщик, у которого сумма живых красок самая большая.</p>
          <h4>Как считается, по шагам</h4>
          <ol>
            <li>Восемь красок — восемь подложных происхождений груза: каждая со своей яркостью от 0 до {data.max}.</li>
            <li>Каждый обоз под краской тратит яркость: таможни запоминают лицо и печать.</li>
            <li>Краска жива с яркости {data.alive}. Живых не меньше {data.stayLive} — тракт открыт.</li>
            <li>Перекраска возвращает яркость, но стоит {data.dyeCost} старой монеты.</li>
          </ol>
        </>
      }
    />
  )
}

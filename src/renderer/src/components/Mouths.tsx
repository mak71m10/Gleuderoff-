import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'
import { PLAYER } from '../player/full'

type Data = NonNullable<Entry['base']['mouths']>

/**
 * «Семь пастей» Бувезеоны: львиная морда на каждого инквизитора, под ней растёт стопка доносов. Тиара — у кого меньше всех;
 * черта — тринадцать. Ползунок «подбросить доносов» показывает, когда наступает Пепельная неделя.
 */
export function MouthsView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [i, setI] = useState(data.years.length - 1)
  const [add, setAdd] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  const y = data.years[i]
  const j = y.judges.map((x) => ({ ...x, n: x.count + add }))
  const ash = j.every((x) => x.n >= data.need)
  const great = [...j].sort((a, b) => a.n - b.n)[0]
  const max = Math.max(data.out + 4, ...j.map((x) => x.n))
  const H = 175
  const Y = (v: number): number => 290 - (v / max) * H
  const s = j.find((x) => x.id === sel)
  const muted = j.filter((x) => x.n >= data.need).length
  return (
    <PowerScreen kind="mouths" cls="mth" onOpen={onOpen} rules={data.rules}
      ruler={ash ? { id: 'lore-ch-bouvezeon', name: 'Октавий Альбаций', role: 'Один правит сорок дней' } : { id: great.id, name: great.name, role: 'Великий инквизитор' }}
      why={ash ? `Чистых нет: капитул распущен, и архиепископ ${data.ash} дней правит один.` : 'Великим инквизитором год служит тот, на кого меньше всего подписанных доносов.'}
      status={ash ? 'Капитул распущен' : `Тиара Пламени: ${great.name.split(' ')[0]}`} tone={ash ? 'bad' : muted ? 'warn' : 'ok'}
      stats={[
        { v: great.n, l: `листов у самого чистого, ${y.year} г.${y.expected ? ' (ожидается)' : ''}` },
        { v: `${muted} из ${j.length}`, l: 'без голоса', tone: muted ? 'warn' : 'ok' },
        { v: data.need, l: 'листов — и голоса нет' }
      ]}
      min={520}
      tap="Нажмите на пасть — инквизитор и его доносы"
      picture={
        <svg viewBox="0 0 560 330" className={`mth-svg ${ash ? 'ash' : ''}`}>
          <rect x="0" y="0" width="560" height="330" rx="10" className="mth-wall" />
          {j.map((x, k) => {
            const cx = 40 + k * 80
            const out = x.n >= data.out, hot = x.n >= data.need
            const top = x.id === great.id && !ash
            return (
              <Hot key={x.id} className={`mth-m ${hot ? 'hot' : ''} ${out ? 'out' : ''} ${sel === x.id ? 'sel' : ''}`} tip={`${x.name}: листов ${x.n}`} onClick={() => setSel(sel === x.id ? null : x.id)}>
                <rect x={cx - 38} y="4" width="76" height="322" className="mth-hit" />
                {top && <path d={`M${cx - 18} 28 l6 -18 l6 12 l6 -18 l6 18 l6 -12 l6 18 Z`} className="mth-tiara" />}
                <circle cx={cx} cy="62" r="32" className="mth-mane" />
                <circle cx={cx} cy="64" r="23" className="mth-face" />
                <circle cx={cx - 9} cy="56" r="3" className="mth-eye" /><circle cx={cx + 9} cy="56" r="3" className="mth-eye" />
                <path d={`M${cx - 17} 46 L${cx - 3} 53 M${cx + 17} 46 L${cx + 3} 53 M${cx} 58 L${cx - 4} 66 H${cx + 4} Z`} className="mth-brow" />
                <rect x={cx - 14} y="71" width="28" height="9" rx="2" className="mth-slot" />
                <path d={`M${cx - 12} 71 l3 6 l3 -6 M${cx + 6} 71 l3 6 l3 -6`} className="mth-fang" />
                {Array.from({ length: x.n }, (_, p) => (
                  <rect key={p} x={cx - 22 + ((p * 7) % 5) - 2} y={Y(p + 1)} width="44" height={Math.max(1.6, H / max - 1)} className="mth-paper" />
                ))}
                <text x={cx} y={Math.min(Y(x.n) - 5, 284)} textAnchor="middle" className="mth-n">{x.n}</text>
                <text x={cx} y="307" textAnchor="middle" className="mth-name">{x.name.split(' ')[0]}</text>
                {hot && <text x={cx} y="321" textAnchor="middle" className="mth-st">{out ? 'расстрижен' : 'испытан'}</text>}
              </Hot>
            )
          })}
          <line x1="6" x2="554" y1={Y(data.need)} y2={Y(data.need)} className="mth-line" /><text x="552" y={Y(data.need) - 4} textAnchor="end" className="mth-linel">{data.need}</text>
          <line x1="6" x2="554" y1={Y(data.out)} y2={Y(data.out)} className="mth-line out" /><text x="552" y={Y(data.out) - 4} textAnchor="end" className="mth-linel">{data.out}</text>
        </svg>
      }
      onUnpick={() => setSel(null)}
      picked={s && (
        <div className="mth-card">
          {img.get(s.id) && <img src={assetUrl(img.get(s.id)!)} alt="" />}
          <div><b>{s.name}</b><p>{s.n} листов: {s.n >= data.out ? 'лишён сана' : s.n >= data.need ? 'год без голоса, испытание огнём' : 'голосует'}.</p><p><button type="button" className="vl2-btn" onClick={() => onOpen(s.id)}>Открыть карточку</button></p></div>
        </div>
      )}
      year={{ label: 'Вскрытие', min: 0, max: data.years.length - 1, value: i, onChange: (v) => { setI(v); setAdd(0); setSel(null) }, now: y.year, from: data.years[0].year, to: data.years[data.years.length - 1].year }}
      trouble={{
        tone: ash ? 'bad' : muted ? 'warn' : undefined,
        text: `${data.need} листов — год без голоса и испытание огнём, ${data.out} — лишение сана. Набрали все семеро — капитул распускается.`,
        children: (
          <>
            {!PLAYER && <div className="mth-add">
              <span>Подбросить доносов каждому</span>
              <input type="range" min={0} max={12} value={add} onChange={(e) => setAdd(Number(e.target.value))} aria-label="Подброшенные доносы" />
              <b>+{add}</b>
            </div>}
            <p className="mth-note">{add && ash ? `Пасти переполнены все: по уставу капитул распускается, и архиепископ ${data.ash} дней правит один.` : y.note}</p>
          </>
        )
      }}
    />
  )
}

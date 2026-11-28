import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerHead, YearSlider, PowerRules, Pic } from './PowerFrame'

type Data = NonNullable<Entry['base']['road']>
const AT: [number, number][] = [[56, 238], [158, 196], [250, 244], [346, 190], [440, 232], [528, 150]]

/**
 * «Дорога шести чаш» Луправены: шесть домов на паломничьей дороге, чаша каждого наполняется по счёту выживших.
 * Заставу любого дома можно опустить — дальше по дороге паломников не будет, и первенство перейдёт другому.
 */
export function RoadView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [i, setI] = useState(data.years.length - 1)
  const [gate, setGate] = useState<number | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const y = data.years[i]
  // застава этого года или поставленная пробно: дома дальше по дороге пусты
  const own = y.houses.findIndex((h) => h.closed)
  const cut = gate ?? (own >= 0 ? own : null)
  const houses = y.houses.map((h, k) => {
    const empty = cut != null && k > cut
    const dead = empty ? 0 : h.dead
    const alive = empty ? 0 : h.came - h.dead
    return { ...h, empty, dead, alive, score: alive - data.death * dead }
  })
  const dead = houses.reduce((s, h) => s + h.dead, 0)
  const plague = dead > data.plague
  const best = houses.reduce((b, h, k) => (h.score > houses[b].score ? k : b), 0)
  const top = Math.max(...houses.map((h) => h.score), 1)
  const lead = houses[best]
  const s = sel != null ? houses[sel] : null
  return (
    <div className="pil vl">
      <PowerHead kind="road" onOpen={onOpen}
        ruler={plague ? { id: 'lore-ch-lupraven-nestor', name: 'Нестор Мирандол', role: 'Лекарь-казначей' } : { id: lead.prior, name: lead.name, role: 'Старший Чашник' }}
        kicker={`Счёт дороги ${y.year} г.${gate != null ? ' — если опустить заставу' : ''}`}
        headline={plague ? `Мор на пути: ${dead} умерших — счёт отменён` : `${lead.land}: счёт ${lead.score}`}
        tone={plague ? 'bad' : cut != null ? 'warn' : 'ok'}
        status={plague ? <>☠ мор на пути</> : cut != null ? <>⛔ застава: {houses[cut].land}</> : <>🕊 дорога открыта</>} />
      <Pic min={520}>
        <svg viewBox="0 0 590 330" className="pil-svg">
          <rect x="0" y="0" width="590" height="330" rx="10" className="pil-land" />
          <path d={`M6 252 L${AT.map(([x, yy]) => `${x} ${yy}`).join(' L')} L584 128`} className="pil-road" />
          {cut != null && <path d={`M${AT.slice(cut).map(([x, yy]) => `${x} ${yy}`).join(' L')} L584 128`} className="pil-dry" />}
          <text x="12" y="276" className="pil-end">юг</text><text x="582" y="166" textAnchor="end" className="pil-end">к Обливиуму</text>
          {houses.map((h, k) => {
            const [x, yy] = AT[k]
            const fill = Math.max(0, h.score) / top
            const cy = yy - 78
            return (
              <g key={h.land} className={`pil-h ${h.empty ? 'empty' : ''} ${k === best && !plague ? 'best' : ''} ${sel === k ? 'sel' : ''}`} onClick={() => setSel(sel === k ? null : k)}>
                <rect x={x - 44} y="20" width="88" height="290" className="pil-hit" />
                <clipPath id={`pil-c${k}`}><path d={`M${x - 26} ${cy - 30} H${x + 26} C${x + 26} ${cy + 8} ${x + 8} ${cy + 18} ${x} ${cy + 18} C${x - 8} ${cy + 18} ${x - 26} ${cy + 8} ${x - 26} ${cy - 30}Z`} /></clipPath>
                <rect x={x - 28} y={cy + 18 - 48 * fill} width="56" height={48 * fill} clipPath={`url(#pil-c${k})`} className="pil-wine" />
                <path d={`M${x - 26} ${cy - 30} H${x + 26} C${x + 26} ${cy + 8} ${x + 8} ${cy + 18} ${x} ${cy + 18} C${x - 8} ${cy + 18} ${x - 26} ${cy + 8} ${x - 26} ${cy - 30}Z M${x} ${cy + 18} V${cy + 34} M${x - 15} ${cy + 36} H${x + 15}`} className="pil-cup" />
                {k === best && !plague && <path d={`M${x - 14} ${cy - 40} l5 -14 l5 9 l4 -14 l4 14 l5 -9 l5 14 Z`} className="pil-crown" />}
                <path d={`M${x - 18} ${yy + 12} V${yy - 12} L${x} ${yy - 28} L${x + 18} ${yy - 12} V${yy + 12} Z`} className="pil-house" />
                <text x={x} y={yy + 6} textAnchor="middle" className="pil-score">{h.empty ? '—' : h.score}</text>
                <text x={x} y={yy + 30} textAnchor="middle" className="pil-name">{h.land}</text>
                <text x={x} y={yy + 45} textAnchor="middle" className="pil-dead">{h.empty ? 'никого' : `✝ ${h.dead}`}</text>
                {cut === k && <g className="pil-gate"><rect x={x + 26} y={yy - 10} width="6" height="34" /><path d={`M${x + 29} ${yy - 8} L${x + 62} ${yy - 22}`} /></g>}
              </g>
            )
          })}
        </svg>
      </Pic>
      <YearSlider min={0} max={data.years.length - 1} value={i} onChange={(v) => { setI(v); setGate(null); setSel(null) }} now={y.year} from={data.years[0].year} to={data.years[data.years.length - 1].year} />
      <p className="pil-note">{y.note} <b>Умерших по дороге: {dead}.</b></p>
      {s ? (
        <div className="vl-card pil-card">
          {img.get(s.prior) && <img src={assetUrl(img.get(s.prior)!)} alt="" />}
          <div>
            <b>{s.land}</b> <small>{s.name}</small>
            <p>{s.empty ? 'Паломников нет: застава выше по дороге.' : `Выпущено живыми ${s.alive}, умерло ${s.dead}; счёт ${s.alive} − ${data.death}×${s.dead} = ${s.score}.`}</p>
            <div className="vl-btns">
              <button type="button" onClick={() => setGate(gate === sel ? null : sel)}>{gate === sel ? 'поднять заставу' : 'опустить заставу здесь'}</button>
              <button type="button" onClick={() => onOpen(s.prior)}>открыть приора</button>
            </div>
          </div>
        </div>
      ) : <p className="pil-hint">Нажмите на дом: счёт, приор и «опустить заставу».</p>}
      <PowerRules rules={data.rules} />
    </div>
  )
}

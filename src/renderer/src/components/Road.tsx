import { Seal } from './Herald'
import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'
import { PLAYER } from '../player/full'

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
    <PowerScreen kind="road" cls="pil" onOpen={onOpen} rules={data.rules}
      ruler={plague ? { id: 'lore-ch-lupraven-nestor', name: 'Нестор Мирандол', role: 'Лекарь-казначей' } : { id: lead.prior, name: lead.name, role: 'Старший Чашник' }}
      why={plague ? 'Мор на пути: счёт домов отменён, и правит лекарь-казначей.' : `Старший Чашник — приор дома с лучшим счётом за год: выпущенные живыми минус ${data.death} за каждого умершего под крышей.`}
      status={plague ? 'Мор на пути' : cut != null ? `Застава: ${houses[cut].land}` : 'Дорога открыта'} tone={plague ? 'bad' : cut != null ? 'warn' : 'ok'}
      stats={[
        { v: lead.score, l: `счёт лучшего дома (${lead.land}), ${y.year} г.` },
        { v: dead, l: `умерших по дороге (мор — больше ${data.plague})`, tone: plague ? 'bad' : undefined }
      ]}
      min={520}
      tap="Нажмите на дом — счёт, приор и застава"
      picture={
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
              <Hot key={h.land} className={`pil-h ${h.empty ? 'empty' : ''} ${k === best && !plague ? 'best' : ''} ${sel === k ? 'sel' : ''}`} tip={`${h.land}: ${h.empty ? 'паломников нет' : `счёт ${h.score}`}`} onClick={() => setSel(sel === k ? null : k)}>
                <rect x={x - 44} y="20" width="88" height="290" className="pil-hit" />
                <clipPath id={`pil-c${k}`}><path d={`M${x - 26} ${cy - 30} H${x + 26} C${x + 26} ${cy + 8} ${x + 8} ${cy + 18} ${x} ${cy + 18} C${x - 8} ${cy + 18} ${x - 26} ${cy + 8} ${x - 26} ${cy - 30}Z`} /></clipPath>
                <rect x={x - 28} y={cy + 18 - 48 * fill} width="56" height={48 * fill} clipPath={`url(#pil-c${k})`} className="pil-wine" />
                <path d={`M${x - 26} ${cy - 30} H${x + 26} C${x + 26} ${cy + 8} ${x + 8} ${cy + 18} ${x} ${cy + 18} C${x - 8} ${cy + 18} ${x - 26} ${cy + 8} ${x - 26} ${cy - 30}Z M${x} ${cy + 18} V${cy + 34} M${x - 15} ${cy + 36} H${x + 15}`} className="pil-cup" />
                {k === best && !plague && <path d={`M${x - 14} ${cy - 40} l5 -14 l5 9 l4 -14 l4 14 l5 -9 l5 14 Z`} className="pil-crown" />}
                <path d={`M${x - 18} ${yy + 12} V${yy - 12} L${x} ${yy - 28} L${x + 18} ${yy - 12} V${yy + 12} Z`} className="pil-house" />
                <text x={x} y={yy + 6} textAnchor="middle" className="pil-score">{h.empty ? '—' : h.score}</text>
                <text x={x} y={yy + 30} textAnchor="middle" className="pil-name">{h.land}</text>
                {!h.empty && <Seal name="sign" x={x - 11} y={yy + 41} size={11} />}<text x={x} y={yy + 45} textAnchor="middle" className="pil-dead">{h.empty ? 'никого' : h.dead}</text>
                {cut === k && <g className="pil-gate"><rect x={x + 26} y={yy - 10} width="6" height="34" /><path d={`M${x + 29} ${yy - 8} L${x + 62} ${yy - 22}`} /></g>}
              </Hot>
            )
          })}
        </svg>
      }
      onUnpick={() => setSel(null)}
      picked={s && (
        <div className="pil-card">
          {img.get(s.prior) && <img src={assetUrl(img.get(s.prior)!)} alt="" />}
          <div>
            <b>{s.land}</b> <small>{s.name}</small>
            <p>{s.empty ? 'Паломников нет: застава выше по дороге.' : `Выпущено живыми ${s.alive}, умерло ${s.dead}; счёт ${s.alive} − ${data.death}×${s.dead} = ${s.score}.`}</p>
            <div className="vl2-try">
              {!PLAYER && <button type="button" className={`vl2-btn${gate === sel ? ' on' : ''}`} onClick={() => setGate(gate === sel ? null : sel)}>{gate === sel ? 'Поднять заставу' : 'Опустить заставу здесь'}</button>}
              <button type="button" className="vl2-btn" onClick={() => onOpen(s.prior)}>Открыть приора</button>
            </div>
          </div>
        </div>
      )}
      year={{ min: 0, max: data.years.length - 1, value: i, onChange: (v) => { setI(v); setGate(null); setSel(null) }, now: y.year, from: data.years[0].year, to: data.years[data.years.length - 1].year }}
      trouble={{
        tone: plague ? 'bad' : cut != null ? 'warn' : undefined,
        text: `Умерших больше ${data.plague} — мор, счёт отменяют. Приор вправе опустить заставу: дома дальше по дороге останутся без паломников.`,
        children: (
          <>
            <p><b>{y.year} г.</b> {y.note}</p>
            {gate != null && <button type="button" className="vl2-btn" onClick={() => setGate(null)}>Поднять пробную заставу</button>}
          </>
        )
      }}
    />
  )
}

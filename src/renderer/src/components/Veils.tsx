import { Emblem } from './Herald'
import { useState } from 'react'
import { useStore } from '../store'
import type { Entry } from '../types'
import { Faces } from './Faces'
import { PowerScreen, Hot } from './PowerScreen'
import { PLAYER } from '../player/full'

type VeilsData = NonNullable<Entry['base']['veils']>

const KIND: Record<string, string> = { seal: 'служба', kin: 'родня', guard: 'охрана', chance: 'случай', veil: 'сам Покров', light: 'свет' }

/** точка на круге: угол в долях оборота, 0 — наверху */
const at = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + r * Math.sin(a * Math.PI * 2), cy - r * Math.cos(a * Math.PI * 2)]
/** сектор кольца */
const sector = (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string => {
  const [x0, y0] = at(cx, cy, r1, a0), [x1, y1] = at(cx, cy, r1, a1), [x2, y2] = at(cx, cy, r0, a1), [x3, y3] = at(cx, cy, r0, a0)
  return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}z`
}

/**
 * «Безликий престол» Церкви Тьмы: фигура за ширмой, вокруг — семь ламп-мест для знающих лицо и семь Покровов по богам.
 * Ползунок лет 978–1010: лампы загораются по числу знающих; восьмая — Рассвет. Внизу растёт Новый храм.
 */
export function VeilsView({ data, onOpen }: { data: VeilsData; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const [year, setYear] = useState(data.yearTo)
  const [secret, setSecret] = useState(false)
  const [sel, setSel] = useState<string>('')
  const cur = data.years.find((y) => y.y === year) ?? data.years[data.years.length - 1]
  const count = secret ? cur.real : cur.official
  const dawn = data.dawns.find((d) => Math.floor(d.y) === year)
  const over = count > data.limit
  const god = data.gods.find((g) => g.key === sel)!
  const name = (id: string) => world.entries.find((e) => e.id === id)?.base.name ?? '—'
  const known = cur.who.map((i) => data.knowers[i]).filter((k) => secret || k.official)
  const night = cur.state === 'night'
  const C = 220, R = 200
  const slots = Math.max(data.limit, count)
  return (
    <PowerScreen kind="veils" cls="vls" onOpen={onOpen} rules={data.rules}
      ruler={{ id: cur.rulerId, name: cur.ruler, role: night ? 'Судит' : 'За ширмой' }}
      why={dawn ? `Рассвет: ${dawn.title}.` : over ? 'Лицо знают больше людей, чем позволяет мера: по уставу престол пуст.' : night ? 'Безночие: Покровы ещё не сошлись на новом голосе, и судит Покров Мормора.' : `Глава за ширмой законна, пока её лицо знают не больше ${data.limit} живых.`}
      status={dawn ? 'Рассвет' : over ? 'Меры больше нет' : count === data.limit ? 'Мера полна' : night ? 'Безночие' : 'Тайна держится'}
      tone={dawn || over ? 'bad' : count === data.limit ? 'warn' : night ? 'mute' : 'ok'}
      stats={[
        { v: `${count} из ${data.limit}`, l: `знающих лицо, ${year} г.${secret ? ' (настоящий счёт)' : ''}`, tone: over ? 'bad' : count === data.limit ? 'warn' : 'ok' },
        { v: `${cur.tier} из ${data.tiers}`, l: 'ярусов нового храма' }
      ]}
      min={400}
      tap="Нажмите на Покров — бог и орден"
      picture={
        <svg viewBox="0 0 440 440" className="vls-svg">
          <rect width="440" height="440" rx="10" className="vls-bg" />
          {data.gods.map((g, i) => {
            const a0 = i / data.gods.length + 0.004, a1 = (i + 1) / data.gods.length - 0.004
            const [tx, ty] = at(C, C, R - 23, (a0 + a1) / 2)
            const rot = ((a0 + a1) / 2) * 360
            const flip = rot > 90 && rot < 270
            return (
              <Hot key={g.key} className={`vls-god ${sel === g.key ? 'on' : ''}`} tip={`Покров: ${g.name}`} onClick={() => setSel(sel === g.key ? '' : g.key)}>
                <path d={sector(C, C, R - 46, R, a0, a1)} fill={g.color} />
                <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${flip ? rot + 180 : rot} ${tx} ${ty})`}>{g.name}</text>
              </Hot>
            )
          })}
          {Array.from({ length: slots }, (_, i) => {
            const extra = i >= data.limit
            const [x, y] = extra ? at(C, C, 136, [4, 3, 5, 2][(i - data.limit) % 4] / data.limit) : at(C, C, 108, (i + 0.5) / data.limit)
            const lit = i < count
            return (
              <g key={i} className={`vls-lamp ${lit ? 'lit' : ''} ${extra ? 'extra' : ''}`}>
                <circle cx={x} cy={y} r="19" />
                <path d={`M${x - 8} ${y + 2}q8 -18 16 0q-8 7 -16 0z`} />
                <circle cx={x} cy={y} r="3.2" className="vls-pupil" />
                <text x={x} y={y + 33} textAnchor="middle">{i + 1}</text>
              </g>
            )
          })}
          <g className={`vls-throne ${dawn ? 'dawn' : ''}`}>
            {dawn && Array.from({ length: 16 }, (_, i) => {
              const [x1, y1] = at(C, C - 10, 50, i / 16), [x2, y2] = at(C, C - 10, 68, i / 16)
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
            })}
            <path d="M220 160c-27 0-38 24-36 46l-22 58q58 22 116 0l-22-58c2-22-9-46-36-46z" className="vls-hood" />
            {dawn ? <circle cx="220" cy="198" r="15" className="vls-face" /> : <ellipse cx="220" cy="199" rx="16" ry="20" className="vls-void" />}
            {night && <text x="220" y="204" textAnchor="middle" className="vls-q">?</text>}
            {!dawn && [190, 205, 220, 235, 250].map((x) => <line key={x} x1={x} y1="222" x2={x} y2="274" className="vls-screen" />)}
          </g>
          <text x={C} y="299" textAnchor="middle" className="vls-count">{count} / {data.limit}</text>
        </svg>
      }
      onUnpick={() => setSel('')}
      picked={sel && (
        <div className="vls-card">
          <b>Покров: {god.name}</b> <small>· {god.domain}</small>
          <p>Ведёт: {god.order}. Покровы не знают лиц друг друга.</p>
          {secret ? (
            <>
              <p>Под кем знают: {god.cover}.</p>
              <div className="vl-btns"><button type="button" onClick={() => onOpen(god.holder)}>{name(god.holder)}</button></div>
            </>
          ) : <p><small>Кто носит этот покров, не знает никто из прихожан.</small></p>}
        </div>
      )}
      year={{ min: data.yearFrom, max: data.yearTo, value: year, onChange: setYear }}
      trouble={{
        tone: dawn || over ? 'bad' : count === data.limit ? 'warn' : undefined,
        text: 'Восьмой знающий — или хоть один верующий Дома Света — и глава в ту же ночь уходит в Чёрную воду.',
        children: (
          <>
            {!PLAYER && <label className="vls-secret"><input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} /> Тайное (мастеру): имена знающих, настоящий счёт и лица Покровов</label>}
          {dawn && <p className="vls-note"><Emblem name="holy" /> <b>{dawn.title}.</b> {dawn.note}</p>}
          </>
        )
      }}
      sections={[
        { title: 'Кто знает лицо', body: (
          <>
              {secret ? (
                known.length ? <Faces onOpen={onOpen} list={known.map((k) => ({ id: k.id, name: k.name, sub: `${KIND[k.kind] ?? k.kind}${k.n > 1 ? ` · ${k.n} чел.` : ''}${k.official ? '' : ' · Покровы не знают'}`, note: k.why, color: k.kind === 'light' || !k.official ? '#e0a040' : '#7a5aa8' }))} /> : <p className="vls-note">Лица не знает никто: престол пуст.</p>
              ) : <p className="vls-note">Печатник приносит Покровам только число: <b>{cur.official}</b>.{!PLAYER && ' Имена открываются галочкой «Тайное».'}</p>}
          </>
        ) },
        { title: 'Новый храм', body: (
          <>
          <h4>Новый храм в {year} г.: ярусов {cur.tier} из {data.tiers}</h4>
          <svg viewBox="0 0 300 150" className="vls-temple">
            {Array.from({ length: data.tiers }, (_, i) => {
              const w = 270 - i * 32, y = 128 - i * 18
              const done = i < cur.tier
              return (
                <g key={i} className={done ? 'done' : 'plan'}>
                  <rect x={150 - w / 2} y={y} width={w} height="16" rx="2" />
                  <text x="150" y={y + 12} textAnchor="middle">{i === 6 && !done ? 'VII — открыть лицо' : ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][i]}</text>
                </g>
              )
            })}
          </svg>
          </>
        ) },
        { title: 'Ночи церкви', body: (
          <Faces onOpen={onOpen} list={data.rulers.map((r) => ({ id: r.id, name: r.name, sub: `${Math.floor(r.from)}–${r.to ? Math.floor(r.to) : 'ныне'}`, note: r.note, on: cur.rulerId === r.id }))} />
        ) }
      ]}
    />
  )
}

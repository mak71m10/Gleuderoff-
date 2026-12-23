import { Emblem, Seal } from './Herald'
import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'
import { Pic } from './PowerFrame'
import { PLAYER } from '../player/full'

type Data = NonNullable<Entry['base']['bags']>

/** пока нет портрета — инициалы в кресле */
const initials = (n: string): string => n.split(' ').filter((w) => /^[А-ЯЁ]/.test(w)).slice(0, 2).map((w) => w[0]).join('')

const sackPath = (x: number): string => `M${x - 26} 36 Q${x - 54} 98 ${x - 34} 112 Q${x} 126 ${x + 34} 112 Q${x + 54} 98 ${x + 26} 36 Q${x} 48 ${x - 26} 36 Z`

/**
 * «Сумки имён» Тосканы: четыре кожаные сумки с тремя замками, жребий тянет по бирке. Кнопка «Тянуть» открывает имя за именем:
 * годные садятся в девять кресел, запрещённые вычёркиваются; три запрещённых подряд из одной сумки — пустая сумка и Балия.
 */
export function SacksView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [i, setI] = useState(data.years.length - 1)
  const y = data.years[i]
  const [n, setN] = useState(y.draws.length)
  const [auto, setAuto] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const shown = y.draws.slice(0, n)
  const seated = shown.filter((d) => !d.why).slice(0, data.need)
  const done = n >= y.draws.length
  const balia = done && y.balia

  useEffect(() => {
    if (!auto) return
    if (done) { setAuto(false); return }
    const h = setTimeout(() => setN(n + 1), 650)
    return () => clearTimeout(h)
  }, [auto, n, done])

  const bag = (k: string) => data.bags.find((b) => b.key === k)!
  const last = shown[shown.length - 1]
  const used = data.bags.filter((b) => y.quota[b.key])
  const gap = 520 / used.length
  const d = sel != null ? shown[sel] : null
  const pick = (v: number): void => { setI(v); setN(data.years[v].draws.length); setAuto(false); setSel(null) }
  const vetoed = shown.filter((t) => t.why).length
  return (
    <PowerScreen kind="bags" cls="bgs" onOpen={onOpen} rules={data.rules}
      ruler={i === data.years.length - 1 ? { id: 'lore-tos-giuliano', name: 'Джулиано Фальконьери', role: 'Канцлер, без голоса' } : null}
      why={balia ? 'Сумка опустела: держатели ключей назначили Балию двенадцати, и власть у неё.' : 'Правит Синьория из девяти приоров, чьи имена по жребию тянет из сумок ребёнок; канцлер сидит без голоса.'}
      status={balia ? 'Пустая сумка: Балия' : seated.length >= data.need ? 'Синьория набрана' : 'Тянут бирки'} tone={balia ? 'bad' : seated.length >= data.need ? 'ok' : 'mute'}
      stats={[
        { v: `${seated.length} из ${data.need}`, l: `кресел занято, ${y.year} г.`, tone: balia ? 'bad' : seated.length >= data.need ? 'ok' : undefined },
        { v: vetoed, l: 'имён вычеркнуто' },
        { v: `${y.keys.length} из ${data.keys.length}`, l: 'ключей вложено', tone: y.keys.length < data.keys.length ? 'warn' : undefined }
      ]}
      min={0}
      tap="«Тянуть» — жребий заново; кресло — имя; ключ — его держатель"
      picture={
        <>
          {!PLAYER && <div className="bgs-draw">
            <button type="button" className="vl2-btn" onClick={() => { setSel(null); if (done) setN(0); setAuto(true) }}>{done ? '↻ Тянуть заново' : auto ? 'Тянут…' : '▶ Тянуть'}</button>
            <button type="button" className="vl2-btn" disabled={done} onClick={() => { setAuto(false); setN(n + 1) }}>Одна бирка</button>
            <button type="button" className="vl2-btn" disabled={done} onClick={() => { setAuto(false); setN(y.draws.length) }}>Все сразу</button>
          </div>}
          <Pic min={460}>
          <svg viewBox="0 0 520 262" className="bgs-svg">
            <rect x="0" y="0" width="520" height="262" rx="10" className="bgs-table" />
            {used.map((b, k) => {
              const x = gap * k + gap / 2
              const open = last?.bag === b.key
              return (
                <g key={b.key} className={`bgs-sack ${open ? 'open' : ''}`}>
                  <path d={sackPath(x)} fill={b.color} />
                  <path d={`M${x - 26} 36 Q${x} 22 ${x + 26} 36`} className="bgs-string" />
                  {y.keys.length < data.keys.length && <Seal name="lock" x={x} y={30 - 5} size={15} />}
                  <text x={x} y="96" textAnchor="middle" className="bgs-q">{y.quota[b.key]}</text>
                  <text x={x} y="142" textAnchor="middle" className="bgs-name">{b.name}</text>
                </g>
              )
            })}
            {last && (() => {
              const k = used.findIndex((b) => b.key === last.bag)
              const x = gap * Math.max(0, k) + gap / 2
              return (
                <g key={n} className="bgs-tag">
                  <rect x={Math.min(Math.max(x - 80, 6), 354)} y="152" width="160" height="30" rx="6" className={last.why ? 'bad' : ''} />
                  <text x={Math.min(Math.max(x, 86), 434)} y="171" textAnchor="middle" className={last.why ? 'bad' : ''}>{last.name}</text>
                </g>
              )
            })()}
            {Array.from({ length: data.need }, (_, k) => {
              const s = seated[k]
              const x = 14 + k * 55.5
              return (
              <Hot key={k} className="bgs-seat" tip={s ? s.name : 'Пустое кресло'} onClick={() => s && setSel(shown.indexOf(s))}>
                  <rect x={x} y="196" width="48" height="54" rx="6" className={s ? 'full' : balia ? 'balia' : ''} style={s ? { stroke: bag(s.bag).color } : undefined} />
                  {s && s.id && img.get(s.id) ? <image href={assetUrl(img.get(s.id)!)} x={x + 3} y="199" width="42" height="48" preserveAspectRatio="xMidYMin slice" /> : <text x={x + 24} y="229" textAnchor="middle">{s ? initials(s.name) : balia ? '✕' : k + 1}</text>}
              </Hot>
              )
            })}
          </svg>
          </Pic>
          <div className="bgs-keys">
            {data.keys.map((k) => (
              <button key={k.key} type="button" className={y.keys.includes(k.key) ? 'on' : ''} onClick={() => onOpen(k.holder)} title={k.who}>
                <span style={{ color: k.color }}><Emblem name="key" /></span>{k.name}<small>{y.keys.includes(k.key) ? k.who : 'не вложен'}</small>
              </button>
            ))}
          </div>
        </>
      }
      onUnpick={() => setSel(null)}
      picked={d && (
        <div>
          <b>{d.name}</b> <small>{bag(d.bag).who}</small>
          {d.why && <p>Вычеркнут: {d.why}</p>}
          {d.id && <p><button type="button" className="vl2-btn" onClick={() => onOpen(d.id)}>Открыть карточку</button></p>}
        </div>
      )}
      year={{ label: 'Жребий', min: 0, max: data.years.length - 1, value: i, onChange: pick, now: y.year, from: data.years[0].year, to: data.years[data.years.length - 1].year }}
      trouble={{
        tone: balia ? 'bad' : undefined,
        text: 'Три запрещённых имени подряд из одной сумки — сумка пуста, и назначают Балию. Собирает её тот, у кого два ключа из трёх.',
        children: <p><b>{y.year} г.</b> {y.note}</p>
      }}
      sections={[
        { title: 'Все бирки', body: (
          <ol className="bgs-list">
            {shown.map((t, k) => (
              <li key={k} className={t.why ? 'no' : ''} onClick={() => setSel(k)}><i style={{ background: bag(t.bag).color }} />{t.name}{t.why && <em> — {t.why}</em>}</li>
            ))}
          </ol>
        ) }
      ]}
    />
  )
}

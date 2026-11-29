import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'
import { Pic } from './PowerFrame'

type RData = NonNullable<Entry['base']['ridge']>

/**
 * «Гряда Великанов» Фейноко: девять ниш в скале — по камню от племени (светится, если лежит на Гряде в выбранный год); над ними Венец-Рыба: горит,
 * пока камней не меньше шести. Ползунок лет, клик по камню — история и вождь; вкладки «Гряда», «Избрания».
 */
export function RidgeView({ data, onOpen }: { data: RData; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [year, setYear] = useState(1010)
  const [sel, setSel] = useState<string | null>(null)
  const t = year + 0.99
  const on = useMemo(() => {
    const m = new Map<string, boolean>()
    for (const s of data.stones) if (s.year <= t) m.set(s.tribe, s.kind === 'give')
    return m
  }, [data.stones, t])
  const count = [...on.values()].filter(Boolean).length
  const crowned = t >= data.crowned && count >= data.needed
  const chief = [...data.chiefs].reverse().find((c) => c.from <= t) ?? data.chiefs[0]
  const picked = data.tribes.find((x) => x.key === sel)
  const evs = data.stones.filter((s) => s.tribe === sel)
  const status: [string, string] = t < data.crowned ? [`Избранный без венца: ${count} из ${data.total} камней, нужно ${data.needed}`, 'wait'] : crowned ? [`Венец стоит: ${count} камней из ${data.total}`, 'ok'] : [`Пустая Гряда: ${count} камней`, 'bad']
  const face = (id: string): string | null => (img.get(id) ? assetUrl(img.get(id)!) : null)
  return (
    <PowerScreen kind="ridge" cls="rdg" onOpen={onOpen} rules={data.rules}
      ruler={{ id: chief.id, name: chief.name, role: t < data.crowned ? 'Избран' : 'Государь' }}
      why={crowned ? `На Гряде ${count} камней из ${data.total}: венец стоит, и слово государя — закон.` : t < data.crowned ? `Его назвали старейшины, но венца ещё нет: нужно ${data.needed} камней на Гряде.` : `Камней меньше ${data.needed} — венец упал, он снова только Избранный.`}
      status={t < data.crowned ? 'Избранный без венца' : crowned ? 'Венец стоит' : 'Пустая Гряда'} tone={t < data.crowned ? 'warn' : crowned ? 'ok' : 'bad'}
      stats={[
        { v: `${count} из ${data.total}`, l: `камней на Гряде, ${year} г.`, tone: count >= data.needed ? 'ok' : 'bad' },
        { v: data.needed, l: 'нужно, чтобы стоял венец' }
      ]}
      min={0}
      tap="Нажмите на нишу — племя и история его камня"
      picture={
        <>
          <Pic min={440}>
              <svg viewBox="0 0 420 210" className="rdg-pic">
                <rect x="0" y="0" width="420" height="210" rx="8" className="rdg-bg" />
                <path d="M0 210 L0 130 L60 90 L120 120 L210 60 L300 118 L360 86 L420 126 L420 210 Z" className="rdg-hill" />
                {/* Венец-Рыба над Грядой */}
                <g transform="translate(210 30)" className={crowned ? 'rdg-fish on' : 'rdg-fish'}>
                  <ellipse rx="26" ry="11" /><path d="M24 0 L38 -10 L38 10 Z" /><circle cx="-14" cy="-2" r="2" className="rdg-eye" />
                </g>
                {data.tribes.map((tr, i) => {
                  const x = 34 + i * 44, lit = on.get(tr.key)
                  return (
                <Hot key={tr.key} className="rdg-niche" tip={`${tr.name}: ${lit ? 'камень на Гряде' : 'ниша пуста'}`} onClick={() => setSel(sel === tr.key ? null : tr.key)}>
                      <rect x={x - 17} y="92" width="34" height="86" rx="17" className={sel === tr.key ? 'rdg-hole sel' : 'rdg-hole'} />
                      {lit ? <ellipse cx={x} cy="140" rx="11" ry="26" fill={tr.color} className="rdg-stone" /> : <ellipse cx={x} cy="140" rx="11" ry="26" className="rdg-empty" />}
                      <text x={x} y="196" textAnchor="middle" className="rdg-name">{tr.name}</text>
                </Hot>
                  )
                })}
              </svg>
            </Pic>
          <div className="rdg-legend vl-legend">{data.sides.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>)}</div>
        </>
      }
      onUnpick={() => setSel(null)}
      picked={picked && (
        <div className="rdg-card">
          <b>{picked.name} · {picked.seat}</b>
          {evs.map((e, i) => <p key={i}>{Math.floor(e.year)}: {e.kind === 'give' ? 'камень на Гряде' : 'камень забран'} — {e.note}</p>)}
        </div>
      )}
      year={{ min: 972, max: 1010, value: year, onChange: setYear }}
      trouble={{
        tone: t < data.crowned ? 'warn' : crowned ? undefined : 'bad',
        text: 'В Ночь Камней племя вправе забрать свой камень. Меньше шести — венец падает и Поход дани начинается заново. Хранитель Гряды может объявить камень «тихим», и он не считается.',
        children: year === 1010 && <p>{data.festival.note}</p>
      }}
      sections={[
        { title: 'Избрания', body: (
            <div className="rdg-chiefs">
              {data.chiefs.map((c, i) => (
                <button key={i} className="rdg-chief" onClick={() => onOpen(c.id)}>
                  <span className="rdg-face">{face(c.id) ? <img src={face(c.id)!} alt="" /> : c.name[0]}</span>
                  <span><b>{c.name}</b><small>{Math.floor(c.from)}–{c.to > 1010 ? 'ныне' : Math.floor(c.to)} · {c.how}</small></span>
                </button>
              ))}
            </div>
        ) }
      ]}
    />
  )
}

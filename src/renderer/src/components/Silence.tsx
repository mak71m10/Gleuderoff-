import { useState } from 'react'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'
import { Pic } from './PowerFrame'
import { PLAYER } from '../player/full'

type SilenceData = NonNullable<Entry['base']['silence']>

/**
 * «Капитул молчащих» Обливиума: девять приоров — девять высоких свечей; высота свечи — сколько лет приор молчит.
 * Самая высокая — аббат. Ползунок 960–1010; переключатель «Последнее слово» показывает, что будет, если аббат скажет «Говорите».
 */
export function SilenceView({ data, onOpen }: { data: SilenceData; onOpen: (id: string) => void }) {
  const [year, setYear] = useState(1010)
  const [last, setLast] = useState(false)
  const side = new Map(data.sides.map((s) => [s.key, s]))
  const yrs = (since: number) => (last ? 0 : Math.max(0, Math.floor(year - since)))
  const shown = data.priors
  const total = shown.reduce((s, p) => s + yrs(p.since), 0)
  const abbot = [...shown].sort((a, b) => yrs(b.since) - yrs(a.since))[0]
  const maxY = 70
  const W = 480, H = 260
  return (
    <PowerScreen kind="silence" cls="sil" onOpen={onOpen} rules={data.rules}
      ruler={!last && abbot ? { id: abbot.id, name: abbot.name, role: 'Аббат' } : null}
      why={last ? 'Все заговорили: годы молчания обнулены, и голоса ни у кого нет.' : 'Аббатом становится приор, который молчит дольше всех; голос каждого весит столько лет, сколько он молчит.'}
      status={last ? 'Голоса обнулены' : year >= 1010 ? 'Аббат умирает' : 'Капитул молчит'} tone={last ? 'bad' : year >= 1010 ? 'warn' : 'ok'}
      stats={[
        { v: total, l: `лет молчания у всех, ${year} г.` },
        { v: !last && abbot ? yrs(abbot.since) : 0, l: 'лет молчит аббат' },
        { v: last ? '—' : Math.floor(total / 2) + 1, l: 'лет нужно для решения' }
      ]}
      min={480}
      tap="Нажмите на свечу — карточка приора"
      picture={
        <>
          <Pic min={480}>
          <svg viewBox={`0 0 ${W} ${H}`} className="sil-svg">
            <rect x="0" y="0" width={W} height={H} rx="8" className="sil-bg" />
            {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={(i * 97) % W} cy={(i * 53) % 70 + 8} r={i % 3 ? 0.8 : 1.4} className="sil-star" />)}
            {data.priors.map((p, i) => {
              const x = 36 + i * 51, base = 216
              const y = yrs(p.since)
              const h = 6 + (y / maxY) * 150
              const col = side.get(p.side)?.color ?? '#888'
              const isAbbot = !last && abbot?.id === p.id
              return (
              <Hot key={p.id} className="sil-c" tip={`${p.name}: молчит ${y} лет`} onClick={() => onOpen(p.id)}>
                  <rect x={x - 9} y={base - h} width="18" height={h} rx="3" fill={col} opacity={y ? 0.9 : 0.35} stroke={isAbbot ? '#fff' : 'none'} strokeWidth="1.6" />
                  {y > 0 && <path d={`M${x} ${base - h - 14} q-5 7 -2 12 q2 2 4 0 q3 -5 -2 -12z`} className="sil-flame" />}
                  <text x={x} y={base - h - 18} textAnchor="middle" className="sil-y">{y}</text>
                  <text x={x} y={base + 14} textAnchor="middle" className="sil-n">{p.name.split(' ').slice(-1)[0]}</text>
                  <text x={x} y={base + 26} textAnchor="middle" className="sil-p">{p.parish}</text>
              </Hot>
              )
            })}
          </svg>
          </Pic>
          <div className="sil-legend vl-legend">{data.sides.map((s) => <span key={s.key} title={s.who}><i style={{ background: s.color }} />{s.name}</span>)}</div>
        </>
      }
      year={{ min: 960, max: 1010, value: year, onChange: setYear }}
      trouble={{
        tone: last ? 'bad' : undefined,
        text: 'Сказал слово — счёт лет обнуляется. Только Последнее слово умирающего капитул обязан исполнить.',
        children: (
          !PLAYER && <label className="sil-last"><input type="checkbox" checked={last} onChange={(e) => setLast(e.target.checked)} /> аббат сказал последним словом <b>«Говорите»</b></label>
        )
      }}
      sections={[
        { title: 'Кто заговорил', body: (
          <div className="sil-words">{data.words.map((w) => <div key={w.year} className="sil-word"><b>{Math.floor(w.year)} · {w.who}</b><small>потерял {w.lost} лет</small><p>{w.note}</p></div>)}</div>
        ) }
      ]}
    />
  )
}

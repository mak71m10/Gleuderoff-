import { useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerHead, YearSlider, PowerRules, Pic } from './PowerFrame'
import { Faces } from './Faces'

type ThreadsData = NonNullable<Entry['base']['threads']>

const W = 480, H = 460, CX = 240, CY = 230, R = 180

/**
 * «Красные нити» О'Ндар Хаэль: королева в середине, вокруг — одиннадцать Домов Матерей. Алая нить значит «этот Дом должен
 * королеве жизнь»; меньше шести — Чистая ночь. Нажатие на Дом показывает, кто должен ему и кому должен он.
 */
export function ThreadsView({ data, onOpen }: { data: ThreadsData; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const [year, setYear] = useState(data.yearTo)
  const [sel, setSel] = useState<string | null>(null)
  const [secret, setSecret] = useState(false)
  const cur = data.years.find((y) => y.y === year) ?? data.years[data.years.length - 1]
  const house = new Map(data.houses.map((h) => [h.key, h]))
  const ring = data.houses.filter((h) => h.key !== cur.house)
  const pos = new Map<string, [number, number]>(ring.map((h, i) => {
    const a = (i / ring.length) * Math.PI * 2
    return [h.key, [CX + R * Math.sin(a), CY - R * Math.cos(a)]]
  }))
  pos.set(cur.house, [CX, CY])
  const n = cur.owed.length
  const spare = n - data.need
  const queen = world.entries.find((e) => e.id === cur.queenId)
  const heirs = ring.map((h) => ({ h, n: cur.web.filter((w) => w[1] === h.key).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 4)
  const picked = sel && sel !== cur.house ? house.get(sel) : null
  const deeds = data.deeds.filter((d) => d.y === year)
  /** провисающая нить от должника к кредитору */
  const thread = (a: string, b: string, sag = 22): string => {
    const [x0, y0] = pos.get(a)!, [x1, y1] = pos.get(b)!
    return `M${x0} ${y0}Q${(x0 + x1) / 2} ${(y0 + y1) / 2 + sag} ${x1} ${y1}`
  }
  const short = (name: string): string => name.replace(/^Дом /, '')
  return (
    <div className="thd vl">
      <PowerHead kind="threads" onOpen={onOpen}
        ruler={{ id: cur.queenId, name: cur.queen, role: 'Королева' }}
        kicker={`Нитей у королевы в ${year} г.`}
        headline={`${n} из ${data.houses.length - 1} · нужно ${data.need}`}
        tone={cur.clean ? 'bad' : spare <= 0 ? 'warn' : 'ok'}
        status={cur.clean ? <>🌑 Чистая ночь: новая королева</> : spare <= 0 ? <>❗ последняя разрешённая нить</> : <>🧵 запас: {spare}</>} />

      <Pic min={420}>
        <svg viewBox={`0 0 ${W} ${H}`} className="thd-svg">
          <rect width={W} height={H} rx="10" className="thd-bg" />
          {picked && cur.web.filter((w) => w[1] === picked.key || w[0] === picked.key).filter((w) => w[1] !== cur.house).map((w) => (
            <path key={w.join('>')} d={thread(w[0], w[1], 8)} className={w[1] === picked.key ? 'thd-in' : 'thd-out'} />
          ))}
          {cur.owed.map((k) => <path key={k} d={thread(k, cur.house)} className={`thd-red ${picked && picked.key !== k ? 'dim' : ''}`} />)}
          {ring.map((h) => {
            const [x, y] = pos.get(h.key)!
            const owes = cur.owed.includes(h.key)
            const creditor = picked && cur.web.some((w) => w[0] === picked.key && w[1] === h.key)
            const debtor = picked && cur.web.some((w) => w[1] === picked.key && w[0] === h.key)
            return (
              <g key={h.key} className={`thd-house ${owes ? 'owes' : 'free'} ${sel === h.key ? 'on' : ''} ${debtor ? 'debtor' : ''} ${creditor ? 'creditor' : ''}`} onClick={() => setSel(sel === h.key ? null : h.key)}>
                <circle cx={x} cy={y} r="26" fill={h.bg} stroke={h.color} />
                <text x={x} y={y + 5} textAnchor="middle" fill={h.color} className="thd-ini">{short(h.name).slice(0, 3)}</text>
                <text x={x} y={y + 41} textAnchor="middle" className="thd-name">{short(h.name)}</text>
              </g>
            )
          })}
          <g className="thd-queen" onClick={() => onOpen(cur.queenId)}>
            <circle cx={CX} cy={CY} r="46" fill={house.get(cur.house)!.bg} />
            {queen?.base.image
              ? <><clipPath id="thd-face"><circle cx={CX} cy={CY} r="43" /></clipPath><image href={assetUrl(queen.base.image)} x={CX - 43} y={CY - 43} width="86" height="86" preserveAspectRatio="xMidYMin slice" clipPath="url(#thd-face)" /></>
              : <text x={CX} y={CY + 11} textAnchor="middle" className="thd-crown">♛</text>}
            <text x={CX} y={CY + 64} textAnchor="middle" className="thd-qname">{short(house.get(cur.house)!.name)}</text>
          </g>
        </svg>
      </Pic>
      <div className="thd-gauge" aria-label={`нитей ${n}, нужно ${data.need}`}>
        {Array.from({ length: data.houses.length - 1 }, (_, i) => <i key={i} className={`${i < n ? 'on' : ''} ${i === data.need - 1 ? 'mark' : ''}`} />)}
        <small>черта — шестая нить: ниже неё начинается Чистая ночь</small>
      </div>
      <YearSlider min={data.yearFrom} max={data.yearTo} value={year} onChange={setYear} />

      {picked ? (
        <div className="thd-card vl-card" style={{ borderLeftColor: picked.color }}>
          <b>{picked.name}</b> <small>· {picked.seat}</small>
          <p>{picked.text}</p>
          <p>Должны ей в {year} г.: <b>{cur.web.filter((w) => w[1] === picked.key).map((w) => short(house.get(w[0])!.name)).join(', ') || 'никто'}</b><br />Должна она: <b>{cur.web.filter((w) => w[0] === picked.key).map((w) => short(house.get(w[1])!.name)).join(', ') || 'никому'}</b></p>
          <div className="vl-btns">
            <button type="button" onClick={() => onOpen(picked.houseId)}>Открыть Дом</button>
            <button type="button" onClick={() => onOpen(picked.mother)}>Мать: {picked.motherName}</button>
          </div>
        </div>
      ) : <p className="thd-note">Нажмите на Дом: <span className="thd-k-in">золотые нити</span> — кто должен ему, <span className="thd-k-out">пунктир</span> — кому должен он.</p>}

      <h4>Если Чистая ночь придёт в {year} г.</h4>
      {heirs.length ? (
        <Faces onOpen={onOpen} list={heirs.map((x, i) => ({ id: x.h.mother, name: x.h.motherName, sub: `${x.h.name} · должны ей: ${x.n}`, note: i === 0 && (heirs[1]?.n ?? 0) < x.n ? 'первая в очереди на трон' : undefined, color: x.h.color, on: i === 0 }))} />
      ) : <p className="thd-note">Ни одной Матери никто, кроме королевы, не должен.</p>}

      <h4>Долги {year} года</h4>
      <label><input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} /> Тайное (мастеру): кто устроил спасение</label>
      {deeds.length ? (
        <ul className="thd-deeds">
          {deeds.map((d, i) => (
            <li key={i} className={d.op === '+' ? 'tie' : 'cut'}>
              <b>{d.op === '+' ? '🧵 нить повязана' : '✂ нить разрезана'}: {short(house.get(d.from)!.name)} {d.op === '+' ? 'должна' : 'вернула долг'} {short(house.get(d.to)!.name)}</b>
              <span>{d.note}</span>
              {secret && d.secret && <small className="thd-secret">{d.secret}</small>}
            </li>
          ))}
        </ul>
      ) : <p className="thd-note">В этот год судьи не повязали и не разрезали ни одной нити.</p>}

      <h4>Королевы</h4>
      <Faces onOpen={onOpen} list={data.queens.map((q) => ({ id: q.id, name: q.name, sub: `${q.from}–${q.to ?? 'ныне'}`, note: q.note, color: house.get(q.house)?.color, on: cur.queenId === q.id }))} />
      <PowerRules rules={data.rules} />
    </div>
  )
}

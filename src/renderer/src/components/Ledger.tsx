import { Emblem } from './Herald'
import { useState } from 'react'
import type { Entry } from '../types'
import { PowerScreen } from './PowerScreen'
import { Pic } from './PowerFrame'
import { PLAYER } from '../player/full'

type LedgerData = NonNullable<Entry['base']['ledger']>

const fmt = (n: number) => n.toLocaleString('ru')

/**
 * «Сто Долей» Каяя: сто золотых монет на карточном столе, окрашенных по держателям; ползунок лет 908–1010 перекрашивает стол после каждой
 * Ночи Карт. Игрушка: поставить Доли Геральда на кон и посмотреть, у кого будет Старший стол. Ниже — Книга долгов стран.
 */
export function LedgerView({ data, onOpen }: { data: LedgerData; onOpen: (id: string) => void }) {
  const [yi, setYi] = useState(data.shares.length - 1)
  const [stake, setStake] = useState(0)
  const cur = data.shares[yi]
  const col = new Map(data.holders.map((h) => [h.key, h]))
  const by: Record<string, number> = { ...cur.by }
  if (stake && yi === data.shares.length - 1) { by.gerald = (by.gerald ?? 0) - stake; by.isab = (by.isab ?? 0) + stake }
  const coins: string[] = []
  for (const h of data.holders) for (let i = 0; i < (by[h.key] ?? 0); i++) coins.push(h.key)
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]
  const maxDebt = Math.max(...data.debts.map((d) => d.marks))
  const solo = top[1] >= data.need
  return (
    <PowerScreen kind="ledger" cls="ldg" onOpen={onOpen} rules={data.rules}
      ruler={{ id: top[0] === 'gerald' ? 'lore-kaya-head' : undefined, name: col.get(top[0])?.name ?? '—', role: 'Старший стол' }}
      why={solo ? `У него ${top[1]} Долей из ${data.total}: банк и государство решает один.` : `У него больше всех Долей, но меньше ${data.need} — один решить не может.`}
      status={solo ? <><Emblem name="money" /> Решает один</> : <><Emblem name="warning" /> Нужны союзники</>} tone={solo ? 'ok' : 'warn'}
      stats={[
        { v: top[1], l: `Долей у первого, ${cur.year} г.`, tone: solo ? 'ok' : 'warn' },
        { v: data.need, l: `Долей из ${data.total} решают всё` }
      ]}
      min={0}
      picture={
        <>
          <Pic min={400}>
            <svg viewBox="0 0 420 230" className="ldg-svg">
              <ellipse cx="210" cy="115" rx="204" ry="108" className="ldg-table" />
              {coins.map((k, i) => { const r = Math.floor(i / 10), c = i % 10; return <circle key={i} cx={115 + c * 21} cy={30 + r * 19} r="8.5" fill={col.get(k)?.color} className="ldg-coin" /> })}
            </svg>
          </Pic>
          <div className="ldg-legend vl-legend">{data.holders.filter((h) => (by[h.key] ?? 0) > 0).map((h) => <span key={h.key}><i style={{ background: h.color }} />{h.name} — {by[h.key]}</span>)}</div>
        </>
      }
      year={{ min: 0, max: data.shares.length - 1, value: yi, onChange: (v) => { setYi(v); setStake(0) }, now: cur.year, from: data.shares[0].year, to: data.shares[data.shares.length - 1].year }}
      trouble={{
        tone: solo ? undefined : 'warn',
        text: 'Доли нельзя продать или отнять — только проиграть в Ночь Карт. Проиграл столько, что стало меньше 51, — власть одного кончилась.',
        children: (
          <>
            <p><b>{cur.year} г.</b> {cur.note}</p>
            {!PLAYER && yi === data.shares.length - 1 && (
              <label className="ldg-stake">Ночь Карт 1010: Геральд проигрывает Изабелле <input type="range" min={0} max={by.gerald + stake} value={stake} onChange={(e) => setStake(+e.target.value)} /> <b>{stake}</b> Долей</label>
            )}
          </>
        )
      }}
      sections={[
        { title: 'Книга долгов', body: (
          <div className="ldg-debts">
            {data.debts.map((d) => (
              <div key={d.who} className="ldg-debt" title={d.note}>
                <span className="ldg-who">{d.who}</span>
                <span className="ldg-bar"><i style={{ width: `${Math.max(1, (d.marks / maxDebt) * 100)}%` }} /></span>
                <span className="ldg-sum">{d.marks ? `${fmt(d.marks)} мар.` : 'не берёт'}</span>
                <small>{d.year} · под {d.pledge}</small>
              </div>
            ))}
          </div>
        ) }
      ]}
    />
  )
}

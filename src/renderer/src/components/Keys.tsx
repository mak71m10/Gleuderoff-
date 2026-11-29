import { useState } from 'react'
import type { Entry } from '../types'
import { PowerScreen } from './PowerScreen'
import { Pic } from './PowerFrame'

type KeysData = NonNullable<Entry['base']['keys']>

const MARK: Record<string, [string, string]> = { yes: ['грамота вернулась', '#7ac07a'], late: ['грамота с опозданием', '#d8b060'], no: ['грамоты нет', '#d0503a'], '—': ['ключа ещё нет', '#5a5a6a'] }

/**
 * «Два ключа» Ла Роше: лоза посередине, слева Ключ Пламени (архиепископ Бувезеоны), справа Золотой ключ (Дом Каяя);
 * от Сестёр к каждому ключу идёт дань, обратно — грамота. Ползунок по годам; цвет грамоты — вернулась, опоздала, нет.
 */
export function KeysView({ data, onOpen }: { data: KeysData; onOpen: (id: string) => void }) {
  const [i, setI] = useState(data.tribute.length - 1)
  const t = data.tribute[i]
  const state = t.flame === 'no' && t.gold === 'no' ? 'empty' : t.flame === 'no' || t.gold === 'no' ? 'one' : 'calm'
  const key = (x: number, color: string, mark: string, label: string, gift: string) => (
    <g>
      <circle cx={x} cy="70" r="26" fill="none" stroke={color} strokeWidth="7" />
      <rect x={x - 4} y="94" width="8" height="70" fill={color} />
      <rect x={x} y="140" width="18" height="7" fill={color} /><rect x={x} y="154" width="12" height="7" fill={color} />
      <text x={x} y="190" textAnchor="middle" className="key-l">{label}</text>
      <text x={x} y="206" textAnchor="middle" className="key-g">дань: {gift}</text>
      <text x={x} y="222" textAnchor="middle" style={{ fill: MARK[mark][1] }} className="key-m">{MARK[mark][0]}</text>
    </g>
  )
  return (
    <PowerScreen kind="keys" cls="key" onOpen={onOpen} rules={data.rules}
      ruler={i === data.tribute.length - 1 ? { id: 'lore-lrs-chiara', name: 'Мать Кьяра Ферелли', role: 'Мать-настоятельница' } : null}
      why={state === 'calm' ? 'Сёстры Лозы правят сами: оба чужих соправителя вернули им грамоту вольностей за дань.' : state === 'one' ? 'Один ключ не вернул грамоту: до конца года указ второго действует здесь как закон.' : 'Грамоту не вернул ни один ключ: Сёстры вправе закрыть гавани и выбрать новых соправителей.'}
      status={state === 'empty' ? 'Пустые ключи' : state === 'one' ? 'Год одного ключа' : 'Вольности подтверждены'} tone={state === 'empty' ? 'bad' : state === 'one' ? 'warn' : 'ok'}
      stats={[
        { v: MARK[t.flame][0], l: `Ключ Пламени, ${t.year} г.` },
        { v: MARK[t.gold][0], l: 'Золотой ключ' }
      ]}
      min={420}
      picture={
        <>
          <Pic min={420}>
          <svg viewBox="0 0 420 236" className="key-svg">
            <rect x="0" y="0" width="420" height="236" rx="8" className="key-bg" />
            {key(80, '#c8503a', t.flame, 'Ключ Пламени — Бувезеона', t.toFlame)}
            {key(340, '#c9a45c', t.gold, 'Золотой ключ — Каяя', t.toGold)}
            <path d="M210 210 C 200 160, 225 130, 210 80 S 200 40, 214 20" className="key-vine" />
            {[60, 100, 140, 180].map((y, k) => <circle key={y} cx={210 + (k % 2 ? 12 : -12)} cy={y} r="7" className="key-grape" />)}
            <path d={`M196 110 L120 90`} className={`key-arrow ${t.flame}`} /><path d={`M224 110 L300 90`} className={`key-arrow ${t.gold}`} />
          </svg>
          </Pic>
          <div className="key-legend vl-legend">{data.sides.map((s) => <span key={s.key} title={s.who}><i style={{ background: s.color }} />{s.name}</span>)}</div>
        </>
      }
      year={{ min: 0, max: data.tribute.length - 1, value: i, onChange: setI, now: t.year, from: data.tribute[0].year, to: data.tribute[data.tribute.length - 1].year }}
      trouble={{
        tone: state === 'empty' ? 'bad' : state === 'one' ? 'warn' : undefined,
        text: 'Один ключ не вернул грамоту — год правит указ второго. Не вернули оба — гавани можно закрыть.',
        children: <p><b>{t.year} г.</b> {t.note}</p>
      }}
    />
  )
}

import { useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'
import { PLAYER } from '../player/full'

type BeltData = NonNullable<Entry['base']['belt']>

/**
 * «Терем Матерей» Креццаки: пятиярусный деревянный терем, на ярусах — Матери рода по старшинству (по годам), наверху — покрывало
 * Старшей Матери и красный Пояс с семью узлами. Ползунок 979–1010; переключатель «правда мастера» показывает, кто на самом деле за покрывалом.
 */
export function BeltView({ data, onOpen }: { data: BeltData; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [year, setYear] = useState(1010)
  const [truth, setTruth] = useState(false)
  const eldest = data.eldest.find((e) => e.from <= year && (e.to === null || e.to > year))
  const prince = data.princes.find((p) => p.from <= year && (p.to === null || p.to > year))
  const knots = [...data.knotsByYear].reverse().find((k) => k.year <= year)?.left ?? data.knots
  // лестница: кто жив в этот год и старше шестидесяти; в «правде» Ядвига мертва с 1009.8, а Лаэс — по годам старше всех
  const alive = data.ladder.filter((m) => m.born <= year - 60 && !(truth && year >= 1009.8 && m.id === 'lore-kc-jadwiga') && !(m.id === 'lore-kc-laes' && year < 990))
  const guestOf = (m: { branch: string }) => /пришлая/.test(m.branch)
  // при Совете пришлая стоит последней (Лесной год не пройден); в «правде» — строго по годам
  const ordered = [...alive].sort((a, b) => (truth ? 0 : Number(guestOf(a)) - Number(guestOf(b))) || a.born - b.born)
  const byLaw = ordered[0]
  const tiers = ordered.slice(0, 7)
  const W = 420, H = 330
  const hidden = !PLAYER && truth && year >= 1009.8
  return (
    <PowerScreen kind="belt" cls="blt" onOpen={onOpen} rules={data.rules}
      ruler={prince ? { id: prince.id, name: prince.name, role: 'Князь' } : null}
      why={prince ? 'Князь правит, пока на нём Пояс: повязывает и снимает его только Старшая Мать.' : 'Пояса не носит никто: он висит в Тереме, и правит старейший мужчина рода.'}
      status={hidden ? 'За покрывалом не Ядвига' : year >= 1009.8 ? 'Мать говорит из-за покрывала' : `Старшая Мать — ${eldest?.name.split(' ')[0] ?? '—'}`} tone={hidden ? 'bad' : year >= 1009.8 ? 'warn' : 'ok'}
      stats={[
        { v: `${knots} из ${data.knots}`, l: `узлов на Поясе, ${year} г.`, tone: knots <= 2 ? 'bad' : knots <= 4 ? 'warn' : undefined },
        { v: alive.length, l: 'Матерей старше шестидесяти' }
      ]}
      min={400}
      tap="Нажмите на ярус — открыть карточку Матери"
      picture={
        <svg viewBox={`0 0 ${W} ${H}`} className="blt-svg">
          <rect x="0" y="0" width={W} height={H} rx="8" className="blt-bg" />
          {/* шатёр и покрывало */}
          <path d={`M150 52 L210 8 L270 52z`} className="blt-roof" />
          <rect x="166" y="52" width="88" height="30" className={`blt-veil ${truth && year >= 1009.8 ? 'open' : ''}`} />
          <text x="210" y="71" textAnchor="middle" className="blt-vt">{truth && year >= 1009.8 ? 'Вера, сестра' : eldest ? eldest.name.split(' ')[0] : '—'}</text>
          {/* пояс с узлами */}
          <path d="M120 92 Q210 104 300 92" className="blt-belt" />
          {Array.from({ length: data.knots }, (_, i) => <circle key={i} cx={138 + i * 24} cy={95 + Math.sin((i / 6) * Math.PI) * 5} r="4.5" className={i < knots ? 'blt-knot' : 'blt-knot off'} />)}
          {tiers.map((m, i) => {
            const w = 190 + i * 30, x = 210 - w / 2, y = 112 + i * 30
            const age = Math.floor(year - m.born)
            const top = m === byLaw
            const guest = guestOf(m)
            return (
                  <Hot key={m.id} className="blt-tier" tip={`${m.name}: открыть карточку`} onClick={() => onOpen(m.id)}>
                <rect x={x} y={y} width={w} height="26" rx="3" className={`blt-floor ${top ? 'top' : ''} ${guest ? 'guest' : ''}`} />
                <text x={x + 8} y={y + 17} className="blt-name">{i + 1}. {m.name}</text>
                <text x={x + w - 8} y={y + 17} textAnchor="end" className="blt-age">{age} лет · {m.branch.split(' ')[0]}</text>
                  </Hot>
            )
          })}
          {tiers.length === 0 && <text x="210" y="160" textAnchor="middle" className="blt-axis">Матерей старше шестидесяти ещё нет в записях</text>}
        </svg>
      }
      year={{ min: 979, max: 1010, value: year, onChange: setYear }}
      trouble={{
        tone: hidden ? 'bad' : year >= 1009.8 ? 'warn' : undefined,
        text: 'Старшая Мать в любой день может снять Пояс, развязав один из семи узлов. Спорят две Матери — Пояс висит в Тереме.',
        children: (
          <>
            {!PLAYER && <label className="blt-truth"><input type="checkbox" checked={truth} onChange={(e) => setTruth(e.target.checked)} /> правда мастера</label>}
            {hidden && <p>По годам Старшая — <b>{byLaw?.name}</b>.</p>}
          </>
        )
      }}
      sections={[
        { title: 'Старшие Матери', body: (
      <ul className="blt-notes">{tiers.slice(0, 3).map((m) => <li key={m.id}><b>{m.name}</b> — {m.note}</li>)}</ul>
        ) },
        { title: 'Князья и Пояс', body: (
        <div className="blt-list">
          {data.princes.map((p) => (
            <button key={p.id} className="blt-card vl-card" onClick={() => onOpen(p.id)}>
              <span className="blt-face">{img.get(p.id) ? <img src={assetUrl(img.get(p.id)!)} alt="" /> : p.name[0]}</span>
              <span><b>{p.name}</b><small>{Math.floor(p.from)}–{p.to ? Math.floor(p.to) : 'ныне'} · {p.end === 'belt' ? 'Пояс снят' : p.end === 'death' ? 'умер' : 'правит'}</small><small>{p.note}</small></span>
            </button>
          ))}
          {data.eldest.map((e) => (
            <button key={e.id} className="blt-card mother" onClick={() => onOpen(e.id)}>
              <span className="blt-face">{img.get(e.id) ? <img src={assetUrl(img.get(e.id)!)} alt="" /> : e.name[0]}</span>
              <span><b>{e.name}</b><small>Старшая Мать {Math.floor(e.from)}–{e.to ? Math.floor(e.to) : 'ныне'}</small><small>{e.note}</small></span>
            </button>
          ))}
        </div>
        ) }
      ]}
    />
  )
}

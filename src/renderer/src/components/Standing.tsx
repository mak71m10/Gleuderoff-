import { Emblem, Seal } from './Herald'
import { useEffect, useMemo, useState } from 'react'
import { useStore } from '../store'
import { assetUrl } from './ui'
import type { Entry } from '../types'
import { PowerScreen, Hot } from './PowerScreen'
import { Pic } from './PowerFrame'

type Data = NonNullable<Entry['base']['standing']>
/** на щитах двое из одного дома — подписываем по имени, без чина */
const short = (n: string): string => n.replace(/^(полковник|приор|капитан) /, '').split(' ')[0]

/**
 * «Стояние на щитах» Шеши: кандидаты стоят на щитах над носильщиками, время идёт склянками. Ползунок склянок (и кнопка «Играть»)
 * роняет щиты по очереди; черта на двенадцатой склянке — порог власти, колокол Полудня обрывает день. Годы — ползунком.
 */
export function StandingView({ data, onOpen }: { data: Data; onOpen: (id: string) => void }) {
  const world = useStore((s) => s.world!)
  const img = useMemo(() => new Map(world.entries.map((e) => [e.id, e.base.image])), [world.entries])
  const [i, setI] = useState(data.years.length - 1)
  const y = data.years[i]
  const end = y.bell || data.day
  const [t, setT] = useState(y.open ? data.need : data.day)
  const [play, setPlay] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const time = Math.min(t, end)

  useEffect(() => {
    if (!play) return
    if (time >= end) { setPlay(false); return }
    const h = setTimeout(() => setT(time + 1), 420)
    return () => clearTimeout(h)
  }, [play, time, end])

  const pickYear = (v: number): void => { setI(v); setT(data.years[v].open ? data.need : data.day); setPlay(false); setSel(null) }
  const color = (k: string): string => data.sides.find((s) => s.key === k)?.color ?? '#888'
  const up = y.cands.filter((c) => c.till > time || (time >= end && c.till >= end))
  const done = time >= end
  const winner = y.cands.find((c) => c.id && c.id === y.winner)
  const lead = [...y.cands].sort((a, b) => b.till - a.till)[0]
  const tone = y.open ? 'warn' : !done ? 'open' : y.winner ? 'ok' : 'bad'
  const w = 520, step = w / y.cands.length
  const X = (v: number): number => 108 + (v / data.day) * 396
  const c = sel == null ? null : y.cands[sel]

  const latest = i === data.years.length - 1
  return (
    <PowerScreen kind="standing" cls="shd" onOpen={onOpen} rules={data.rules}
      ruler={latest ? { id: 'lore-she-diego', name: 'Диего Кастельмаре', role: 'Временный канцлер-генерал' } : winner ? { id: winner.id, name: winner.name, role: 'Победил' } : null}
      why={latest ? 'Он временный: на прошлом Стоянии щит оказался на земле, а новое ещё впереди.' : winner ? `Он последним остался на щите и простоял нужные ${data.need} склянок.` : !done ? `Идёт Стояние: власть получит тот, кто последним останется на щите, простояв не меньше ${data.need} склянок.` : `Никто не дотянул до ${data.need} склянок: временного канцлера-генерала назначает Сенат Меча.`}
      status={y.open ? 'Стояние впереди' : !done ? 'Идёт Стояние' : y.winner ? 'Щит поднят' : 'Щит на земле'}
      tone={y.open ? 'warn' : !done ? 'mute' : y.winner ? 'ok' : 'bad'}
      stats={[
        { v: `${up.length} из ${y.cands.length}`, l: `на щитах, склянка ${time}` },
        { v: data.need, l: 'склянок нужно простоять' },
        { v: lead.till, l: y.open ? `смен обещано первому (${short(lead.name)})` : `склянок простоял первый (${short(lead.name)})`, tone: lead.till >= data.need ? 'ok' : 'bad' }
      ]}
      min={0}
      tap="Нажмите на щит — кандидат и его носильщики"
      picture={
        <>
          <Pic min={480}>
          <svg viewBox={`0 0 520 ${196 + y.cands.length * 30}`} className="shd-svg">
            <rect x="0" y="0" width="520" height="150" className="shd-sky" />
            <circle cx={20 + (time / data.day) * 480} cy={60 - Math.sin((time / data.day) * Math.PI) * 38} r="12" className="shd-sun" />
            <rect x="0" y="136" width="520" height={60 + y.cands.length * 30} className="shd-sand" />
            {y.cands.map((cd, k) => {
              const cx = step * k + step / 2
              const aloft = cd.till > time || (done && cd.till >= end)
              const fy = aloft ? 70 : 128
              return (
              <Hot key={cd.name} className={`shd-c ${aloft ? 'up' : 'down'} ${sel === k ? 'sel' : ''}`} tip={cd.name} onClick={() => setSel(sel === k ? null : k)}>
                  <rect x={cx - step / 2} y="14" width={step} height="136" className="shd-hit" />
                  {aloft && [-26, -9, 9, 26].map((d) => (
                    <g key={d} className="shd-bearer">
                      <circle cx={cx + d} cy="104" r="5" />
                      <path d={`M${cx + d} 109 V128 M${cx + d} 128 l-5 10 M${cx + d} 128 l5 10 M${cx + d} 112 L${cx + d * 0.7} ${fy + 12}`} />
                    </g>
                  ))}
                  <g transform={aloft ? undefined : `rotate(-14 ${cx} ${fy + 6})`}>
                    <ellipse cx={cx} cy={fy + 8} rx="40" ry="9" fill={color(cd.side)} className="shd-shield" />
                    <ellipse cx={cx} cy={fy + 8} rx="9" ry="3" className="shd-boss" />
                  </g>
                  {aloft ? (
                    <g className="shd-man"><circle cx={cx} cy={fy - 30} r="7" /><path d={`M${cx} ${fy - 23} V${fy - 6} M${cx} ${fy - 6} l-7 13 M${cx} ${fy - 6} l7 13 M${cx} ${fy - 19} l-13 6 M${cx} ${fy - 19} l13 -9`} /></g>
                  ) : (
                    <g className="shd-man down"><circle cx={cx - 22} cy={fy + 2} r="6" /><path d={`M${cx - 15} ${fy + 2} H${cx + 12} l10 5 M${cx + 12} ${fy + 2} l11 -4`} /></g>
                  )}
                  <text x={cx} y="160" textAnchor="middle" className="shd-name">{short(cd.name)}</text>
              </Hot>
              )
            })}
            {/* счёт склянок: полоса каждого кандидата */}
            {y.cands.map((cd, k) => {
              const ry = 172 + k * 30
              const v = Math.min(cd.till, time)
              return (
              <Hot key={`b${cd.name}`} className="shd-row" tip={`${cd.name}: ${v} склянок`} onClick={() => setSel(sel === k ? null : k)}>
                  <text x="100" y={ry + 15} textAnchor="end" className="shd-lbl">{short(cd.name)}</text>
                  <rect x={X(0)} y={ry + 3} width={X(data.day) - X(0)} height="16" rx="4" className="shd-track" />
                  <rect x={X(0)} y={ry + 3} width={Math.max(0, X(v) - X(0))} height="16" rx="4" fill={color(cd.side)} className={y.open ? 'shd-bar promised' : 'shd-bar'} />
                  <text x={Math.max(X(v) + 4, X(0) + 4)} y={ry + 15} className="shd-num">{v}</text>
              </Hot>
              )
            })}
            <line x1={X(data.need)} x2={X(data.need)} y1="166" y2={176 + y.cands.length * 30} className="shd-need" />
            <text x={X(data.need)} y={190 + y.cands.length * 30} textAnchor="middle" className="shd-needl">{data.need} склянок</text>
            {!!y.bell && <>
              <line x1={X(y.bell)} x2={X(y.bell)} y1="166" y2={176 + y.cands.length * 30} className="shd-bell" />
              <Seal name="bell" x={X(y.bell) - 62} y={185 + y.cands.length * 30} size={13} /><text x={X(y.bell) - 4} y={190 + y.cands.length * 30} textAnchor="end" className="shd-belll">колокол</text>
            </>}
          </svg>
          </Pic>
          <div className="shd-time">
            <button type="button" className="vl2-btn" onClick={() => { if (!play && time >= end) setT(0); setPlay(!play) }}>{play ? <><Emblem name="pause" /> Стоп</> : '▶ Прокрутить день'}</button>
            <input type="range" min={0} max={data.day} value={time} aria-label="Склянка" onChange={(e) => { setPlay(false); setT(Number(e.target.value)) }} />
            <b>склянка {time}</b>
          </div>
        </>
      }
      onUnpick={() => setSel(null)}
      picked={c && (
        <div className="shd-card">
          {c.id && img.get(c.id) && <img src={assetUrl(img.get(c.id)!)} alt="" />}
          <div>
          <b>{c.name}</b> <small>{data.sides.find((s) => s.key === c.side)?.name}</small>
          <p>{y.open ? 'Обещано смен' : 'Простоял'}: {c.till} склянок. Носильщики: {c.bearers}.</p>
            {c.id && <p><button type="button" className="vl2-btn" onClick={() => onOpen(c.id)}>Открыть карточку</button></p>}
          </div>
        </div>
      )}
      year={{ label: 'Стояние', min: 0, max: data.years.length - 1, value: i, onChange: pickYear, now: y.year, from: data.years[0].year, to: data.years[data.years.length - 1].year }}
      trouble={{
        tone: done && !y.winner && !y.open ? 'bad' : undefined,
        text: `Никто не простоял ${data.need} склянок — щит на земле, и временного назначает Сенат Меча. Архиепископ вправе оборвать день колоколом Полудня.`,
        children: <p><b>{y.when}.</b> {done ? `${y.result}. ` : ''}{y.note}</p>
      }}
      sections={[
        { title: 'Стороны', body: (
          <div className="vl-legend">{data.sides.map((s) => <span key={s.key} title={s.who}><i style={{ background: s.color }} />{s.name}</span>)}</div>
        ) }
      ]}
    />
  )
}

import { Emblem } from './Herald'
import type { ReactNode } from 'react'
import type { Faction, Legislature, StateFields, Entry } from '../types'
import { assetUrl } from './ui'
import './power-map.css'

// Схема власти: правитель → органы → силы (фракции) → сословия. Текст — по клику, здесь только строение.
const ESTATE: { key: string; name: string; icon: string }[] = [
  { key: 'rulers', name: 'правят', icon: 'crown' },
  { key: 'servants', name: 'служат вере', icon: 'sign' },
  { key: 'learned', name: 'знают', icon: 'scroll' },
  { key: 'makers', name: 'делают', icon: 'rearm' },
  { key: 'feeders', name: 'кормят', icon: 'grain' },
  { key: 'unfree', name: 'несвободны', icon: 'chains' }
]
const cut = (s: string, n = 80) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…'
const COLORS = ['#d8b040', '#6ac070', '#5aa0d0', '#d0453a', '#b07ad0', '#e07a4a', '#8fb8a8', '#c8a0a0']

export function PowerMap({ f, ruler, organs, legislatures, factions, onOpen, onHall, portrait, guess }: {
  /** открыть зал парламента (места, законы, голоса) */
  onHall?: (l: Legislature) => void
  /** доли сил — оценка разведки, а не точное знание */
  guess?: boolean
  portrait?: ReactNode
  f: StateFields
  ruler?: { entry?: Entry; name: string }
  organs: { id: string; name: string; summary?: string }[]
  legislatures: Legislature[]
  factions: Faction[]
  onOpen: (id: string) => void
}) {
  const estates = (f.econ?.estates ?? {}) as Record<string, string>
  const total = factions.reduce((a, x) => a + Math.max(0, x.influence || 0), 0) || 1
  const known = factions.some((x) => x.influence > 0)
  const bodies = [
    ...legislatures.map((l) => ({ id: l.entryId || '', hall: l, name: l.name, sub: `${l.seats ? l.seats + ' мест' : ''}${l.chairTitle ? (l.seats ? ' · ' : '') + l.chairTitle : ''}` })),
    ...organs.map((o) => ({ id: o.id, hall: undefined as Legislature | undefined, name: o.name, sub: o.summary ? cut(o.summary.split(/[.;]/)[0]) : '' }))
  ].slice(0, 6)
  const img = ruler?.entry?.base.image
  return (
    <section className="pwm">
      <div className="pwm-head"><h3>Как устроена власть</h3><span className="hint">{f.government}</span></div>
      <div className="pwm-ruler" onClick={ruler?.entry ? () => onOpen(ruler.entry!.id) : undefined} role={ruler?.entry ? 'button' : undefined}>
        {portrait ?? (img ? <img src={assetUrl(img)} alt="" /> : <span className="pwm-noimg"><Emblem name="crown" /></span>)}
        <div><i>{f.rulerTitle || 'Правитель'}</i><b>{ruler?.name || f.ruler || '—'}</b></div>
      </div>
      {bodies.length > 0 && <>
        <div className="pwm-stem" />
        <div className="pwm-row">
          {bodies.map((b, i) => (
            b.hall && onHall ? (
              <button key={b.id + i} className="pwm-body pwm-hall" onClick={() => onHall(b.hall!)} title="Открыть зал: места, фракции, законы и голоса по годам">
                <b>{b.name}</b>{b.sub && <span>{b.sub}</span>}<em>зал ▸</em>
              </button>
            ) : (
              <button key={b.id + i} className="pwm-body" onClick={b.id ? () => onOpen(b.id) : undefined} title="Открыть карточку органа">
                <b>{b.name}</b>{b.sub && <span>{b.sub}</span>}
              </button>
            )
          ))}
        </div>
      </>}
      {factions.length > 0 && <>
        <div className="pwm-label">Силы, которые тянут власть на себя{known && guess ? ' · доли — по донесениям разведки' : ''}{!known ? ' · доли неизвестны: нет разведки' : ''}</div>
        {known && <div className="pwm-bar">
          {factions.map((x, i) => <i key={x.id} style={{ width: `${(Math.max(0, x.influence) / total) * 100}%`, background: COLORS[i % COLORS.length] }} title={`${x.name}: ${x.influence}`} />)}
        </div>}
        <div className="pwm-forces">
          {factions.map((x, i) => (
            <div key={x.id} className="pwm-force" title={x.description}>
              <span className="pwm-dot" style={{ background: COLORS[i % COLORS.length] }} />
              <b>{x.name}</b>{known && <em>{guess ? '≈' : ''}{Math.round((Math.max(0, x.influence) / total) * 100)}%</em>}
              {x.leader && <span className="hint">ведёт: {x.leader}</span>}
              {x.ideology && <span className="pwm-idea">{x.ideology}</span>}
            </div>
          ))}
        </div>
      </>}
      {Object.keys(estates).length > 0 && <>
        <div className="pwm-label">Сословия</div>
        <div className="pwm-estates">
          {ESTATE.filter((e) => estates[e.key]).map((e) => (
            <div key={e.key} className={`pwm-estate pwm-${e.key}`}><span><Emblem name={e.icon} size={20} /></span><b>{estates[e.key]}</b><i>{e.name}</i></div>
          ))}
        </div>
      </>}
    </section>
  )
}

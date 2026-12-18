import type { Faction, Legislature, StateFields, Entry } from '../types'
import { assetUrl } from './ui'

// Схема власти: правитель → органы → силы (фракции) → сословия. Текст — по клику, здесь только строение.
const ESTATE: { key: string; name: string; icon: string }[] = [
  { key: 'rulers', name: 'правят', icon: '👑' },
  { key: 'servants', name: 'служат вере', icon: '✝' },
  { key: 'learned', name: 'знают', icon: '📜' },
  { key: 'makers', name: 'делают', icon: '⚒' },
  { key: 'feeders', name: 'кормят', icon: '🌾' },
  { key: 'unfree', name: 'несвободны', icon: '⛓' }
]
const COLORS = ['#d8b040', '#6ac070', '#5aa0d0', '#d0453a', '#b07ad0', '#e07a4a', '#8fb8a8', '#c8a0a0']

export function PowerMap({ f, ruler, organs, legislatures, factions, onOpen }: {
  f: StateFields
  ruler?: { entry?: Entry; name: string }
  organs: { id: string; name: string; summary?: string }[]
  legislatures: Legislature[]
  factions: Faction[]
  onOpen: (id: string) => void
}) {
  const estates = (f.econ?.estates ?? {}) as Record<string, string>
  const total = factions.reduce((a, x) => a + Math.max(0, x.influence || 0), 0) || 1
  const bodies = [
    ...legislatures.map((l) => ({ id: l.entryId || '', name: l.name, sub: `${l.seats ? l.seats + ' мест' : ''}${l.chairTitle ? (l.seats ? ' · ' : '') + l.chairTitle : ''}` })),
    ...organs.map((o) => ({ id: o.id, name: o.name, sub: o.summary ? o.summary.split(/[.;]/)[0].slice(0, 70) : '' }))
  ].slice(0, 6)
  const img = ruler?.entry?.base.image
  return (
    <section className="pm">
      <div className="pm-head"><h3>Как устроена власть</h3><span className="hint">{f.government}</span></div>
      <div className="pm-ruler" onClick={ruler?.entry ? () => onOpen(ruler.entry!.id) : undefined} role={ruler?.entry ? 'button' : undefined}>
        {img ? <img src={assetUrl(img)} alt="" /> : <span className="pm-noimg">👑</span>}
        <div><i>{f.rulerTitle || 'Правитель'}</i><b>{ruler?.name || f.ruler || '—'}</b></div>
      </div>
      {bodies.length > 0 && <>
        <div className="pm-stem" />
        <div className="pm-row">
          {bodies.map((b, i) => (
            <button key={b.id + i} className="pm-body" onClick={b.id ? () => onOpen(b.id) : undefined} title="Открыть карточку органа">
              <b>{b.name}</b>{b.sub && <span>{b.sub}</span>}
            </button>
          ))}
        </div>
      </>}
      {factions.length > 0 && <>
        <div className="pm-label">Силы, которые тянут власть на себя</div>
        <div className="pm-bar">
          {factions.map((x, i) => <i key={x.id} style={{ width: `${(Math.max(0, x.influence) / total) * 100}%`, background: COLORS[i % COLORS.length] }} title={`${x.name}: ${x.influence}`} />)}
        </div>
        <div className="pm-forces">
          {factions.map((x, i) => (
            <div key={x.id} className="pm-force" title={x.description}>
              <span className="pm-dot" style={{ background: COLORS[i % COLORS.length] }} />
              <b>{x.name}</b><em>{Math.round((Math.max(0, x.influence) / total) * 100)}%</em>
              {x.leader && <span className="hint">ведёт: {x.leader}</span>}
              {x.ideology && <span className="pm-idea">{x.ideology}</span>}
            </div>
          ))}
        </div>
      </>}
      {Object.keys(estates).length > 0 && <>
        <div className="pm-label">Сословия</div>
        <div className="pm-estates">
          {ESTATE.filter((e) => estates[e.key]).map((e) => (
            <div key={e.key} className={`pm-estate pm-${e.key}`}><span>{e.icon}</span><b>{estates[e.key]}</b><i>{e.name}</i></div>
          ))}
        </div>
      </>}
    </section>
  )
}

// Запись мира для чтения: игрок видит страницу книги, а не поля редактора
import { useState } from 'react'
import { useStore } from '../store'
import { existsAt, resolve } from '../temporal'
import { KINDS } from '../constants'
import { formatDate } from '../calendar'
import { assetUrl } from './ui'
import { Icon } from './Icon'
import { CoatOfArms } from './Heraldry'
import { DynastyTree } from './DynastyTree'
import { SuccessionCouncilView } from './Council'
import { AdvisorsGrid } from './Advisors'
import { PowerScreens } from './PowerScreens'
import { PowerView } from './PowerView'
import { renderBody } from './prose'
import { HeroHead, Sheet } from './Sheet'
import './entry-page.css'
import { BattleButton } from './BattleReplay'

export function EntryPage({ id }: { id: string }) {
  const world = useStore((s) => s.world!)
  const date = useStore((s) => s.date)
  const select = useStore((s) => s.select)
  const setView = useStore((s) => s.setView)
  const openState = useStore((s) => s.openStateCard)
  const [hall, setHall] = useState(false)
  const e = world.entries.find((x) => x.id === id)
  if (!e) return null
  const f = resolve(e, date), meta = KINDS[e.kind], cal = world.calendar
  const go = (to: string): void => {
    const t = world.entries.find((x) => x.id === to)
    if (t) { setView(t.kind); select({ type: 'entry', id: to }) }
  }
  const year = cal.months.reduce((s, m) => s + m.days, 0)
  const age = e.kind === 'character' && e.from != null ? Math.floor(((e.to != null && e.to < date ? e.to : date) - e.from) / year) : -1
  const links = meta.links.flatMap((l) => {
    const to = f.links[l.key]
    if (!to) return []
    if (l.target === 'state') { const s = world.states.find((x) => x.id === to); return s ? [{ l: l.label, name: resolve(s, date).name, run: () => openState(to) }] : [] }
    const t = l.target === 'place' ? world.places.find((x) => x.id === to) : world.entries.find((x) => x.id === to)
    return t ? [{ l: l.label, name: resolve(t as typeof e, date).name, run: l.target === 'place' ? undefined : () => go(to) }] : []
  })
  const lands = world.states.filter((s) => existsAt(s, date) && f.tags.includes(s.base.name))
  const law = world.legislatures?.find((l) => l.entryId === id)
  const facts = meta.props.filter((p) => !p.multiline && f.props[p.key])
  const texts = meta.props.filter((p) => p.multiline && f.props[p.key])
  const near = world.entries.filter((x) => x.id !== id && Object.values(x.base.links ?? {}).includes(id)).slice(0, 40)
  // краткое описание уже стоит в шапке: во многих записях текст начинается с него слово в слово
  const lead = f.summary?.trim() ?? '', body = f.body?.trim() ?? '', headless = e.kind === 'character' && !!f.poster
  const text = lead && body.startsWith(lead) ? (headless ? body : body.slice(lead.length).trim()) : headless && lead ? `${lead}\n\n${body}` : body
  return (
    <article className={`ep ep-${e.kind}`}>
      {e.kind === 'character' && f.poster ? <HeroHead f={f} kind={lands.length ? lands.map((s) => resolve(s, date).name).join(', ') : e.to != null && e.to < date ? 'В могиле' : meta.label} /> : <header className="ep-head">
        {f.image ? <img className="ep-face" src={assetUrl(f.image)} alt="" /> : f.heraldry ? <CoatOfArms heraldry={f.heraldry} size={120} /> : null}
        <div>
          <p className="ep-kind">{meta.label}{e.to != null && e.to < date && e.kind === 'character' ? ' · в могиле' : ''}</p>
          <h1>{f.name}</h1>
          {e.kind === 'event' && <BattleButton event={id} />}
          {f.title && <p className="ep-title">{f.title}</p>}
          {f.summary && <p className="ep-lead">{f.summary}</p>}
        </div>
      </header>}
      {e.kind === 'character' && <Sheet key={id} f={f} />}
      <dl className="ep-facts">
        {e.from != null && <div><dt>{meta.fromLabel}</dt><dd>{formatDate(cal, e.from)}</dd></div>}
        {e.to != null && e.to <= date && <div><dt>{meta.toLabel}</dt><dd>{formatDate(cal, e.to)}</dd></div>}
        {age >= 0 && <div><dt>Возраст</dt><dd>{age}</dd></div>}
        {facts.map((p) => <div key={p.key}><dt>{p.label.replace(/\s*\(.*/, '')}</dt><dd>{f.props[p.key]}</dd></div>)}
        {links.map((x) => <div key={x.l}><dt>{x.l}</dt><dd>{x.run ? <button onClick={x.run}>{x.name}</button> : x.name}</dd></div>)}
        {lands.length > 0 && <div><dt>Государство</dt><dd>{lands.map((s) => <button key={s.id} onClick={() => openState(s.id)}>{resolve(s, date).name}</button>)}</dd></div>}
      </dl>
      {law && <button className="ep-hall" onClick={() => setHall(true)}><Icon name="balance" size={20} /> Войти в зал собрания</button>}
      {hall && law && <PowerView legislature={law} onClose={() => setHall(false)} />}
      {text && <div className="ep-text prose">{renderBody(text, world, go)}</div>}
      {texts.map((p) => <section key={p.key} className="ep-text prose"><h2>{p.label}</h2>{renderBody(f.props[p.key]!, world, go)}</section>)}
      <PowerScreens f={f} organ={{ name: f.name }} onOpen={go} />
      {!!f.advisors?.length && <AdvisorsGrid advisors={f.advisors} onOpen={go} />}
      {e.kind === 'dynasty' && <DynastyTree dynastyId={id} onOpen={go} />}
      {e.kind === 'dynasty' && f.council && <SuccessionCouncilView council={f.council} onOpen={go} rules={renderBody(f.council.rules, world, go)} />}
      {near.length > 0 && <section className="ep-near"><h2>Кто и что связано</h2><div>{near.map((x) => <button key={x.id} onClick={() => go(x.id)}>{x.base.name}</button>)}</div></section>}
    </article>
  )
}

// Фракция внутри страны: клан, дом, орден. Всем видно, кто это и чем держит землю; главе открыты казна, войско и знания.
import { useMemo, useState } from 'react'
import { resolve } from '../temporal'
import { useStore } from '../store'
import { domainLand, domainState, openDomain, useDomain, type Domain } from '../domain'
import { stateReport, treasuryAt } from '../econCalc'
import { fmtMarks, fmtPeople } from '../economy'
import { milAt } from '../orders'
import { PLAYER, playerHome } from '../player/full'
import { artOf } from '../player/RealmHeader'
import { themeFor } from '../player/theme'
import { ArmyView } from './Army'
import { EconomyView } from './Economy'
import { TechView } from './Tech'
import { CoatOfArms } from './Heraldry'
import { DomainMaker } from './DomainMaker'
import { Button, Modal, assetUrl } from './ui'
import './domain.css'

type Tab = 'about' | 'economy' | 'military' | 'tech'
const NAMES: Record<Tab, string> = { about: 'Обзор', economy: 'Экономика', military: 'Армия', tech: 'Технологии' }

function DomainBody({ d, page }: { d: Domain; page?: boolean }) {
  const world = useStore((s) => s.world!), date = useStore((s) => s.date), master = useStore((s) => s.masterMode)
  const own = useDomain((s) => s.own)
  const st = useMemo(() => domainState(world, d, date), [world, d, date, own])
  const theme = useMemo(() => st && themeFor(world, st, date, d.stateId), [world, st, date, d.stateId])
  const land = useMemo(() => domainLand(world, d, date), [world, d, date])
  const rep = useMemo(() => (st ? stateReport(world, st, date) : null), [world, st, date])
  const [tab, setTab] = useState<Tab>('about'), [edit, setEdit] = useState(false)
  const parent = world.states.find((s) => s.id === d.stateId)
  if (!st || !theme || !parent) return null
  const mine = own?.id === d.id, full = master || mine, ruler = PLAYER && playerHome() === d.stateId
  const mil = milAt(st.base.military, date), tech = resolve(parent, date).tech
  const tabs = (Object.keys(NAMES) as Tab[]).filter((t) => t === 'about' || (t === 'economy' ? full && st.base.econ : t === 'military' ? (full || ruler) && mil : mine && tech))
  const leader = world.entries.find((e) => e.id === d.leaderId), art = artOf(d.stateId)
  const seat = world.provinces?.find((p) => p.id === d.seat) as unknown as { name?: string; cityMapId?: string } | undefined
  const towns = land.filter((p) => (p as unknown as { settlement?: { type?: string } }).settlement?.type !== 'village').length
  const { openStateCard, openMap, select, setView } = useStore.getState()
  const toState = (): void => { openDomain(null); openStateCard(d.stateId) }
  const toLeader = (): void => { if (!leader) return; openDomain(null); openStateCard(null); select({ type: 'entry', id: leader.id }); setView('character') }
  const facts: [string, string][] = [
    ['Земля', `${d.areas.length} ${d.areas.length === 1 ? 'область' : d.areas.length < 5 ? 'области' : 'областей'}, поселений: ${land.length}`],
    ...(rep ? [['Людей', fmtPeople(rep.pop)], ['Казна', fmtMarks(treasuryAt(world, st, date))], ['За ход', (rep.net >= 0 ? '+' : '') + fmtMarks(rep.net)]] as [string, string][] : []),
    ...(mil && (full || ruler) ? [['Воинов', fmtPeople(mil.companies.reduce((s, c) => s + c.men, 0))]] as [string, string][] : [])
  ]
  return (
    <article className={`dom ${page ? 'dom-page' : ''}`} data-family={theme.family} style={theme.vars as Record<string, string>}>
      <header className="dom-head">
        {art && <img className="dom-art" src={art} alt="" />}
        <CoatOfArms heraldry={d.heraldry} size={104} />
        <div className="dom-name">
          <p>{d.kind}, <button type="button" onClick={toState}>{parent.base.name}</button></p>
          <h1>{d.name}</h1>
          {d.motto && <p className="dom-motto">{d.motto}</p>}
        </div>
        <button type="button" className="dom-leader" disabled={!leader} onClick={toLeader}>
          {leader?.base.image && <img src={assetUrl(leader.base.image)} alt="" />}
          <span><small>{d.leaderTitle}</small><b>{leader?.base.name ?? 'Главы сейчас нет'}</b></span>
        </button>
      </header>
      <dl className="dom-facts">{facts.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      {tabs.length > 1 && <div className="dom-tabs" role="tablist">{tabs.map((t) => <button key={t} type="button" role="tab" aria-selected={t === tab} onClick={() => setTab(t)}>{NAMES[t]}</button>)}</div>}
      <div className="dom-body">
        {tab === 'about' && <div className="dom-cols">
          <section>
            <h2>Кто они</h2>
            {d.about.split('\n').filter(Boolean).map((p) => <p key={p}>{p}</p>)}
            {mine && <p><button type="button" className="btn" onClick={toState}>{parent.base.name}: открыть страну, её казну и экономику</button></p>}
          </section>
          <section>
            <h2>Земля</h2>
            {seat?.name && <p>Главный город: <b>{seat.name}</b>. Городов и крепостей: {towns}, деревень: {land.length - towns}.</p>}
            <p>{d.areas.map((a) => a.name.replace(/^Херад /, '')).join(', ') || 'Своей земли нет.'}</p>
            {seat?.cityMapId && <button type="button" className="btn" onClick={() => { openDomain(null); openStateCard(null); openMap(seat.cityMapId!); setView('map') }}>Войти в {seat.name}</button>}
          </section>
          {d.can.length > 0 && <section><h2>Решает сама</h2><ul>{d.can.map((x) => <li key={x}>{x}</li>)}</ul></section>}
          {d.cannot.length > 0 && <section><h2>Только вместе со страной</h2><ul>{d.cannot.map((x) => <li key={x}>{x}</li>)}</ul></section>}
          {master && d.secret && <section><h2>Тайна (видит только мастер)</h2><p>{d.secret}</p></section>}
        </div>}
        {tab === 'economy' && <><p className="dom-note">Это книги только этой фракции. Пошлины с торговли считает страна: они в её общих книгах.</p><EconomyView st={st} /></>}
        {tab === 'military' && <ArmyView st={st} />}
        {tab === 'tech' && <><p className="dom-note">Знания общие на всю страну: {parent.base.name}.</p><TechView stateId={parent.id} name={parent.base.name} tech={tech} onChange={() => {}} /></>}
        {master && <Button icon="pen" onClick={() => setEdit(true)}>Изменить фракцию</Button>}
      </div>
      {edit && <DomainMaker stateId={d.stateId} value={d} onClose={() => setEdit(false)} />}
    </article>
  )
}

/** окно фракции поверх всего приложения */
export function DomainCard() {
  const id = useDomain((s) => s.open), d = useStore((s) => s.world?.domains?.find((x) => x.id === id))
  if (!d) return null
  return <Modal wide onClose={() => openDomain(null)}><DomainBody key={d.id} d={d} /></Modal>
}

/** «Моя фракция»: раздел игрока, который её возглавляет */
export function DomainPage() {
  const d = useDomain((s) => s.own)
  return d ? <div className="page"><DomainBody d={d} page /></div> : null
}

/** список фракций в карточке страны */
export function DomainList({ stateId }: { stateId: string }) {
  const world = useStore((s) => s.world!), master = useStore((s) => s.masterMode)
  const [add, setAdd] = useState(false)
  const list = (world.domains ?? []).filter((d) => d.stateId === stateId)
  if (!list.length && !master) return null
  return (
    <section className="dom-list">
      <h3>Фракции внутри страны</h3>
      <div>{list.map((d) => {
        const l = world.entries.find((e) => e.id === d.leaderId)
        return <button key={d.id} type="button" onClick={() => openDomain(d.id)}><CoatOfArms heraldry={d.heraldry} size={44} /><span><b>{d.name}</b><small>{l ? `${d.leaderTitle}: ${l.base.name}` : d.kind}</small></span></button>
      })}</div>
      {master && <Button icon="plus" onClick={() => setAdd(true)}>Добавить фракцию</Button>}
      {add && <DomainMaker stateId={stateId} onClose={() => setAdd(false)} />}
    </section>
  )
}

import { useState, type ReactNode } from 'react'
import { PowerMap } from '../renderer/src/components/PowerMap'
import { Soldier } from '../renderer/src/components/Designer'
import { ARM, PARTS, SLOTS, KIT, STATS, companyStats, type StateMilitary, type Company } from '../renderer/src/military'
import { milAt } from '../renderer/src/orders'
import type { StateFields, Temporal } from '../renderer/src/types'
import type { Domain } from '../renderer/src/player/unlock'
import { Portrait, City } from './media'

function prose(text?: string) {
  return text?.replace(/\[\[([^\]]+)\]\]/g, '$1').split('**').map((part, i) =>
    i % 2 ? <strong key={i}>{part}</strong> : part)
}

function at<T>(item: Temporal<T>, date: number): T {
  return [...(item.history ?? [])].sort((a, b) => a.date - b.date)
    .reduce((v, c) => c.date <= date ? { ...v, ...c.patch } : v, item.base)
}

function Workshop({ army, country }: { army: StateMilitary; country: StateFields }) {
  const [draft, setDraft] = useState(army.templates[0])
  if (!draft) return <p>Уставов нет.</p>
  const sample: Company = { id: '', name: '', race: '', region: 'plain', quality: 'common', xp: 0,
    traits: [], cmd: { name: '', trait: '' }, colors: ['#000', '#fff'], men: ARM[draft.arm]?.men ?? 120, t: draft.id }
  const { stats, cost } = companyStats(sample, draft)
  const colors = country.heraldry?.colors
  const levels: Record<string, number> = country.tech?.levels ?? {}
  const locked = (req?: Record<string, number>) => Object.entries(req ?? {}).some(([k, v]) => (levels[k] ?? 0) < v)
  return <>
    <p>Пробный устав. Изменения действуют до выхода из конструктора.</p>
    <select aria-label="Устав" value={draft.id} onChange={e => setDraft(army.templates.find(t => t.id === e.target.value)!)}>
      {army.templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
    <div className="row"><Soldier t={draft} c1={colors?.[0] ?? country.color} c2={colors?.[1] ?? '#ffdc9c'} size={118} />
      <div>{STATS.map(s => <div key={s.key}>{s.name} · {stats[s.key]}</div>)}</div>
    </div>
    <p>Содержание роты за ход · {cost.toLocaleString('ru-RU')} мар.</p>
    {SLOTS.map(s => <label key={s.key}>{s.name}
      <select value={draft.parts[s.key] ?? ''} onChange={e => setDraft({ ...draft, parts: { ...draft.parts, [s.key]: e.target.value } })}>
        <option value="">Без снаряжения</option>
        {PARTS.filter(p => p.slot === s.key && (!p.for || p.for.includes(draft.arm))).map(p =>
          <option disabled={locked(p.req)} key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>)}
    <details><summary>Снаряжение и магия</summary>{KIT.map(k => {
      const on = draft.kit.includes(k.id)
      return <label key={k.id}><input type="checkbox" checked={on} disabled={!on && locked(k.req)}
        onChange={() => setDraft({ ...draft, kit: on ? draft.kit.filter(id => id !== k.id) : [...draft.kit, k.id] })} /> {k.name}</label>
    })}</details>
    <button onClick={() => setDraft(army.templates.find(t => t.id === draft.id)!)}>Сбросить</button>
  </>
}

function Army({ army }: { army: StateMilitary }) {
  return <>
    <h3>{army.companies.reduce((n, c) => n + c.men, 0).toLocaleString('ru-RU')} бойцов</h3>
    <p>{army.law?.name}</p>
    {army.formations.map(f => <details key={f.id}>
      <summary>{f.name}</summary><p>{f.cmd?.name}</p>
      {f.children.map(id => <div key={id}>{army.formations.find(x => x.id === id)?.name}</div>)}
      {army.companies.filter(c => f.companies?.includes(c.id)).map(c =>
        <p key={c.id}>{c.name} · {c.men} чел. · {army.templates.find(t => t.id === c.t)?.name} · {c.cmd?.name}</p>)}
    </details>)}
    {!!army.navy?.squadrons?.length && <><h3>Флот</h3>{army.navy.squadrons.map(s => <p key={s.id}>{s.name}</p>)}</>}
  </>
}

// Только органы власти: сперва помеченные «Государственный орган», без повторов собраний
function organs(entries: { id: string; kind: string; name: string; summary?: string; props?: Record<string, string> }[], skip: string[]) {
  const all = entries.filter(e => e.kind === 'organization' && !skip.includes(e.name))
  const gov = all.filter(e => e.props?.type === 'Государственный орган' || /совет|суд|канцел|палат|сенат|собрани|вече|курулта|круг|синод|конклав|дума|тинг/i.test(e.name))
  return (gov.length ? gov : all).slice(0, 6).map(e => ({ id: e.id, name: e.name, summary: e.summary }))
}

export function Private({ domain, date, leader, rulerName }: { domain: Domain; date: number; leader?: ReactNode; rulerName?: string }) {
  const [tab, setTab] = useState('Власть')
  const [query, setQuery] = useState('')
  const b = at(domain.state, date)
  const army = milAt(b.military, date)
  const econ = b.econ
  const treasury = econ && (econ.journal ?? []).filter(e => e.date <= date).reduce((v, e) => v + e.amount, econ.treasury)
  const entries = domain.entries.map(e => ({ id: e.id, kind: e.kind, ...at(e, date) }))
  const match = (s: string) => s.toLowerCase().includes(query.toLowerCase())
  const tabs = ['Власть', 'Казна', 'Армия', 'Люди', 'Города', 'Тайны']
  if (army?.templates.length) tabs.push('Конструктор армии')
  const secrets = entries.filter(e => e.secret)
  return <>
    <nav>{tabs.map(t => <button key={t} aria-pressed={tab === t} onClick={() => { setTab(t); setQuery('') }}>{t}</button>)}</nav>
    <section key={tab}>
      {tab === 'Власть' && <>
        <PowerMap f={b} portrait={leader} ruler={{ name: rulerName || b.ruler }} legislatures={domain.legislatures}
          organs={organs(entries, domain.legislatures.map(l => l.name))}
          factions={domain.state.factions ?? []} onOpen={id => document.getElementById('o-' + id)?.setAttribute('open', '')} />
        <p>{prose(b.laws || b.description)}</p>
        {domain.legislatures.map(l => <details key={l.id}><summary>{l.name}</summary><p>{prose(l.description)}</p></details>)}
        {entries.filter(e => e.kind === 'organization' || e.kind === 'note').map(e =>
          <details id={'o-' + e.id} key={e.id}><summary>{e.name}</summary><p>{prose(e.summary)}</p><p>{prose(e.body)}</p></details>)}
      </>}
      {tab === 'Казна' && <>
        <h3>{treasury == null ? 'Казна' : treasury.toLocaleString('ru-RU') + ' мар.'}</h3>
        <p>{prose(b.treasury)}</p><p>{prose(b.economy)}</p>
        {econ?.journal?.filter(j => j.date <= date).map((j, i) => <p key={i}>{j.note} · {j.amount} мар.</p>)}
      </>}
      {tab === 'Армия' && (army ? <Army army={army} /> : <p>{prose(b.army || 'Нет данных о войске.')}</p>)}
      {tab === 'Конструктор армии' && army && <Workshop army={army} country={b} />}
      {(tab === 'Люди' || tab === 'Города') && <input type="search" placeholder="Поиск по названию или имени" value={query} onChange={e => setQuery(e.target.value)} />}
      {tab === 'Люди' && entries.filter(e => e.kind === 'character' && match(e.name)).map(e =>
        <div className="person" key={e.id}><Portrait id={e.id} />
          <details><summary>{e.name}</summary><p>{e.title}</p><p>{prose(e.summary)}</p><p>{prose(e.body)}</p></details>
        </div>)}
      {tab === 'Города' && <div className="towns">{[...new Map([
        ...domain.places.map(p => [p.innerMapId, p.base.name] as const),
        ...domain.provinces.map(p => [p.cityMapId, p.name] as const)
      ])].map(([id, name]) => id && match(name) && <City key={id} id={id} name={name} />)}</div>}
      {tab === 'Тайны' && <>
        <p>{prose(b.secret) || (!secrets.length && 'В сводке нет тайн.')}</p>
        {secrets.map(e => <details key={e.id}><summary>{e.name}</summary><p>{prose(e.secret)}</p></details>)}
      </>}
    </section>
  </>
}

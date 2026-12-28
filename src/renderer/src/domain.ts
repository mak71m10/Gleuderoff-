// Фракция внутри страны: клан, дом, гильдия, орден. У неё своя земля, казна, войско и облик, но живёт она по законам страны.
// Экономика и войско не дублируются: фракция считается той же экономикой и теми же ротами, что и страна, только по своей доле.
import { create } from 'zustand'
import type { AdminRegion, Heraldry, Province, StateFields, WorldData, WorldDate, WorldState } from './types'
import type { StateMilitary } from './military'
import type { EconReport } from './econCalc'
import type { Knowledge } from './techTree'
import { ownerAt } from './provinces'
import { addFixedParts } from './econCalc'

export interface Domain {
  id: string
  stateId: string
  name: string
  /** как звать: «клан», «дом», «орден», «гильдия» */
  kind: string
  motto?: string
  about: string
  leaderId?: string
  leaderTitle: string
  /** запись мира об этой фракции */
  entryId?: string
  color: string
  heraldry: Heraldry
  /** столица фракции */
  seat?: number
  areas: { id: string; name: string }[]
  /** что решает сама и что только вместе со страной */
  can: string[]
  cannot: string[]
  /** соединение войска страны, которое служит фракции (закрыто) */
  formation?: string
  /** казна и свои статьи (закрыто) */
  econ?: { treasury: number; special: { name: string; kind: 'income' | 'expense'; amount: number; text: string }[]; strengths: string[]; troubles: string[]; journal?: { date: WorldDate; amount: number; note: string }[] }
  secret?: string
}

/** то, что глава фракции получает под своим личным кодом */
export interface DomainPack {
  domain: Domain; state: WorldState; areas: AdminRegion[]
  parent: { id: string; base: Pick<StateFields, 'econ' | 'tech' | 'treasury' | 'stability'> }
  reports: Record<string, Record<number, EconReport>>
  inventions: Knowledge[]
}
export const useDomain = create<{ own: Domain | null; state: WorldState | null; open: string | null }>(() => ({ own: null, state: null, open: null }))
export const openDomain = (id: string | null): void => useDomain.setState({ open: id })

export function domainLand(w: WorldData, d: Domain, date: WorldDate): Province[] {
  const ids = new Set(d.areas.map((a) => a.id))
  return (w.provinces ?? []).filter((p) => ids.has(p.areaId) && ownerAt(p, date) === d.stateId)
}

/** роты фракции: одно соединение страны со всеми, кто в нём */
function troops(m: StateMilitary | undefined, root: string | undefined): StateMilitary | undefined {
  if (!m || !root || !m.formations.some((f) => f.id === root)) return undefined
  const by = new Map(m.formations.map((f) => [f.id, f])), forms = new Set<string>(), men = new Set<string>()
  const walk = (id: string): void => { const f = by.get(id); if (!f || forms.has(id)) return; forms.add(id); f.companies?.forEach((c) => men.add(c)); f.children?.forEach(walk) }
  walk(root)
  const companies = m.companies.filter((c) => men.has(c.id)), used = new Set(companies.map((c) => c.t))
  return { ladder: m.ladder, law: m.law, templates: m.templates.filter((t) => used.has(t.id)), companies, formations: m.formations.filter((f) => forms.has(f.id)), roots: [root] }
}

/** фракция в виде страны: её понимают все вкладки, что умеют показывать страну */
export function domainState(w: WorldData, d: Domain, date: WorldDate): WorldState | null {
  const own = useDomain.getState()
  if (own.own?.id === d.id && own.state) return own.state
  const st = w.states.find((s) => s.id === d.stateId)
  if (!st) return null
  const e = st.base.econ, ruler = w.entries.find((x) => x.id === d.leaderId)
  return {
    id: d.id, from: st.from, to: st.to, history: [], factions: [], part: domainLand(w, d, date).map((p) => p.id),
    base: {
      ...st.base, name: d.name, fullName: d.name, motto: d.motto ?? '', color: d.color, heraldry: d.heraldry, flag: undefined, ruler: ruler?.base.name ?? '', rulerId: d.leaderId, rulerTitle: d.leaderTitle,
      description: d.about, secret: undefined, customFields: [], army: '', navy: '', treasury: '', dynastyId: d.entryId,
      econ: e && d.econ && { coin: e.coin, estates: e.estates, threshold: e.threshold, taxes: e.taxes, debts: [], history: [], ...d.econ },
      military: troops(st.base.military, d.formation)
    }
  } as unknown as WorldState
}

/** глава фракции вошёл под своим кодом: его дела ложатся поверх общего мира */
export function enterDomain(w: WorldData, p: DomainPack): WorldData {
  addFixedParts(p.reports)
  useDomain.setState({ own: p.domain, state: p.state })
  return withDomain(w, p)
}

/** открыть главе фракции её дела и хозяйство страны, в которой она живёт */
export function withDomain(w: WorldData, p: DomainPack): WorldData {
  const ids = new Set(p.areas.map((a) => a.id))
  return {
    ...w,
    domains: [...(w.domains ?? []).filter((d) => d.id !== p.domain.id), p.domain],
    states: w.states.map((s) => (s.id === p.parent.id ? { ...s, base: { ...s.base, ...p.parent.base } } : s)),
    adminRegions: [...(w.adminRegions ?? []).filter((a) => !ids.has(a.id)), ...p.areas],
    ...(w.techTree ? { techTree: { ...w.techTree, nodes: [...w.techTree.nodes, ...p.inventions.filter((n) => !w.techTree!.nodes.some((x) => x.id === n.id))] } } : {})
  }
}

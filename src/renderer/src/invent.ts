// Изобретения: игрок придумывает новое, вердикт прививает его к подходящей ветви, и древо растёт в эту сторону.
// Новое знание ложится в world.techTree.nodes с полем graft (к чему привито). На нём тоже можно изобретать: так вырастает целая ветвь.
// Правила одни и те же для любой выдумки: опора, ступень, новизна, шанс, цена, срок, польза, распространение.
import type { Good } from './economy'
import { GOOD } from './economy'
import { SPROUTS, growTree, landsOf, settled, studyCost, studyDays } from './techGrowth'
import type { Attainment, Knowledge } from './techTree'
import type { WorldData, WorldState } from './types'

export type Reach = 'near' | 'step' | 'leap'
export const REACH: Record<Reach, { name: string; tier: number; cost: number; time: number; chance: number }> = {
  near: { name: 'улучшение известного', tier: 0, cost: 1.2, time: 1, chance: 80 },
  step: { name: 'следующий шаг', tier: 1, cost: 1.6, time: 1.4, chance: 55 },
  leap: { name: 'прыжок через ступень', tier: 2, cost: 3, time: 2.2, chance: 25 }
}
/** польза в числах: выпуск товара, содержание войска или довольство; предел растёт со ступенью */
export interface Boon { kind: 'good' | 'army' | 'content'; good?: Good; pct: number }
export const boonLimit = (tier: number, kind: Boon['kind'] = 'good'): number => kind === 'content' ? 1 + Math.floor(tier / 2) : kind === 'army' ? 2 + tier : 3 + tier * 2
export const boonText = (b: Boon): string => b.kind === 'good' ? `выпуск: ${GOOD[b.good!].name.toLowerCase()} +${b.pct} %` : b.kind === 'army' ? `содержание войска −${b.pct} %` : `довольство +${b.pct}`

export interface Idea { name: string; what: string; from: string[]; reach?: Reach; gives?: string[]; boon?: Boon; money?: number; helper?: string }
export interface Trial { ok: boolean; why: string[]; parents: Knowledge[]; tier: number; cost: number; days: number; chance: number; reasons: [string, number][]; like?: Knowledge }

const LAST = 5
const stems = (t: string): Set<string> => new Set((t.toLowerCase().match(/[а-яё]{4,}/g) ?? []).map((x) => x.slice(0, 5)))
const near = (a: string, b: string): number => { const x = stems(a), y = stems(b); let n = 0; for (const k of x) if (y.has(k)) n++; return n / Math.max(1, Math.min(x.size, y.size)) * (Math.min(x.size, y.size) > 1 ? 1 : 0.6) }

export const allKnowledge = (w: WorldData): Knowledge[] => [...(w.techTree?.nodes ?? []), ...SPROUTS]
const treeOf = (w: WorldData, st: WorldState, date: number) => growTree(st.id, (st.base.tech?.levels ?? {}) as Record<string, number>, st.base.tech?.tree ?? {}, landsOf(w, st.id, date), date).tree
const knows = (a?: Attainment): boolean => a?.s === 'знают' || a?.s === 'тайна'

/** Разбор идеи: можно ли, сколько стоит, каков шанс. Мир не меняет. */
export function weigh(w: WorldData, st: WorldState, idea: Idea, date: number): Trial {
  const nodes = allKnowledge(w), tree = treeOf(w, st, date), why: string[] = []
  const parents = idea.from.map((k) => nodes.find((n) => n.id === k || n.name.toLowerCase() === k.toLowerCase())).filter((n): n is Knowledge => !!n)
  if (!parents.length) why.push('Не на что опереться: назовите знание, из которого это выросло.')
  if (parents.length < idea.from.length) why.push('Часть опор в древе не нашлась.')
  for (const p of parents) if (!knows(tree[p.id])) why.push(`Сначала нужно освоить: «${p.name}».`)
  const R = REACH[idea.reach ?? 'step'], base = Math.max(0, ...parents.map((p) => p.tier)), tier = base + R.tier
  if (tier > LAST) why.push('Мысль обгоняет век: таких ступеней мир ещё не знает. Разбейте её на шаги поменьше.')
  // новизна: то, что уже есть в древе, изучают, а не изобретают
  const like = nodes.filter((n) => !parents.includes(n)).map((n) => ({ n, k: near(idea.name, n.name) })).sort((a, b) => b.k - a.k)[0]
  if (like && like.k >= 0.99) why.push(knows(tree[like.n.id]) ? `Это уже умеют: «${like.n.name}».` : like.n.tier <= LAST ? `Такое знание в древе уже есть: «${like.n.name}». Его изучают, а не изобретают.` : 'Время этой мысли ещё не пришло.')
  if (idea.boon) { const top = boonLimit(tier, idea.boon.kind); if (!(idea.boon.pct > 0 && idea.boon.pct <= top)) why.push(`Польза великовата: на ступени ${tier} не больше ${top}.`); if (idea.boon.kind === 'good' && !GOOD[idea.boon.good!]) why.push('Нет такого товара.') }
  const reasons: [string, number][] = [[R.name, R.chance]]
  const line = parents[0]?.line, level = line ? ((st.base.tech?.levels ?? {}) as Record<string, number>)[line] ?? base : 0
  if (level !== tier) reasons.push([level > tier ? 'страна сильна в этом деле' : 'дело стране внове', Math.max(-20, Math.min(10, (level - tier) * 8))])
  if (parents.length > 1) reasons.push(['сошлись знания из разных дел', Math.min(10, (parents.length - 1) * 5)])
  if (idea.helper) reasons.push([`ведёт ${idea.helper}`, 8])
  const kin = nodes.filter((n) => n.graft && parents.some((p) => p.id === n.graft || p.graft === n.graft) && knows(tree[n.id])).length
  if (kin) reasons.push(['своя школа в этом деле', Math.min(12, kin * 4)])
  const probe = { tier: Math.min(LAST, tier) } as Knowledge, cost = Math.round(studyCost(probe) * R.cost / 10) * 10, days = Math.round(studyDays(probe) * R.time / 10) * 10
  if (idea.money && idea.money > cost) reasons.push(['денег не жалеют', Math.min(15, Math.round((idea.money / cost - 1) * 15))])
  const chance = Math.max(5, Math.min(95, reasons.reduce((s, x) => s + x[1], 0)))
  return { ok: !why.length, why, parents, tier, cost: Math.max(cost, idea.money ?? 0), days, chance, reasons, like: like?.k >= 0.6 ? like.n : undefined }
}

export type Outcome = 'удача' | 'частично' | 'провал'
export const outcomeOf = (roll: number, chance: number): Outcome => (roll <= chance ? 'удача' : roll <= chance + 25 ? 'частично' : 'провал')

/** Прививает изобретение: узел в мире и «осваивают» у страны. Возвращает узел; провал узла не даёт. */
export function graft(w: WorldData, st: WorldState, idea: Idea, t: Trial, out: Outcome, date: number, year: number): Knowledge | null {
  if (out === 'провал' || !w.techTree || !st.base.tech) return null
  const root = t.parents[0]
  let n = 1
  while (w.techTree.nodes.some((x) => x.id === `inv-${n}`)) n++
  const boon = idea.boon && (out === 'частично' ? { ...idea.boon, pct: Math.max(1, Math.round(idea.boon.pct / 2)) } : idea.boon)
  const node: Knowledge = {
    id: `inv-${n}`, line: root.line, kind: root.kind === 'resource' ? 'tech' : root.kind, tier: t.tier, name: idea.name.trim().slice(0, 80), what: idea.what.trim().slice(0, 600),
    gives: [...(idea.gives ?? []), ...(boon ? [boonText(boon)] : [])], needs: t.parents.map((p, i) => ({ id: p.id, why: i ? 'без этого не сошлось бы' : 'отсюда выросла новая ветвь' })),
    year, where: st.base.name, only: [st.id], graft: root.id, ...(boon ? { boon } : {})
  }
  w.techTree.nodes.push(node)
  st.base.tech.tree = { ...(st.base.tech.tree ?? {}), [node.id]: { s: 'осваивают', since: year, until: date + Math.round(t.days * (out === 'частично' ? 1.6 : 1)), who: idea.helper, how: `Изобретено в стране: ${st.base.name}.` } }
  return node
}

/** передать знание другой стране: слышали → осваивают (по договору, через мастеров, кражу) */
export function spread(st: WorldState, node: Knowledge, date: number, year: number, how: string, learn: boolean): void {
  if (!st.base.tech) return
  if (node.only && !node.only.includes(st.id)) node.only.push(st.id)
  st.base.tech.tree = { ...(st.base.tech.tree ?? {}), [node.id]: learn ? { s: 'осваивают', since: year, until: date + Math.round(studyDays(node) * 0.7), how } : { s: 'слышали', since: year, how } }
}

/** сложенная польза освоенных изобретений страны на дату */
export function boonsOf(w: WorldData, st: WorldState, date: number): { goods: Partial<Record<Good, number>>; army: number; content: number } {
  const r = { goods: {} as Partial<Record<Good, number>>, army: 1, content: 0 }
  const tree = st.base.tech?.tree
  if (tree) for (const n of w.techTree?.nodes ?? []) {
    const a = n.boon && tree[n.id]
    if (!a || !knows(settled(a, date))) continue
    if (n.boon!.kind === 'good') r.goods[n.boon!.good!] = Math.min(0.5, (r.goods[n.boon!.good!] ?? 0) + n.boon!.pct / 100)
    else if (n.boon!.kind === 'army') r.army = Math.max(0.75, r.army - n.boon!.pct / 100)
    else r.content = Math.min(12, r.content + n.boon!.pct)
  }
  return r
}

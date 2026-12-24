// Изобретения: игрок придумывает новое, вердикт прививает его к подходящей ветви, и древо растёт в эту сторону.
// Новое знание ложится в world.techTree.nodes с полем graft (к чему привито). На нём тоже можно изобретать: так вырастает целая ветвь.
// Рамок нет: слабая опора, смелый прыжок или большая польза не запрещают выдумку, а делают путь труднее (notes).
// Цена, срок и шанс здесь только ориентир: мастер ставит свои (cost, days, chance) по стране и замыслу.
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
/** польза в числах: выпуск товара, содержание войска или довольство; boonLimit — обычная величина на ступени, не потолок */
export interface Boon { kind: 'good' | 'army' | 'content'; good?: Good; pct: number }
export const boonLimit = (tier: number, kind: Boon['kind'] = 'good'): number => kind === 'content' ? 1 + Math.floor(tier / 2) : kind === 'army' ? 2 + tier : 3 + tier * 2
export const boonText = (b: Boon): string => b.kind === 'good' ? `выпуск: ${GOOD[b.good!].name.toLowerCase()} +${b.pct} %` : b.kind === 'army' ? `содержание войска −${b.pct} %` : `довольство +${b.pct}`

export interface Idea { name: string; what: string; from: string[]; reach?: Reach; gives?: string[]; boon?: Boon; money?: number; helper?: string; cost?: number; days?: number; chance?: number }
export interface Trial { ok: boolean; why: string[]; /** чем труден путь: не запрет */ notes: string[]; parents: Knowledge[]; tier: number; cost: number; days: number; chance: number; reasons: [string, number][]; like?: Knowledge }

const LAST = 5
const stems = (t: string): Set<string> => new Set((t.toLowerCase().match(/[а-яё]{4,}/g) ?? []).map((x) => x.slice(0, 5)))
const near = (a: string, b: string): number => { const x = stems(a), y = stems(b); let n = 0; for (const k of x) if (y.has(k)) n++; return n / Math.max(1, Math.min(x.size, y.size)) * (Math.min(x.size, y.size) > 1 ? 1 : 0.6) }

export const allKnowledge = (w: WorldData): Knowledge[] => [...(w.techTree?.nodes ?? []), ...SPROUTS]
const treeOf = (w: WorldData, st: WorldState, date: number) => growTree(st.id, (st.base.tech?.levels ?? {}) as Record<string, number>, st.base.tech?.tree ?? {}, landsOf(w, st.id, date), date).tree
const knows = (a?: Attainment): boolean => a?.s === 'знают' || a?.s === 'тайна'

/** Разбор идеи: можно ли, сколько стоит, каков шанс. Мир не меняет. */
export function weigh(w: WorldData, st: WorldState, idea: Idea, date: number): Trial {
  const nodes = allKnowledge(w), tree = treeOf(w, st, date), why: string[] = [], notes: string[] = [], hard: [string, number][] = []
  const parents = idea.from.map((k) => nodes.find((n) => n.id === k || n.name.toLowerCase() === k.toLowerCase())).filter((n): n is Knowledge => !!n)
  if (!parents.length) { // опору не назвали: берём самое близкое по смыслу из того, что страна умеет
    const text = `${idea.from.join(' ')} ${idea.name} ${idea.what}`, root = nodes.filter((n) => knows(tree[n.id])).map((n) => ({ n, k: near(text, `${n.name} ${n.what}`) })).sort((a, b) => b.k - a.k)[0]?.n
    if (root) { parents.push(root); notes.push(`Опора не названа. Ближе всего у страны «${root.name}».`); hard.push(['мысль без опоры', -10]) } else why.push('Не на что опереться: страна пока ничего не умеет.')
  } else if (parents.length < idea.from.length) notes.push('Часть опор в древе не нашлась.')
  const raw = parents.filter((p) => !knows(tree[p.id]))
  if (raw.length) { notes.push(`Ещё не освоено: ${raw.map((p) => `«${p.name}»`).join(', ')}. Придётся доходить своим умом.`); hard.push(['опора ещё не освоена', -Math.min(30, raw.length * 15)]) }
  const R = REACH[idea.reach ?? 'step'], base = Math.max(0, ...parents.map((p) => p.tier)), tier = Math.min(LAST, base + R.tier)
  if (base + R.tier > LAST) { notes.push('Мысль обгоняет век. Легче идти к ней шагами поменьше.'); hard.push(['мысль обгоняет век', -15]) }
  // новизна: то, что уже есть в древе, изучают, а не изобретают
  const like = nodes.filter((n) => !parents.includes(n)).map((n) => ({ n, k: near(idea.name, n.name) })).sort((a, b) => b.k - a.k)[0]
  if (like && like.k >= 0.99) { if (knows(tree[like.n.id])) why.push(`Это уже умеют: «${like.n.name}». Расскажите, чем ваше отличается.`); else notes.push('Похожее где-то уже делают. Страна дойдёт до этого своей дорогой.') }
  if (idea.boon) { const top = boonLimit(tier, idea.boon.kind); if (!(idea.boon.pct > 0)) why.push('Польза должна быть больше нуля.'); else if (idea.boon.pct > top) { notes.push(`Польза необычно велика: чаще на этой ступени выходит до ${top}.`); hard.push(['замах на большую пользу', -Math.min(25, Math.ceil((idea.boon.pct / top - 1) * 10))]) } if (idea.boon.kind === 'good' && !GOOD[idea.boon.good!]) why.push('Нет такого товара.') }
  const reasons: [string, number][] = [[R.name, R.chance], ...hard]
  const line = parents[0]?.line, level = line ? ((st.base.tech?.levels ?? {}) as Record<string, number>)[line] ?? base : 0
  if (level !== tier) reasons.push([level > tier ? 'страна сильна в этом деле' : 'дело стране внове', Math.max(-20, Math.min(10, (level - tier) * 8))])
  if (parents.length > 1) reasons.push(['сошлись знания из разных дел', Math.min(10, (parents.length - 1) * 5)])
  if (idea.helper) reasons.push([`ведёт ${idea.helper}`, 8])
  const kin = nodes.filter((n) => n.graft && parents.some((p) => p.id === n.graft || p.graft === n.graft) && knows(tree[n.id])).length
  if (kin) reasons.push(['своя школа в этом деле', Math.min(12, kin * 4)])
  const probe = { tier: Math.min(LAST, tier) } as Knowledge, cost = Math.round(studyCost(probe) * R.cost / 10) * 10, days = Math.round(studyDays(probe) * R.time * (1 + raw.length * 0.3) / 10) * 10
  if (idea.money && idea.money > cost) reasons.push(['денег не жалеют', Math.min(15, Math.round((idea.money / cost - 1) * 15))])
  const chance = idea.chance != null ? Math.max(1, Math.min(100, idea.chance)) : Math.max(5, Math.min(95, reasons.reduce((s, x) => s + x[1], 0)))
  return { ok: !why.length, why, notes, parents, tier, cost: idea.cost ?? Math.max(cost, idea.money ?? 0), days: idea.days ?? days, chance, reasons, like: like?.k >= 0.6 ? like.n : undefined }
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

import type { WorldData } from '../types'
import { existsAt, resolve } from '../temporal'
import { populationFor, type Race } from '../city3dRaces'
import { folkFits } from '../city3d/folkShape'
import { wardrobe } from '../city3d/wardrobe'
import type { Battle } from './catalog'
import type { Place } from './place'
import type { Arm, Kind } from './soldiers'
import { noise, tints, type Unit } from './script'

/** Кто стоит в строю: народ и одежда берутся у стороны боя, оружие из её войска */
export const SOLDIERS = 5, FOLK = 7
const arm = (id = ''): Arm => /gun|arqu|musk|blunder|rocket/.test(id) ? 'gun' : /bow/.test(id) ? 'bow' : /pike|spear|lance|javelin/.test(id) ? 'spear' : /halberd|glaive|scythe/.test(id) ? 'pole' : /axe|mace|flail|club/.test(id) ? 'axe' : id ? 'sword' : 'spear'

export interface Stand { state: string; culture: string; gov?: string; population?: string }
export function sideOf(world: WorldData, b: Battle, i: number, city?: Stand): Stand {
  const name = b.sides[i].name
  const s = world.states.find((q) => existsAt(q, b.date) && name && (resolve(q, b.date).name === name || resolve(q, b.date).name.endsWith(' ' + name)))
  if (!s) return city ?? { state: '', culture: 'imperial' }
  const f = resolve(s, b.date), home = world.provinces?.find((p) => p.state === s.id)
  return { state: f.name, culture: home?.culture ?? 'imperial', gov: f.government, population: f.population }
}

export function kindsOf(b: Battle, place: Place, sides: [Stand, Stand]): Kind[] {
  const S = place.plan.scene!, seed = [...b.id].reduce((n, c) => (n * 33 + c.charCodeAt(0)) >>> 0, 5)
  const out: Kind[] = []
  const people = (q: Stand): Race[] => {
    const orda = /^Орда|орк/i.test(q.state)
    const list = populationFor({ population: q.population, state: q.state, culture: q.culture, style: orda ? 'orda' : place.real ? S.style : 'empire', forest: S.forest, hills: !!S.hills, rocky: !!S.rocky, water: false, buildings: 400 }).map((r) => r.race)
      .filter((race) => folkFits({ race, high: false } as Parameters<typeof folkFits>[0]) && race.h > 0.8)
    return list.length ? list : [{ ...populationFor({ state: '', culture: 'imperial', style: 'empire', forest: 0, hills: false, rocky: false, water: false, buildings: 400 })[0].race }]
  }
  const pick = <V>(a: V[], n: number): V => a[Math.floor(noise(n + (seed % 997)) * a.length)]
  sides.forEach((q, side) => {
    const s = b.sides[side], races = people(q), dress = wardrobe(q.state, S.style), main = arm(s.weapon), cloth = tints(b)[side], trim = s.heraldry?.colors.find((c) => c.toLowerCase() !== cloth.toLowerCase()) ?? '#d8c08a'
    for (let i = 0; i < SOLDIERS; i++) {
      const race = races[i < 3 ? 0 : Math.min(races.length - 1, i - 2)]
      const look = dress({ race, role: 'guard', skin: pick(race.skin, i * 7 + side), hair: pick(race.hair, i * 11 + side), cloth, legs: i % 2 ? '#4a3a2c' : '#3a3f45', skirt: null, seed: Math.floor(noise(seed % 991 + i * 13 + side * 71) * 1e9) })
      const a: Arm = i === 4 ? (main === 'gun' || b.date > 455000 && main !== 'bow' ? 'gun' : 'bow') : i === 3 ? 'sword' : i === 2 && main === 'spear' ? 'axe' : main === 'bow' || main === 'gun' ? (i ? main : 'spear') : main
      out.push({ look: { ...look, cloth, skirt: look.skirt ? cloth : null, sash: cloth, trim, high: false, calling: 'стражник' }, arm: a, shield: !s.shield || s.shield === 'noshield' || s.shield === 'wards' ? 'round' : s.shield, color: cloth, trim })
    }
    for (let i = 0; i < FOLK; i++) {
      const race = races[Math.min(races.length - 1, i < 4 ? 0 : i - 3)], role = i % 2 ? 'woman' as const : 'man' as const, cl = ['#8a7150', '#566b4c', '#8f5340', '#47607a', '#a88f5e', '#6f4450', '#5d5348'][(i + side * 3) % 7]
      const base = dress({ race, role, skin: pick(race.skin, i * 3 + 20), hair: pick(race.hair, i * 9 + 21), cloth: cl, legs: '#4a3f34', skirt: role === 'woman' ? cl : null, seed: Math.floor(noise(seed % 983 + i * 29 + side * 91) * 1e9) })
      const calling = (role === 'woman' ? ['крестьянка', 'ремесленница'] : ['крестьянин', 'ремесленник'])[i >> 1 & 1] as typeof base.calling
      out.push({ look: { ...base, cloth: cl, skirt: role === 'woman' ? cl : null, calling, high: false }, arm: b.kind === 'strike' && i === 2 ? 'tool' : 'none', shield: '', color: cl, trim: '#c9b48a' })
    }
  })
  return out
}

/** Стрелки стоят там, где в сценарии вылетают стрелы */
export const variantOf = (u: Unit, quiet: boolean, duel = false): number => {
  const r = Math.floor(noise(u.index + 57) * 100)
  if (u.civilian) return u.side * (SOLDIERS + FOLK) + SOLDIERS + (r % FOLK)
  if (duel && u.file < 9) return u.side * (SOLDIERS + FOLK) + 3
  return u.side * (SOLDIERS + FOLK) + (!quiet && u.file === 0 && u.index % 400 % 3 === 0 ? 4 : r < 42 ? 0 : r < 70 ? 1 : r < 86 ? 2 : 3)
}

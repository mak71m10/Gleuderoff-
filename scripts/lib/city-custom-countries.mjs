// Конфиги городов 5 стран волны А и 8 старых стран Лоры (участок Gemini, без правки scripts/lore/*).
import { existsSync, readFileSync } from 'node:fs'
import { slugOf } from '../lore/cities-auto.mjs'
import { growFor, loadGrowMaps } from '../lore/city-grow.mjs'
import * as dc from './city-darkchurch.mjs'
import * as et from './city-easttower.mjs'
import * as od from './city-ondar.mjs'
import * as pi from './city-pirates.mjs'
import * as pn from './city-wasteland.mjs'
import * as jk from './city-jaka.mjs'
import * as yt from './city-yatagan.mjs'
import * as nk from './city-noksvord.mjs'
import * as ord from './city-orda.mjs'
import * as oz from './city-odzukava.mjs'
import * as vk from './city-veka.mjs'
import * as dz from './city-dzan.mjs'
import * as krostford from './city-krostford.mjs'
import * as noronado from './city-noronado.mjs'
import { LORA8_STYLES, patchLora8 } from './city-lora8.mjs'

import { ofir, grotta } from './city-ofir-grotta.mjs'
import { orcCamps } from './city-orc-camps.mjs'
import { riflerder, nezeria } from './city-riflerder-nezeria.mjs'
import { campFor, landmarks as uglukLandmarks } from '../city-ugluk-plan.mjs'
import { uglukNames } from '../../src/renderer/src/city3d/ugluk.ts'

const ugluk = {
  STATE: 'Углук',
  preserveMapId: true,
  specFor(p) {
    const camp = campFor(p.id)
    if (!camp) return null
    return {
      custom: 'city-ugluk-plan.mjs', style: camp.style, gen: { walls: 0, citadel: 0 },
      ruins: p.settlement.type === 'ruins', land: '#a29a76',
      forest: p.settlement.type === 'ruins' ? 0.018 : 0.06,
      roof: ['#9a7359', '#836e5c', '#9c875f', '#696d58', '#8e6253'],
      landmarks: camp.sites.map(([key]) => [uglukNames[key], 'landmark', 'center', uglukLandmarks[key]]),
    }
  },
}
const WAVE_A = [dc, et, od, pi, pn, jk, yt, nk, ord, oz, vk, dz, krostford, noronado, ofir, grotta, ...orcCamps, riflerder, nezeria, ugluk]
export const customStates = new Set(WAVE_A.map(mod => mod.STATE))
const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)

let cachedMaps = null
async function getMaps(world) {
  if (!cachedMaps) {
    const wm = world.maps.find((m) => m.kind === 'world')
    cachedMaps = await loadGrowMaps(wm.width)
  }
  return cachedMaps
}

/** Добавляет поселения волны А и обновляет стили/особенности 8 стран Лоры в общем списке CITIES */
export async function applyCustomCountries(world, CITIES, ORGANIC) {
  const stateById = new Map(world.states.map((s) => [s.id, s]))
  const stateByName = new Map(world.states.map((s) => [s.base.name, s]))
  const provByName = new Map()
  for (const p of world.provinces) {
    if (!provByName.has(p.name)) provByName.set(p.name, [])
    provByName.get(p.name).push(p)
  }

  // 1. Обновление 8 старых стран Лоры
  for (const c of CITIES) {
    if (c.ruins || !c.state || !LORA8_STYLES[c.state]) continue
    const ps = provByName.get(c.province ?? c.name) ?? []
    const st = stateByName.get(c.state)
    const p = (st && ps.find((x) => x.state === st.id)) ?? ps[0] ?? null
    patchLora8(c, p, world)
  }

  // 2. Поселения волны А + 4 страны текущей волны
  const usedSlugs = new Set(CITIES.map((c) => c.slug))
  const ownerIdOf = (slug) => {
    const src = `source-maps/cities/${slug}.json`
    if (!existsSync(src)) return null
    try {
      const m = readFileSync(src, 'utf8').slice(0, 400).match(/"provId":(\d+)/)
      return m ? Number(m[1]) : null
    } catch {
      return null
    }
  }
  const nextSlug = (p) => {
    if (p.cityMapId) {
      const s = p.cityMapId.replace(/^map-city-/, '')
      usedSlugs.add(s)
      return s
    }
    const base = slugOf(p.name)
    let slug = base
    let n = 2
    while (
      usedSlugs.has(slug) ||
      (existsSync(`resources/default-world/maps/cities/${slug}.plan.json`) && ownerIdOf(slug) !== p.id)
    ) {
      slug = `${base}${n++}`
    }
    usedSlugs.add(slug)
    return slug
  }

  let maps = null
  for (const mod of WAVE_A) {
    const st = stateByName.get(mod.STATE)
    if (!st) continue
    const capId = st.base?.capitalId
    const capPlace = capId ? world.places.find((pl) => pl.id === capId) : null
    const provs = world.provinces.filter((p) => p.state === st.id && p.settlement)

    // Если какая-то столица/город уже попал в autoCities (Фианндил, Пепила, Гхашаор) — обновляем на месте
    let capProvId = null
    if (capPlace && provs.length) {
      let best = null, bd = 1e18
      for (const p of provs) {
        const d = Math.hypot(p.settlement.x - capPlace.x, p.settlement.y - capPlace.y)
        if (d < bd) { bd = d; best = p }
      }
      if (best && bd < 30) capProvId = best.id
    }

    for (const p of provs) {
      if (!maps) maps = await getMaps(world)
      const isCap = p.id === capProvId
      const existingIdx = CITIES.findIndex(
        (c) =>
          (p.cityMapId && `map-city-${c.slug}` === p.cityMapId) ||
          (c.state === mod.STATE && c.province === p.name)
      )
      const slug = mod.preserveMapId && p.cityMapId ? p.cityMapId.replace(/^map-city-/, '')
        : existingIdx >= 0 ? CITIES[existingIdx].slug : nextSlug(p)
      usedSlugs.add(slug)

      const { grow: autoGrow, why } = growFor(
        maps,
        { x: isCap && capPlace ? capPlace.x : p.settlement.x, y: isCap && capPlace ? capPlace.y : p.settlement.y, type: p.settlement.type },
        { capital: isCap, text: p.description, terrain: p.terrain, coastal: p.coastal, seed: hash(slug) }
      )

      const spec = mod.specFor(p, autoGrow, {
        slug,
        capital: isCap,
        place: isCap ? capPlace : null,
        why,
        world,
      })
      if (!spec) continue

      const g = spec.grow ?? autoGrow
      const hasWalls = g.walls !== 0 && g.type !== 'village' && g.type !== 'shrine'
      const defaultGen = {
        walls: g.walls ?? (hasWalls ? 1 : 0),
        citadel: g.type === 'castle' || g.type === 'shrine' ? 1 : 0,
        coast: g.type === 'port' || g.layout === 'fishing' || p.coastal ? 1 : 0,
        river: g.type === 'river' ? 1 : 0,
        plaza: 1,
        temple: p.settlement?.type === 'temple' ? 1 : 0,
      }
      const entry = {
        slug,
        provId: p.id,
        name: spec.name ?? p.name,
        province: p.name,
        state: mod.STATE,
        auto: true,
        custom: spec.custom ?? 'city-organic.mjs',
        style: spec.style ?? mod.STYLE,
        forest: spec.forest ?? 0.08,
        ...(spec.ruins ? { ruins: true } : {}),
        ...(spec.subtitle ? { subtitle: spec.subtitle } : {}),
        ...(spec.hills ? { hills: true } : {}),
        ...(spec.rocky ? { rocky: true } : {}),
        ...(spec.citadelName ? { citadelName: spec.citadelName } : {}),
        ...(spec.roof ? { roof: spec.roof } : {}),
        ...(spec.land ? { land: spec.land } : {}),
        ...(spec.place ? { place: spec.place } : isCap && capPlace ? { place: capPlace.id } : {}),
        gen: spec.gen ?? defaultGen,
        grow: g,
        districts: spec.districts ?? [],
        landmarks: spec.landmarks ?? [],
        ...(spec.px ? { px: spec.px } : {}),
      }

      if (ORGANIC && ORGANIC[slug]) delete ORGANIC[slug]
      if (existingIdx >= 0) CITIES[existingIdx] = entry
      else CITIES.push(entry)
    }
  }
}

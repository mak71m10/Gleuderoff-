// Армии 19 стран без войск и догон людей в тонких странах (Каяя, Обливиум, Ла Роше, Рейх). Шаг конвейера перед books.
// Идемпотентен: армии и люди заменяются по id. Данные — scripts/lore/ar-armies.mjs и ar-people.mjs.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ARMIES } from './lore/ar-armies.mjs'
import { COUNTRIES } from './lore/ar-people.mjs'

const worldFile = new URL('../resources/default-world/world.json', import.meta.url)
/** версия мира: 101 — «Тайные земли»; 102 — армии и тонкие страны */
export const VERSION = 102
const STEP_DAYS = 3 // сколько дней между остановками

const replaceById = (old, next) => {
  const ids = new Set(next.map((row) => row.id))
  return [...(old ?? []).filter((row) => !ids.has(row.id)), ...next]
}

export function applyArmiesDetail(world) {
  const yearDays = world.calendar.months.reduce((sum, month) => sum + month.days, 0)
  const Y = (year) => Math.round((year - 1) * yearDays)
  const images = new Map(world.entries.map((entry) => [entry.id, entry.base.image]))

  // ---------- люди ----------
  const entries = []
  for (const country of COUNTRIES) {
    for (const [key, name, gender, born, race, title, text, secret, residence, kin] of country.people) {
      const id = `lore-${country.prefix}-${key}`
      const portrait = `portraits/${country.prefix}-${key}.webp`
      const image = images.get(id) || (existsSync(new URL('../resources/default-world/' + portrait, import.meta.url)) ? portrait : '')
      const links = Object.fromEntries(Object.entries(kin).map(([relation, target]) => [relation, 'lore-' + target]))
      if (country.prefix === 'obl' && race.includes('монах')) links.dynasty = 'lore-obl-order'
      entries.push({
        id, kind: 'character', from: Y(born), to: null, history: [],
        base: {
          name, image, title, summary: text.split(/(?<=[.!?])\s/)[0], body: text, tags: [country.tag],
          props: { race, gender, occupation: title, residence }, links, ...(secret ? { secret } : {}),
        },
      })
    }
  }
  world.entries = replaceById(world.entries, entries)
  const entryIds = new Set(world.entries.map((entry) => entry.id))

  // ---------- армии ----------
  const provinces = new Map(world.provinces.map((province) => [province.id, province]))
  const armies = ARMIES.map(([key, stateId, name, commander, stops, year]) => {
    const state = world.states.find((item) => item.id === stateId)
    if (!state) throw new Error(`${key}: нет страны ${stateId}`)
    if (!entryIds.has(commander)) throw new Error(`${key}: нет командира ${commander}`)
    const color = state.base.color?.toLowerCase() === '#ffffff' ? '#d9d2b0' : state.base.color // белые церковные земли на карте не видны
    return {
      id: `lore-army-ar-${key}`, name, stateId, mapId: 'world', color,
      waypoints: stops.map((pid, index) => {
        const province = provinces.get(pid)
        if (!province?.settlement) throw new Error(`${key}: нет поселения ${pid}`)
        return { x: province.settlement.x, y: province.settlement.y, date: Y(year) + STEP_DAYS * index }
      }),
    }
  })
  world.armies = replaceById(world.armies, armies)
  world.version = Math.max(world.version ?? 1, VERSION)
  return { entries: entries.length, armies: armies.length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const world = JSON.parse(readFileSync(worldFile, 'utf8'))
  const result = applyArmiesDetail(world)
  writeFileSync(worldFile, JSON.stringify(world))
  console.log('Армии и тонкие страны:', result)
}

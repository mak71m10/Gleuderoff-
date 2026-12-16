// Шаг после world-fixes и до strip-draft. Регистрирует уже готовые карты без запуска Electron.
// node scripts/city-new-13.mjs --check     — только проверка, без записи
// node scripts/city-new-13.mjs --generate [slug ...] — только планы и WebP
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { orcSites } from '../src/renderer/src/city3d/orcCampSites.ts'
import { citySlugs, newCities } from './lib/city-new-13.mjs'

const root = 'resources/default-world/'
const worldFile = root + 'world.json'
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const placeFields = (stateId, name, type, description) => ({
  stateId, name, type, description, population: '', ruler: '', image: '',
})

function centre(building) {
  const ring = building.slice(2)
  if (ring[0] === ring.at(-2) && ring[1] === ring.at(-1)) ring.splice(-2)
  return [0,1].map(axis => {
    const row = ring.filter((_, i) => i % 2 === axis)
    return +(row.reduce((a,b) => a+b, 0) / row.length).toFixed(1)
  })
}

export function registerCities(world) {
  const cities = newCities(world)
  const places = new Map(world.places.map(p => [p.id, p]))
  const maps = new Map(world.maps.map(m => [m.id, m]))
  const index = readFileSync('source-maps/provinces.bin')
  const wm = world.maps.find(m => m.kind === 'world')
  if (index.length !== wm.width * wm.height / 2) throw Error('Размер сетки провинций')
  const key = name => name.trim().toLowerCase().replaceAll('ё', 'е')
  const names = new Map([...world.provinces.map(p => [key(p.name), p.id]),
    ...world.places.filter(p => p.mapId === 'world').map(p => [key(p.base.name), p.id])])
  let linked = 0
  for (const c of cities) {
    const { slug, x, y, stateId, provId } = c
    const id = 'map-city-' + slug
    const p = world.provinces.find(p => p.id === provId)
    const cell = Math.floor(y / 2) * (wm.width / 2) + Math.floor(x / 2)
    if (index.readUInt16LE(2 * cell) !== provId) throw Error(c.name + ' вне своей провинции')
    const image = 'maps/cities/' + slug + '.webp'
    const planFile = 'maps/cities/' + slug + '.plan.json'
    const plan = read(root + planFile)
    if (!existsSync(root + image) || !plan.buildings.length || plan.scene.style !== c.style ||
        plan.scene.terrain?.wx !== x || plan.scene.terrain?.wy !== y)
      throw Error('Проверьте план и растр ' + slug)
    const old = maps.get(id)
    if (old && (old.plan !== planFile || old.placeId && old.placeId !== c.place))
      throw Error('Занята карта ' + slug)
    maps.set(id, { ...old, id, name: c.name + ' — план ' + (c.kind === 'village' ? 'деревни' : 'города'),
      kind: 'city', image, width: plan.w, height: plan.h, plan: planFile, placeId: c.place })
    // Вторая деревня в провинции открывается через своё место, не меняет основной город.
    if (!c.point) {
      if (p.cityMapId && p.cityMapId !== id) throw Error('Уже есть карта ' + p.name)
      p.cityMapId = id
    }
    const prev = places.get(c.place)
    if (prev?.innerMapId && prev.innerMapId !== id) throw Error('У места уже есть карта ' + c.name)
    if (!c.main) {
      if (prev && (prev.base.name !== c.name || prev.base.stateId !== stateId || prev.mapId !== 'world'))
        throw Error('Занят код места ' + c.place)
      const match = names.get(key(c.name))
      if (match != null && match !== c.place) throw Error('Повтор имени ' + c.name)
      names.set(key(c.name), c.place)
      places.set(c.place, { history: [], from: null, to: null, ...prev, id: c.place, mapId: 'world', x, y,
        base: { ...prev?.base, ...placeFields(stateId, c.name, c.kind, c.description) } })
    }
    places.get(c.place).innerMapId = id

    const used = new Set()
    function putSite(placeId, building, base, source, offset = 0) {
      const old = places.get(placeId)
      if (old && (old.mapId !== id || old.base.name !== base.name)) throw Error('Занят код участка ' + placeId)
      if (source?.innerMapId && source.innerMapId !== id) throw Error('Уже привязано ' + base.name)
      const ring = plan.buildings[building]
      const [x,y] = centre(ring).map((v,i) => +(v + offset * (ring[2+i] - v)).toFixed(1))
      places.set(placeId, { history: [], from: source?.from ?? null, to: source?.to ?? null,
        ...old, id: placeId, mapId: id, x, y, building, base })
      // Хроники ссылаются на исходную точку мира. На плане у неё своя метка.
      if (source) {
        source.innerMapId = id
        linked++
      }
    }
    for (const [i, m] of c.local.entries()) {
      const b = plan.landmarks.find(l => l.name === m.title)?.b
      if (!plan.buildings[b] || used.has(b)) throw Error('Нет отдельного участка ' + m.title)
      used.add(b)
      const secret = ['Колодец присяги', 'Погреб Ложи', 'Амбар смольщиков'].includes(m.title)
      const camp = c.style.startsWith('orc-camp-') ? orcSites[m.title] : undefined
      const base = m.source ? { ...m.source.base } : placeFields(stateId, m.title, camp?.type ?? m.kind, camp?.description ?? m.description)
      if (secret) base.type = 'dungeon'
      if (m.title === 'Амбар смольщиков') base.description = 'Под настилом у смоляной ямы спрятан железный сундук с серебром.'
      const gallery = m.source?.id === 'lore-sb-gallery'
      putSite('city-' + slug + '-' + i, b, base, m.source, gallery ? .47 : 0)
      if (gallery) {
        // Фонарь и галерея занимают разные ярусы одного маяка.
        const lamp = places.get('lore-sb-lamp')
        putSite('city-erbah-lamp', b, { ...lamp.base }, lamp, -.47)
      }
    }
  }
  world.places = [...places.values()]
  world.maps = [...maps.values()]
  return { maps: cities.length, settlements: cities.filter(c => !c.main).length, linked }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [mode, ...slugs] = process.argv.slice(2)
  if (mode === '--generate') {
    for (const slug of slugs) if (!citySlugs.has(slug)) throw Error('Нет такого плана в №60: ' + slug)
    execFileSync(process.execPath, ['scripts/city-maps.mjs', 'force', ...slugs], {
      stdio: 'inherit', env: { ...process.env, NO_WORLD: '1', CITY_NEW_13: '1' },
    })
  } else {
    if (mode && mode !== '--check') throw Error('Неизвестный параметр ' + mode)
    const input = process.env.CITY_WORLD_INPUT ?? worldFile
    const output = process.env.CITY_WORLD_OUTPUT ?? worldFile
    const world = read(input)
    const result = registerCities(world)
    if (mode !== '--check') {
      if (process.env.CITY_WORLD_INPUT && [input, worldFile].some(p => resolve(p) === resolve(output)))
        throw Error('Для внешнего мира укажите отдельный CITY_WORLD_OUTPUT')
      const tmp = output + '.' + process.pid + '.tmp'
      writeFileSync(tmp, JSON.stringify(world))
      renameSync(tmp, output)
    }
    console.log('Карт:', result.maps, 'новых поселений:', result.settlements, 'привязано мест:', result.linked)
  }
}

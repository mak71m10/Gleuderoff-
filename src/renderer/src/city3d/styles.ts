/// <reference types="vite/client" />
import { STYLES, type Style } from '../city3d'
import type { RoofMat, WallMat, WinKind } from './atlas'

export type ArchEra = 'medieval' | 'renaissance' | 'nordic' | 'alpine' | 'maritime' | 'elven' | 'dwarven' | 'gnomish' | 'gothic' | 'eastern'

export interface ArchProfile {
  id: string
  era: ArchEra
  wealth: 'poor' | 'modest' | 'prosperous' | 'rich'
  baseStyle: Style
}

export interface CityOverrides {
  styleId?: string
}

const ERA_BY_STYLE: Record<string, ArchEra> = {
  norse: 'nordic', viking: 'nordic', exile: 'nordic',
  dwarf: 'dwarven', deep: 'dwarven', grotta: 'elven', 'grotta-surface': 'elven', ofir: 'maritime',
  gnome: 'gnomish',
  elf: 'elven', silva: 'elven', ondr: 'elven',
  alpine: 'alpine', kranz: 'alpine',
  cray: 'maritime', pavil: 'maritime', pirt: 'maritime', vuf: 'maritime',
  south: 'renaissance', kaya: 'renaissance', lrsv: 'renaissance', lyria: 'renaissance', she: 'renaissance', tos: 'renaissance', noronado: 'renaissance',
  styria: 'gothic', bezd: 'gothic', bolet: 'gothic', ntow: 'gothic', okr: 'gothic', buv: 'gothic', lup: 'gothic', osh: 'gothic',
  kagia: 'eastern', kogal: 'eastern', tavar: 'eastern', etow: 'eastern', dctm: 'eastern', nall: 'eastern',
  jaka: 'eastern', yatagan: 'eastern', noks: 'renaissance', orda: 'eastern', odzukava: 'eastern', veka: 'alpine', dzan: 'eastern'
}

/**
 * D. Architectural Style System: подбирает профиль города по стилю, культуре и размеру (или ручному переопределению).
 */
export function resolveArchProfile(styleKey: string, buildingCount: number, overrides?: CityOverrides): ArchProfile {
  const id = overrides?.styleId && STYLES[overrides.styleId] ? overrides.styleId : (STYLES[styleKey] ? styleKey : 'empire')
  const baseStyle = STYLES[id] ?? STYLES.empire
  const era: ArchEra = ERA_BY_STYLE[id] ?? 'medieval'
  const wealth: ArchProfile['wealth'] =
    buildingCount >= 700 ? 'rich'
    : buildingCount >= 260 ? 'prosperous'
    : buildingCount >= 80 ? 'modest'
    : 'poor'

  return { id, era, wealth, baseStyle }
}

// ---------- облик домов ----------

export type RoofForm = 'gable' | 'steep' | 'hip' | 'pyramid' | 'flat' | 'curved'

export type Front = 'plain' | 'gallery' | 'courtyard' | 'gable' | 'quay' | 'leaf' | 'forge' | 'loggia' | 'windcatcher' | 'lodge'

export interface HouseStyle {
  front: Front
  accent: string
  lanterns: boolean
  /** материал верхних этажей и первого этажа */
  wall: WallMat
  ground: WallMat
  /** фахверк на верхних этажах */
  framed: boolean
  /** насколько верх нависает над низом, м */
  jetty: number
  windows: WinKind
  arched: boolean
  /** формы крыш с весами */
  roofs: [RoofForm, number][]
  roofMat: RoofMat
  /** свес карниза, м */
  over: number
  floorsEdge: number
  floorsCenter: number
  /** если заданы — заменяют палитру STYLES */
  wallColors?: string[]
  roofColors?: string[]
  /** доля домов со ставнями */
  shutters: number
  chimneys: number
}

type Base = Omit<HouseStyle, 'front' | 'accent' | 'lanterns' | 'floorsEdge' | 'floorsCenter' | 'framed' | 'jetty' | 'wallColors' | 'roofColors'>

const ERA_LOOK: Record<ArchEra, Base> = {
  medieval: { wall: 'plaster', ground: 'rubble', windows: 'window', arched: false, roofs: [['gable', 0.5], ['steep', 0.32], ['hip', 0.18]], roofMat: 'tile', over: 0.45, shutters: 0.5, chimneys: 0.65 },
  renaissance: { wall: 'plaster', ground: 'ashlar', windows: 'window', arched: true, roofs: [['hip', 0.6], ['gable', 0.4]], roofMat: 'tile', over: 0.5, shutters: 0.7, chimneys: 0.45 },
  nordic: { wall: 'logs', ground: 'logs', windows: 'small', arched: false, roofs: [['steep', 1]], roofMat: 'shingle', over: 0.55, shutters: 0.25, chimneys: 0.5 },
  alpine: { wall: 'plaster', ground: 'rubble', windows: 'window', arched: false, roofs: [['gable', 0.75], ['hip', 0.25]], roofMat: 'shingle', over: 0.8, shutters: 0.6, chimneys: 0.7 },
  maritime: { wall: 'plaster', ground: 'ashlar', windows: 'window', arched: false, roofs: [['gable', 0.55], ['hip', 0.45]], roofMat: 'tile', over: 0.35, shutters: 0.75, chimneys: 0.45 },
  elven: { wall: 'plaster', ground: 'ashlar', windows: 'arched', arched: true, roofs: [['curved', 0.45], ['steep', 0.55]], roofMat: 'slate', over: 0.7, shutters: 0.2, chimneys: 0 },
  dwarven: { wall: 'ashlar', ground: 'ashlar', windows: 'small', arched: true, roofs: [['flat', 1]], roofMat: 'slab', over: 0.15, shutters: 0, chimneys: 1 },
  gnomish: { wall: 'plaster', ground: 'brick', windows: 'window', arched: true, roofs: [['steep', 0.7], ['pyramid', 0.3]], roofMat: 'tile', over: 0.5, shutters: 0.5, chimneys: 0.7 },
  gothic: { wall: 'ashlar', ground: 'ashlar', windows: 'arched', arched: true, roofs: [['steep', 0.8], ['hip', 0.2]], roofMat: 'slate', over: 0.3, shutters: 0.3, chimneys: 0.7 },
  eastern: { wall: 'plaster', ground: 'rubble', windows: 'lattice', arched: false, roofs: [['hip', 0.6], ['gable', 0.4]], roofMat: 'tile', over: 0.6, shutters: 0.25, chimneys: 0.25 }
}

/** Поправки к эпохе там, где облик страны известен из STYLES и лора */
const STYLE_LOOK: Record<string, Partial<Base>> = {
  veka: { windows: 'tibet', roofMat: 'slate', ground: 'rubble', shutters: 0, over: 0.75 },
  dzan: { roofs: [['curved', 0.75], ['hip', 0.25]], roofMat: 'pantile', wall: 'plaster', ground: 'brick', over: 0.85 },
  odzukava: { roofs: [['curved', 0.55], ['hip', 0.3], ['gable', 0.15]], roofMat: 'pantile', over: 0.85 },
  yatagan: { roofs: [['curved', 0.7], ['hip', 0.3]], roofMat: 'pantile', ground: 'ashlar', over: 0.8 },
  momit: { roofs: [['curved', 0.4], ['hip', 0.6]], roofMat: 'pantile' },
  etow: { roofs: [['hip', 0.5], ['curved', 0.3], ['pyramid', 0.2]], roofMat: 'metal', ground: 'ashlar' },
  jaka: { roofs: [['flat', 0.65], ['hip', 0.35]], wall: 'adobe', over: 0.35 },
  orda: { roofs: [['flat', 1]], wall: 'adobe', ground: 'adobe', windows: 'small', chimneys: 0 },
  dctm: { roofs: [['flat', 0.7], ['hip', 0.3]], wall: 'adobe', ground: 'rubble', windows: 'small' },
  nall: { roofs: [['flat', 0.9], ['hip', 0.1]], wall: 'adobe', ground: 'adobe', windows: 'small' },
  kalt: { roofs: [['gable', 0.7], ['flat', 0.3]], roofMat: 'turf', wall: 'adobe', windows: 'small' },
  norse: { roofMat: 'turf', wall: 'planks' },
  exile: { wall: 'ashlar', ground: 'ashlar', roofMat: 'slate' },
  olek: { wall: 'logs', ground: 'logs', roofMat: 'shingle' },
  krec: { wall: 'logs', ground: 'logs', roofMat: 'shingle', roofs: [['steep', 0.65], ['pyramid', 0.35]] },
  kogal: { roofMat: 'thatch', roofs: [['hip', 0.55], ['gable', 0.45]], windows: 'window', over: 0.65 },
  tavar: { wall: 'planks', roofMat: 'shingle' },
  kulag: { roofMat: 'tile', wall: 'plaster', windows: 'window' },
  bolet: { roofMat: 'slate' },
  styria: { roofMat: 'slate' },
  garef: { roofMat: 'slate' },
  noks: { roofMat: 'metal' },
  lup: { roofMat: 'metal', roofs: [['hip', 0.8], ['gable', 0.2]] },
  south: { roofs: [['hip', 0.5], ['gable', 0.3], ['flat', 0.2]], over: 0.35 },
  noronado: { roofs: [['hip', 0.45], ['gable', 0.4], ['flat', 0.15]] },
  kagia: { roofs: [['hip', 0.5], ['flat', 0.5]], windows: 'small', wall: 'adobe' },
  chea: { roofMat: 'shingle' }
}

// ---------- docs/города/стили-стран.json: облик, описанный по-русски ----------

import analogues from '../../../../docs/города/аналоги-13.json'
import countries from '../../../../docs/города/стили-стран.json'
const countryFiles = { countries }
type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const text = (v: unknown): string => (Array.isArray(v) ? v.map(text).join(' ') : typeof v === 'string' ? v : v && typeof v === 'object' ? Object.values(v as Obj).map(text).join(' ') : '').toLowerCase()
const hexes = (v: unknown): string[] | undefined => {
  const out = text(v).match(/#[0-9a-f]{6}\b/g)
  return out?.length ? out : undefined
}
const pick = <T extends string>(s: string, table: [RegExp, T][]): T | undefined => table.find(([re]) => re.test(s))?.[1]
const num = (v: unknown): number | undefined => {
  const all = (typeof v === 'number' ? [v] : (text(v).match(/\d+/g) ?? []).map(Number)).filter((n) => n >= 1 && n <= 6)
  return all.length ? Math.max(...all) : undefined
}

/** Запись о стране: ключ — id стиля или название государства; допускается массив и вложение в «страны» */
function countryEntry(styleKey: string, state: string): Obj {
  const root = Object.values(countryFiles)[0]
  if (!root) return {}
  const inner = obj(root)['страны'] ?? root
  const list: [string, Obj][] = Array.isArray(inner) ? inner.map((q) => [String(obj(q)['страна'] ?? obj(q)['название'] ?? ''), obj(q)]) : Object.entries(obj(inner)).map(([k, q]) => [k, obj(q)])
  const name = state.trim().toLowerCase()
  const byState = name ? list.find(([k, q]) => k.toLowerCase() === name || String(q['страна'] ?? '').toLowerCase() === name) : undefined
  const fallback = (analogues as Record<string, string>)[state.trim()]
  const analogue = fallback && list.find(([, q]) => q['страна'] === fallback)
  return (byState ?? (analogue || undefined) ?? list.find(([k, q]) => k === styleKey || q['стиль'] === styleKey || q['style'] === styleKey))?.[1] ?? {}
}

/** Облик домов поселения: эпоха стиля → поправки стиля → файл стран */
export function resolveHouseStyle(styleKey: string, st: Style, state: string, buildingCount: number): HouseStyle {
  const era: ArchEra = ERA_BY_STYLE[styleKey] ?? 'medieval'
  const look: Base = { ...ERA_LOOK[era], ...(STYLE_LOOK[styleKey] ?? {}) }
  // низкий скат в STYLES — это плоские или пологие крыши, крутой — щипцовые
  if (!STYLE_LOOK[styleKey]?.roofs && look.roofs[0][0] !== 'flat') {
    if (st.pitch >= 1.2) look.roofs = [['steep', 0.8], ['hip', 0.2]]
    else if (st.pitch <= 0.55) look.roofs = [['hip', 0.65], ['gable', 0.35]]
  }
  const village = buildingCount < 60
  const out: HouseStyle = {
    ...look,
    front: 'plain', accent: st.timber, lanterns: false,
    framed: st.framed,
    jetty: st.framed && (era === 'medieval' || era === 'gothic') ? 0.28 : 0,
    floorsEdge: 1,
    floorsCenter: village ? 2 : Math.min(4, 2 + st.floors + (buildingCount >= 250 ? 1 : 0))
  }

  const c = countryEntry(styleKey, state)
  const walls = obj(c['стены']), roof = obj(c['крыша']), floors = obj(c['этажи'])
  const wallText = text(walls['материал'])
  const wallMat = pick<WallMat>(wallText, [[/штукатур|белён|белен|мазан/, 'plaster'], [/саман|глин|землебит|адоб/, 'adobe'], [/кирпич/, 'brick'], [/бревн|сруб/, 'logs'], [/доск|дерев|тёс/, 'planks'], [/тёсан|тесан|мрамор|блок|известняк/, 'ashlar'], [/камен|камн|булыж|гранит|базальт/, 'rubble']])
  if (wallMat) out.wall = wallMat
  if (wallText) out.framed = /фахверк|каркас/.test(wallText)
  if (/кирпичн\S* (низ|цокол|перв)/.test(wallText)) out.ground = 'brick'
  else if (/камен\S* (низ|цокол|перв)/.test(wallText)) out.ground = 'rubble'
  else if (wallMat === 'logs' || wallMat === 'adobe' || wallMat === 'ashlar') out.ground = wallMat
  if (!out.framed) out.jetty = 0
  out.wallColors = hexes(walls['цвета'])

  const forms = (Array.isArray(roof['форма']) ? roof['форма'] : [roof['форма']]).flatMap((f) => text(f).split(/[,;/]| или | и /)).map((f) => pick<RoofForm>(f, [[/изогн|загнут|восточн|пагод/, 'curved'], [/шатр|пирамид|конич/, 'pyramid'], [/вальм|четыр[её]хскат/, 'hip'], [/плоск|террас/, 'flat'], [/щипц|крут/, 'steep'], [/двускат/, 'gable']])).filter(Boolean) as RoofForm[]
  if (forms.length) out.roofs = forms.map((f, i) => [f, i === 0 ? 1 : 0.5])
  const roofMat = pick<RoofMat>(text(roof['материал']), [[/черепиц/, 'tile'], [/сланец|сланц|шифер/, 'slate'], [/гонт|дранк|тёс|дерев/, 'shingle'], [/солом|тростник|камыш/, 'thatch'], [/дёрн|дерн|мох/, 'turf'], [/медь|медн|металл|свин|жест|бронз/, 'metal'], [/камен|плит|глин/, 'slab']])
  if (roofMat) out.roofMat = roofMat === 'tile' && forms.includes('curved') ? 'pantile' : roofMat
  out.roofColors = hexes(roof['цвета'])

  out.floorsEdge = num(floors['окраина']) ?? out.floorsEdge
  out.floorsCenter = Math.max(out.floorsEdge, num(floors['центр']) ?? out.floorsCenter)

  const windowText = text(c['окна'])
  const win = pick<WinKind>(windowText, [[/трапец|тибет/, 'tibet'], [/решёт|решет|бумаж/, 'lattice'], [/арк|стрельч|кругл/, 'arched'], [/узк|мал|бойниц/, 'small'], [/ставн/, 'shutters']])
  if (win) out.windows = win
  if (windowText) out.arched = /арк|стрельч/.test(windowText)
  const details = text(c['детали']) + ' ' + windowText
  if (/ставн/.test(details)) out.shutters = 0.8
  if (/нависа|выступающ\S* этаж/.test(details)) out.jetty = 0.28
  const fronts: Partial<Record<ArchEra, Front>> = {
    nordic: 'gable', maritime: 'quay', elven: 'leaf', dwarven: 'forge',
    renaissance: 'loggia', eastern: forms.includes('flat') ? 'courtyard' : 'gallery'
  }
  out.front = styleKey === 'ofir' || /бадгир/.test(details) ? 'windcatcher'
    : styleKey.startsWith('orc-camp-') ? 'lodge'
    : /балкон|пергол/.test(details) ? 'loggia'
    : fronts[era] ?? 'plain'
  out.lanterns = /фонар|лампад|светильник/.test(details)
  const accents: Partial<Record<Front, string>> = {
    gallery: '#a43b25', courtyard: '#713d2d', leaf: '#458576', forge: '#b57839',
    loggia: '#62846a', quay: '#2b556a', windcatcher: '#277a93', lodge: '#72362b'
  }
  out.accent = accents[out.front] ?? st.timber
  if (out.front !== 'plain') { out.framed = false; out.jetty = 0 }
  if (out.front === 'gable') {
    // Каменный низ остаётся в цветах страны, жилой ярус — венцы сруба.
    out.wall = 'logs'
    out.ground = village ? 'logs' : out.ground
    out.floorsCenter = Math.min(3, out.floorsCenter)
  }
  if (out.front === 'gallery') { out.over = .85; out.windows = 'lattice' }
  if (out.front === 'windcatcher' || out.front === 'courtyard') {
    out.windows = 'lattice'
    out.chimneys = 0
  }
  if (village) { out.floorsEdge = 1; out.floorsCenter = Math.min(2, out.floorsCenter) }
  return out
}

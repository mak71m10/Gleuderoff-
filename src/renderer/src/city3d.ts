import { shapeSlope, retainingWalls } from './city3d/relief'
import { buildOutskirt, isOutskirt } from './city3d/outskirts'
import { canopy, haystack, porch, steps, type Entry } from './city3d/threshold'
import { meadow } from './city3d/grass'
import { pennedMesh } from './city3d/livestock'
import { boulders, crops, plots, turfColor, turfNormal, turfTexture } from './city3d/ground'
import { greenery } from './city3d/greenery'
import { buildLandmark, cityProfile, planLandmarks, namedLandmark, plazaFeature, type CityMonumentKind } from './city3d/landmarks'
import { bazaar, marketStock, stallRows, type Site, type StallSite } from './city3d/bazaar'
import { skyline } from './city3d/skyline'
import { planWalls, buildWalls } from './city3d/walls'
import * as THREE from 'three'
import { buildStreets, type Streets } from './city3dStreets'
import { facadeTexture, useFacadeAtlas, ROOF, WALL, type FacadeUniforms, type WallMat } from './city3d/atlas'
import { buildHouseShell, type HouseEdge } from './city3d/facades'
import { resolveHouseStyle, type RoofForm } from './city3d/styles'
import { climate, cloudMap, cloudShader, cover, precipitation, type Weather } from './city3d/weather'
import { frameCity, frameStreet } from './city3d/views'
import { buildQuays, quayRuns } from './city3d/quay'
import { buildWonder, isWonder, type WonderOut } from './city3d/wonders'
import { buildYard, isWorkyard } from './city3d/workyards'
import { boat, countryside, farms, moorBoats } from './city3d/landscape'
import { hazeRange, skyAt } from './city3d/lighting'
import { joinRoads, paintRoads, roadSurface } from './city3d/roads'
import type { Heraldry, Province } from './types'
import type { HeraldNews } from './tidings'
import { buildCitadel, type CitadelOut } from './city3d/citadel'
import { buildMonument, MON_SIZE, monumentKind, type MonKind, type MonOut, type MonStyle } from './city3dMonuments'
import { createLife, type PersonInfo, type Speech } from './city3dLife'
import type { Race } from './city3dRaces'
import { populationFor } from './city3dRaces'
import type { CityCustomCtx, Country3dModule, CustomMonInfo } from './city3d/customCtx'
import * as modDarkChurch from './city3d/darkchurch'
import * as modEastTower from './city3d/easttower'
import * as modOndar from './city3d/ondar'
import * as modPirates from './city3d/pirates'
import * as modWasteland from './city3d/wasteland'
import * as modLora8 from './city3d/lora8'
import * as modJaka from './city3d/jaka'
import * as modYatagan from './city3d/yatagan'
import * as modNoksvord from './city3d/noksvord'
import * as modOrda from './city3d/orda'
import * as modOdzukawa from './city3d/odzukava'
import * as modVeka from './city3d/veka'
import * as modDzan from './city3d/dzan'
import * as modNoronado from './city3d/noronado'
import * as modOfirGrotta from './city3d/ofirGrotta'
import * as modOrcCamp from './city3d/orcCamp'
import * as modHumanSouth from './city3d/humanSouth'
import * as modUgluk from './city3d/ugluk'

export const CUSTOM_MODULES: Record<string, Country3dModule> = {
  ugluk: modUgluk,
  'ugluk-kettles': modUgluk,
  'ugluk-stone': modUgluk,
  riflerder: modHumanSouth,
  nezeria: modHumanSouth,
  dctm: modDarkChurch,
  etow: modEastTower,
  ondr: modOndar,
  pirt: modPirates,
  nall: modWasteland,
  jaka: modJaka,
  yatagan: modYatagan,
  noks: modNoksvord,
  orda: modOrda,
  odzukava: modOdzukawa,
  veka: modVeka,
  dzan: modDzan,
  noronado: modNoronado,
  ofir: modOfirGrotta,
  grotta: modOfirGrotta,
  'grotta-surface': modOfirGrotta,
  she: modLora8,
  vuf: modLora8,
  tos: modLora8,
  kalt: modLora8,
  okr: modLora8,
  buv: modLora8,
  lup: modLora8,
  osh: modLora8,
}

/**
 * 3D-вид поселения: всё собирается из плана города (контуры зданий, улицы, стены, реки, поля) прямо в браузере.
 * Дом — настоящий контур здания с плана, поднятый в стены с двускатной крышей; земля — холст, на котором нарисованы
 * улицы и поля и который лежит на сетке высот. Облик зависит от государства (STYLES), всё детерминировано по имени карты.
 */

export interface PlanLine { r: number[]; w: number }
export interface PlanTerrain {
  wx: number
  wy: number
  mPerWorld: number
  gridN: number
  stepW: number
  h0: number
  cls: number
  h: number[]
  land: number[]
}
export interface PlanKranz {
  peak: { cx: number; cy: number; r: number; h: number; poly: number[] }
  terraces: { name: string; h: number; r: number[] }[]
  lifts: { name: string; main?: boolean; top: [number, number]; bot: [number, number] }[]
  stairs: { pts: number[]; gates: number[][] }
}
export interface PlanScene {
  s: number
  /** Единица исходного плана — метр, s — пикселей на метр. */
  metric?: boolean
  country?: string
  scale?: 'village' | 'town' | 'city'
  lots?: 'yards' | 'row' | 'court' | 'piles'
  style: string
  forest: number
  fit?: { river?: 1; coast?: 1; dry?: 1 }
  hills?: number
  rocky?: number
  ruins?: number
  tower: number
  roof?: string[]
  droof: (string[] | null)[]
  citadel: number
  dist: number[][]
  water: number[][]
  fields: number[][]
  greens: number[][]
  squares: number[][]
  walls: PlanLine[]
  roads: PlanLine[]
  rivers: PlanLine[]
  planks: PlanLine[]
  /** мосты: ось (с заездом на оба берега) и ширина; где дорога переходит реку */
  bridges?: PlanLine[]
  /** Пикселей на метр и середина полного плана: молодой город стоит на том же месте и в том же масштабе (growth.ts) */
  ppm?: number
  middle?: [number, number]
  /** Этажность домов по номеру здания, если планировка назначила её сама */
  floors?: number[]
  /** рисунок улиц из генератора городов; у городов мира его нет */
  pattern?: string
  /** Размах укреплений 0–4, если его не выводить из числа домов */
  grand?: number
  /** город перестроен по карте мира */
  world?: 1
  /** местность с карты мира: сетка n×n, k метров на клетку, c — середина в пикселях плана, f — лес, m — горы (цифры 0–9) */
  env?: { n: number; k: number; c: [number, number]; f: string; m: string }
  /** цвет земли с карты мира и снежный край */
  tint?: string
  snow?: number
  /** контур суши (как на 2D-плане): всё вне него — море; нет поля — суша на весь кадр */
  earth?: number[]
  /** срез рельефа из карты мира */
  terrain?: PlanTerrain
  /** спецданные ярусов, подъёмников и Ступеней (Химмельскранц и аналоги) */
  kranz?: PlanKranz
}
export interface CityPlan {
  w: number
  h: number
  districts: { name: string; x: number; y: number }[]
  buildings: number[][]
  landmarks?: { b: number; name: string }[]
  scene?: PlanScene
}

export interface Style {
  plaster: string[]
  roof: string[]
  timber: string
  stone: string
  wall: string
  shutter: string[]
  pitch: number
  framed: boolean
  floors: number
  grass: string
  grass2: string
  dirt: string
  pave: string
  lit: number
  conifer: number
  tower: string
}
export const STYLES: Record<string, Style> = {
  ...modUgluk.uglukStyles,
  ...modOrcCamp.campStyles,
  // Земли Севера: тёмное смолёное дерево, дерновые крыши, крутые скаты, крашеные ставни, ели
  norse: { plaster: ['#5a4232', '#4e3a2c', '#634a38', '#463427', '#6b5240'], roof: ['#5b7340', '#4f6638', '#66784a', '#6d6a4a', '#4a5a36', '#5a4a36'], timber: '#2a1e16', stone: '#6e6c66', wall: '#5a4a3a', shutter: ['#7a2a22', '#2f4a6a', '#3a5a3a'], pitch: 1.3, framed: false, floors: 0, grass: '#6a7f4e', grass2: '#748a56', dirt: '#8a7a5e', pave: '#7f7668', lit: 0.32, conifer: 0.9, tower: '#3a2e26' },
  // Креит: всё из дерева — бревенчатые стены, тёмный смолёный гонт, крутые крыши почти до земли, драконьи коньки, частокол
  viking: { plaster: ['#4a3626', '#553e2b', '#3f2e20', '#5c4430', '#47331f'], roof: ['#3a2e24', '#43352a', '#2f2620', '#4a3a2c', '#383028'], timber: '#1e140e', stone: '#5e5a54', wall: '#4a3828', shutter: ['#1e140e'], pitch: 1.7, framed: false, floors: 0, grass: '#5f7448', grass2: '#6a7e50', dirt: '#7a6a52', pave: '#6e6558', lit: 0.22, conifer: 0.95, tower: '#2e2219' },
  // Имперские изгнанники: серый северный камень, тёмно-алые и сланцевые крыши под снег, крутые скаты
  exile: { plaster: ['#b8b4aa', '#a9a59a', '#c4c0b6', '#9d998e'], roof: ['#5a2626', '#4a2222', '#3f3d44', '#6a2c2a', '#47434a'], timber: '#2e2420', stone: '#76726a', wall: '#8a867c', shutter: ['#5a1414', '#2e2a28'], pitch: 1.25, framed: false, floors: 0, grass: '#6a7a52', grass2: '#74845a', dirt: '#9a8f74', pave: '#8f897a', lit: 0.3, conifer: 0.9, tower: '#3e2a2a' },
  // Фарвольская лига, дварфы: серый гранит, плоские каменные крыши, горны; deep — то же под сводом пещеры
  dwarf: { plaster: ['#8d8579', '#7d766c', '#9a9184', '#867c6e'], roof: ['#5b5550', '#4f4a45', '#625a52', '#56504a'], timber: '#3a2e24', stone: '#6a645c', wall: '#7a746a', shutter: ['#3b3633'], pitch: 0.5, framed: false, floors: 0, grass: '#6a7454', grass2: '#737c5a', dirt: '#8a8070', pave: '#7a756c', lit: 0.45, conifer: 0.95, tower: '#4a4440' },
  // Высокогорное Княжество: альпийские дома — белёный камень внизу, тёмное дерево наверху, широкие крыши из тёмного гонта;
  // kranz — то же на каменной платформе вокруг вершины (Венец), alpine — замки и городки людей ниже
  // Княжества Гарефорда: горный фахверк — белёная штукатурка, тёмный дуб, крутые сланцевые и красно-бурые крыши, медно-зелёные шпили
  bezd: { plaster: ['#6a6670', '#5a5660', '#7a7680', '#4e4a58', '#867f8a'], roof: ['#2a2630', '#34303c', '#1e1a26', '#3e3a48', '#4a3844'], timber: '#2a2024', stone: '#5a5660', wall: '#6a6670', shutter: ['#6a3a4a', '#2a2a3a', '#4a3a2a'], pitch: 1.05, framed: false, floors: 1, grass: '#6a7a62', grass2: '#788870', dirt: '#7a7068', pave: '#6a6870', lit: 0.4, conifer: 0.5, tower: '#c8788a' },
  ntow: { plaster: ['#8e8e98', '#7e7e88', '#9a9aa4', '#6e6e7a', '#a4a4ae'], roof: ['#3a3a52', '#2e2e44', '#464660', '#2a2a3c', '#52526a'], timber: '#2a2a32', stone: '#7a7a84', wall: '#868690', shutter: ['#4a4a7a', '#7a7aa8', '#2e2e44'], pitch: 1.3, framed: false, floors: 2, grass: '#7a8a78', grass2: '#8a9a86', dirt: '#8a8478', pave: '#82828c', lit: 0.6, conifer: 0.8, tower: '#c8c8e8' },
  gren: { plaster: ['#e8e2d6', '#d8d0c0', '#c8c4bc', '#dcd4c4', '#b8b4ac'], roof: ['#3a4a5a', '#2e3a48', '#5a4a3a', '#4a5a5a', '#7a3a2e'], timber: '#2e2a26', stone: '#8a8c8e', wall: '#94968e', shutter: ['#3a6ac8', '#c83a3a', '#3a9a4a', '#d8b83a'], pitch: 1.0, framed: false, floors: 2, grass: '#7a8a6a', grass2: '#8a9a72', dirt: '#948c7c', pave: '#8a8c8a', lit: 0.5, conifer: 0.75, tower: '#c83a3a' },
  uuna: { plaster: ['#c8c0b0', '#b8b0a0', '#d4ccbc', '#a8a090', '#c0b8a4'], roof: ['#3a3e48', '#44474f', '#2e3038', '#4a4440', '#5a3a30'], timber: '#3a3028', stone: '#8a8680', wall: '#9a948a', shutter: ['#1f3a6a', '#5a2a4a', '#3a5a2a'], pitch: 1.2, framed: false, floors: 2, grass: '#7a8a68', grass2: '#8a9874', dirt: '#948a78', pave: '#8c8880', lit: 0.55, conifer: 0.85, tower: '#1f3a6a' },
  olek: { plaster: ['#8a6a48', '#7a5c3e', '#94724e', '#6e5236', '#a07c56'], roof: ['#3a3430', '#4a4038', '#2e2a28', '#5a4a3a', '#6a2a26'], timber: '#3a2818', stone: '#8a8a88', wall: '#7a7470', shutter: ['#c8303a', '#e8dcc0', '#3a5a6a'], pitch: 1.35, framed: false, floors: 1, grass: '#8a9a78', grass2: '#a8b49a', dirt: '#9a9080', pave: '#8e8a84', lit: 0.5, conifer: 0.95, tower: '#c8303a' },
  // Королевство Болетария: тёмный серый камень, очень крутые чёрные сланцевые крыши, стрельчатые фасады, оранжевые и синие ставни
  // Магнолия: светлый пепельно-сиреневый камень, чёрно-лиловые крутые крыши, лиловые ставни, ночью окна светятся
  // Династия Креццака: тёмные срубы, высокие шатровые крыши, красная и охристая роспись ставен
  // Рейх: ободранный имперский камень, серые и бурые крыши, тёмные окна (света почти нет), выжженная трава
  // Обливиум: белый известняк, сланцево-синие крыши, почти без света ночью
  oblv: { plaster: ['#e4e2da', '#d8d6ce', '#eceae2', '#cfccc2', '#e0ded6'], roof: ['#2e3a52', '#283246', '#34405a', '#3a4458', '#2a344a'], timber: '#3a3a40', stone: '#b8b6ae', wall: '#c8c6be', shutter: ['#2e3a52', '#4a4a52'], pitch: 1.1, framed: false, floors: 1, grass: '#5e7a4a', grass2: '#6a8652', dirt: '#8a8270', pave: '#c0beb4', lit: 0.12, conifer: 0.7, tower: '#c8c8e8' },
  // Каяя: белый мрамор и охра, золотисто-терракотовые крыши, богатые ставни
  kaya: { plaster: ['#f2ece0', '#ece2cc', '#f6f0e4', '#e2d4b8', '#efe6d2'], roof: ['#b8763a', '#c8863e', '#a8662e', '#c9a45c', '#b06a34'], timber: '#5a4024', stone: '#d8d0c0', wall: '#e0d8c8', shutter: ['#1a1a1a', '#2a4a6a', '#6a2a1a'], pitch: 0.55, framed: false, floors: 2, grass: '#6e8a4a', grass2: '#7a9450', dirt: '#a89a78', pave: '#d8d2c4', lit: 0.6, conifer: 0.2, tower: '#c9a45c' },
  // Ла Роше: пастельные розовые и охристые стены, терракотовая черепица, зелёные ставни
  lrsv: { plaster: ['#e8c8b8', '#ecd8a8', '#f0e0c8', '#d8a890', '#e8d0b0'], roof: ['#b85a3a', '#c86a44', '#a84e32', '#c87a50', '#b86040'], timber: '#5a3a24', stone: '#c8b8a0', wall: '#d8c8b0', shutter: ['#3a6a4a', '#2a5a7a', '#6a8a3a'], pitch: 0.5, framed: false, floors: 1, grass: '#7a8a4a', grass2: '#869452', dirt: '#a8946a', pave: '#d0c4ac', lit: 0.5, conifer: 0.1, tower: '#b85a3a' },
  reich: { plaster: ['#8a8278', '#7a736a', '#6e685f', '#948c80', '#5f5a52'], roof: ['#3a3430', '#4a3e34', '#2e2a28', '#5a4a3a', '#403a36'], timber: '#2a2018', stone: '#6a645c', wall: '#7a746a', shutter: ['#2a2420', '#3a2e24'], pitch: 1.2, framed: false, floors: 1, grass: '#6a6a48', grass2: '#74704c', dirt: '#7a6a52', pave: '#6e6658', lit: 0.12, conifer: 0.9, tower: '#3a3430' },
  krec: { plaster: ['#7a5a3a', '#6a4c30', '#86643e', '#5e4228', '#735436'], roof: ['#4a3a2a', '#5a2a1e', '#3e3226', '#6a3a24', '#4a4030'], timber: '#3a2616', stone: '#7a7266', wall: '#6a5a46', shutter: ['#c8503a', '#d8a040', '#3a6a3a'], pitch: 1.6, framed: false, floors: 1, grass: '#557a3e', grass2: '#608648', dirt: '#7a6648', pave: '#8a7a60', lit: 0.4, conifer: 0.75, tower: '#5a2a1e' },
  mgn: { plaster: ['#c8c0d0', '#bcb2c6', '#d4ccdc', '#b0a6ba', '#c4bccc'], roof: ['#2a1e38', '#34244a', '#221a2e', '#3a2a50', '#2e2240'], timber: '#2a2030', stone: '#8a8294', wall: '#9a92a6', shutter: ['#6a3a8a', '#3a2a5a', '#8a5aa8'], pitch: 1.5, framed: false, floors: 1, grass: '#5a7a4a', grass2: '#668652', dirt: '#8a7c6a', pave: '#a8a0b0', lit: 0.55, conifer: 0.4, tower: '#3a2a50' },
  bolet: { plaster: ['#6e6a62', '#625e58', '#77726a', '#5a5650', '#6a665e'], roof: ['#2a2a30', '#232328', '#30303a', '#2e2a2c', '#26282e'], timber: '#1e1812', stone: '#5e5a54', wall: '#6e6a62', shutter: ['#c86a24', '#2a4a8a', '#3a2a22'], pitch: 1.75, framed: false, floors: 2, grass: '#56703e', grass2: '#607a44', dirt: '#7a6c54', pave: '#6a665e', lit: 0.4, conifer: 0.85, tower: '#2a2a30' },
  harn: { plaster: ['#efe6d2', '#e4d6bc', '#f2eadb', '#d9c9ae', '#e8dcc4'], roof: ['#7a2a26', '#6a2622', '#4a4650', '#5a2a22', '#8a3a2e'], timber: '#2a1c12', stone: '#8a867c', wall: '#a29c90', shutter: ['#c03538', '#2a4a7a', '#2f5a3a'], pitch: 1.1, framed: true, floors: 2, grass: '#6a8a48', grass2: '#789850', dirt: '#988666', pave: '#9c9688', lit: 0.45, conifer: 0.7, tower: '#c03538' },
  garef: { plaster: ['#f1ece0', '#e8dfcc', '#f4efe4', '#ddd3bf', '#ece4d2'], roof: ['#4a4650', '#3e3a44', '#7a3a2a', '#5a4a40', '#6a3226'], timber: '#2f2014', stone: '#8c8a82', wall: '#a6a298', shutter: ['#2f5a3a', '#7a2a22', '#c8a040'], pitch: 1.05, framed: true, floors: 1, grass: '#6a8c4a', grass2: '#76984f', dirt: '#9a8a68', pave: '#9e988a', lit: 0.45, conifer: 0.8, tower: '#4f8a74' },
  // Королевство Темерия: средневековый имперский фахверк — белёные стены на каменных низах, зелёные и тёмно-красные крыши
  temer: { plaster: ['#f0e8d4', '#e6dcc0', '#f4ecdc', '#dccfb0', '#ece2c8'], roof: ['#3f6a4a', '#2f5a3c', '#6a2a22', '#7a3328', '#4a5a3a'], timber: '#3a2614', stone: '#8f8a7c', wall: '#a8a496', shutter: ['#2f5a3a', '#7a2a22', '#c8a040'], pitch: 0.98, framed: true, floors: 1, grass: '#6f9a4a', grass2: '#7aa650', dirt: '#b09a72', pave: '#a8a08a', lit: 0.45, conifer: 0.5, tower: '#3f7a54' },
  // Протекторат Лирия: римская Эллирия — кремовый мрамор и штукатурка, терракотовые крыши с низким скатом, колоннады
  lyria: { plaster: ['#f4eadb', '#ecdcc4', '#f6eee0', '#e0cfb4', '#efe2cc'], roof: ['#b5553a', '#a64a30', '#c2623f', '#9a4430', '#b85c3c'], timber: '#6a5a4a', stone: '#cfc6b4', wall: '#c4bba8', shutter: ['#7a3b2e', '#3f5a6a', '#8a6a2e'], pitch: 0.5, framed: false, floors: 1, grass: '#7a9a4e', grass2: '#86a458', dirt: '#bda884', pave: '#cfc4ac', lit: 0.45, conifer: 0.15, tower: '#b5553a' },
  kagia: { plaster: ['#e2c48e', '#d8b47c', '#ecd2a0', '#cfa874', '#e6c898'], roof: ['#b0532e', '#a24828', '#bc5e34', '#94402a', '#c06a3a'], timber: '#5a3a22', stone: '#c4a878', wall: '#b89a6c', shutter: ['#8a2a22', '#3a5a6a', '#6a4a2a'], pitch: 0.55, framed: false, floors: 1, grass: '#9a9a5a', grass2: '#a8a464', dirt: '#c8a874', pave: '#c8b48c', lit: 0.4, conifer: 0.2, tower: '#a8342a' },
  redan: { plaster: ['#e8e4d8', '#dcd6c4', '#efeadc', '#d2cab4', '#e4ddcc'], roof: ['#4a4e5a', '#3e4250', '#5a5448', '#6a3a30', '#46505a'], timber: '#3a2a1e', stone: '#9a968a', wall: '#a8a498', shutter: ['#2a4a7a', '#7a2a2a', '#e0d8c0'], pitch: 1.0, framed: true, floors: 2, grass: '#6a9450', grass2: '#76a05a', dirt: '#a89a7a', pave: '#9e9a8c', lit: 0.45, conifer: 0.4, tower: '#3a5a8a' },
  pavil: { plaster: ['#efe6d0', '#e6dabc', '#f2ead6', '#dccfae', '#ece0c4'], roof: ['#8a6a2e', '#9a7a38', '#7a5a28', '#a88840', '#6a5a3a'], timber: '#4a3a22', stone: '#cfc4a8', wall: '#bcb094', shutter: ['#e0b84a', '#7a3a5a', '#3a5a6a'], pitch: 0.7, framed: false, floors: 1, grass: '#7a9a50', grass2: '#86a45a', dirt: '#bba884', pave: '#cfc4a8', lit: 0.6, conifer: 0.25, tower: '#d8b050' },
  tavar: { plaster: ['#c8a878', '#bc9c6c', '#d4b888', '#b08c60', '#c4a070'], roof: ['#3a5a34', '#2e4a2c', '#4a6a3a', '#34502e', '#58704a'], timber: '#5a3a1e', stone: '#9a9078', wall: '#7a5a38', shutter: ['#3a6a3a', '#a88a3a', '#e0e8c0'], pitch: 1.15, framed: true, floors: 2, grass: '#5a8a3a', grass2: '#68964a', dirt: '#8a7a54', pave: '#8a8068', lit: 0.5, conifer: 0.9, tower: '#4a7a3a' },
  momit: { plaster: ['#d8d4cc', '#cdc8be', '#e2ded4', '#c4beb0', '#d4cfc2'], roof: ['#3a4048', '#32383f', '#464c54', '#2e343a', '#505860'], timber: '#6a2a1a', stone: '#a8a8a4', wall: '#8a8a86', shutter: ['#6a2a1a', '#3a5a7a', '#c8b868'], pitch: 0.65, framed: true, floors: 1, grass: '#7a8a5a', grass2: '#86965e', dirt: '#a09478', pave: '#a8a8a4', lit: 0.55, conifer: 0.55, tower: '#3a5a8a' },
  // Когалым: деревенская коммуна — белёные срубы под тёплой соломой, крутой скат, потемневший дуб
  kulag: { plaster: ['#e8e2d4', '#dcd4c0', '#f0ebdd', '#d4c8b0', '#e2dac6'], roof: ['#a8452f', '#9a3c28', '#b4503a', '#8a3424', '#6a2c20'], timber: '#2e2a26', stone: '#8a8478', wall: '#a8503a', shutter: ['#2a4a6a', '#3a5a3a', '#8a3a2a'], pitch: 1.15, framed: true, floors: 2, grass: '#6a9a48', grass2: '#76a652', dirt: '#9a8a64', pave: '#8e8672', lit: 0.4, conifer: 0.1, tower: '#8a3a28' },
  kogal: { plaster: ['#ece0c8', '#e0d2b4', '#f0e6d0', '#d8c8a8', '#e6d8bc'], roof: ['#b89a52', '#a88c48', '#c4a860', '#9a7e40', '#6a4a30'], timber: '#4a3420', stone: '#9a9484', wall: '#b0a890', shutter: ['#2f5a3a', '#8a6a2e', '#6a4a2a'], pitch: 1.1, framed: true, floors: 1, grass: '#74a04a', grass2: '#80aa52', dirt: '#a89268', pave: '#a09478', lit: 0.4, conifer: 0.4, tower: '#7a5a3a' },
  // Эльфборн: светлое дерево и белый камень, серебристо-зелёные крутые крыши, арки, много лиственных крон
  silva: { plaster: ['#8a6a3a', '#7a5a30', '#9a7a44', '#6a4a2c', '#8a7a50'], roof: ['#4f7a34', '#5a8a3a', '#3f6a2e', '#6a9a3e', '#5a7a3a'], timber: '#6a4a2c', stone: '#8a7a5a', wall: '#7a5a3a', shutter: ['#7a8a3a', '#a86a3a', '#8a6a3a'], pitch: 1.4, framed: false, floors: 1, grass: '#4f7a34', grass2: '#5f8a3e', dirt: '#6a5a3a', pave: '#8a7a56', lit: 0.5, conifer: 0.35, tower: '#6a4a2c' },
  elf: { plaster: ['#eef0e4', '#e4ead8', '#f3f0e2', '#dfe6d4', '#e9ecdc'], roof: ['#5a8068', '#4a7470', '#6a8a5a', '#7a9a86', '#8aa0a0'], timber: '#b59a6a', stone: '#c8c6b8', wall: '#d6d4c6', shutter: ['#5d7f5a', '#4a6a70', '#b59a6a'], pitch: 1.4, framed: false, floors: 1, grass: '#6e9a52', grass2: '#7aa65a', dirt: '#a09272', pave: '#cfcbbc', lit: 0.42, conifer: 0.25, tower: '#5a8a7a' },
  alpine: { plaster: ['#efe9dc', '#e6dccb', '#f3eee4', '#d9cfbd', '#e9e1d0'], roof: ['#4a3426', '#5a3e2c', '#3f2c20', '#6a4a34', '#46434a'], timber: '#3a2416', stone: '#8a877e', wall: '#a8a49a', shutter: ['#2f5a3a', '#8a2a22', '#2a4a6a'], pitch: 0.82, framed: true, floors: 1, grass: '#6f8f4e', grass2: '#7a9a56', dirt: '#9a8a6a', pave: '#9a958a', lit: 0.4, conifer: 1, tower: '#3f4a5a' },
  kranz: { plaster: ['#f4f0e8', '#ebe5d8', '#f7f4ee', '#e2dacb', '#efe8da'], roof: ['#4a3426', '#5a3e2c', '#3f2c20', '#3a3a42', '#46434a'], timber: '#3a2416', stone: '#8c877c', wall: '#b8b2a4', shutter: ['#2f5a3a', '#8a2a22', '#2a4a6a'], pitch: 0.85, framed: true, floors: 1, grass: '#6c7656', grass2: '#7a8460', dirt: '#857f72', pave: '#726d64', lit: 0.45, conifer: 1, tower: '#2a3a5a' },
  // Республика Чеафарал: имперский фахверк на нордской земле — светлая штукатурка, тёмные нордские крыши, серый камень
  chea: { plaster: ['#e6dcc4', '#d8cdb0', '#ece3cf', '#cfc4a8'], roof: ['#4a3a2e', '#3f3228', '#55453a', '#394048', '#4a4f54'], timber: '#3a2a1e', stone: '#7e7a72', wall: '#9c978a', shutter: ['#2f4a6a', '#6a2a22', '#3a5a3a'], pitch: 1.1, framed: true, floors: 0, grass: '#6a8348', grass2: '#748d50', dirt: '#a8997a', pave: '#a09886', lit: 0.36, conifer: 0.7, tower: '#3a3f58' },
  // Крайдонианская Лига: береговой город элеонов — светлый известняк, сине-голубые крыши, тёмное дерево у воды
  cray: { plaster: ['#efe9d8', '#e4ddc8', '#f3eee0', '#d9d2bc', '#e9e3d0'], roof: ['#2f4a78', '#3a5a8a', '#27405f', '#4a6a96', '#5a4a3a'], timber: '#3a2a1e', stone: '#9a968a', wall: '#b5b0a2', shutter: ['#1f3a6a', '#2f6a7a', '#6a2a22'], pitch: 0.9, framed: false, floors: 1, grass: '#7a9a56', grass2: '#86a45e', dirt: '#b8a888', pave: '#bdb7a6', lit: 0.4, conifer: 0.3, tower: '#2f4a78' },
  deep: { plaster: ['#7d766c', '#8a8276', '#70695f', '#958c7e'], roof: ['#4f4a45', '#5b5149', '#463f3a'], timber: '#3a2e24', stone: '#5e5850', wall: '#6a645a', shutter: ['#3b3633'], pitch: 0.5, framed: false, floors: 0, grass: '#4a4a3c', grass2: '#525040', dirt: '#5a5246', pave: '#6a645a', lit: 0.75, conifer: 0, tower: '#3a3532' },
  // гномы: пёстрая штукатурка, медные и позеленевшие крыши, высокие узкие дома с башенками
  gnome: { plaster: ['#d9c27a', '#c97a5a', '#7aa3a0', '#e0d0b0', '#b8c9a0', '#d99a6a', '#c9b0d0'], roof: ['#4f8a78', '#5a9a86', '#a8552f', '#3f6a8a', '#8a3a3a', '#b8783a'], timber: '#4a3222', stone: '#8f8a7e', wall: '#a9a394', shutter: ['#2f5a6a', '#8a3a2a', '#d8b040'], pitch: 1.4, framed: false, floors: 1, grass: '#7a9a4c', grass2: '#86a654', dirt: '#b0a07a', pave: '#a89c80', lit: 0.5, conifer: 0.7, tower: '#4f8a78' },
  empire: { plaster: ['#e9dcc0', '#dccca8', '#efe5cf', '#d8c9a6'], roof: ['#a8452f', '#9c3f2c', '#b4553a', '#8f3a2a', '#a04a30', '#6d7d3c'], timber: '#4a3222', stone: '#8f8a7e', wall: '#a9a394', shutter: ['#3f6a4a', '#2f5570', '#7a3b2e'], pitch: 0.95, framed: true, floors: 0, grass: '#6f9b46', grass2: '#7fa84f', dirt: '#b9a57c', pave: '#b1a384', lit: 0.4, conifer: 0.3, tower: '#5c5a78' },
  argus: { plaster: ['#c9c2b0', '#bdb6a4', '#d3ccba', '#b2ab99'], roof: ['#7c3b2e', '#6d3a30', '#874536', '#5d4a3e'], timber: '#33261d', stone: '#7a766c', wall: '#8c867a', shutter: ['#3a3a3a', '#4a3226'], pitch: 0.9, framed: false, floors: 0, grass: '#6a8d47', grass2: '#789a50', dirt: '#a8976f', pave: '#9c9078', lit: 0.3, conifer: 0.35, tower: '#4b4b58' },
  styria: { plaster: ['#8a858f', '#7b7682', '#96919b', '#6f6b76'], roof: ['#3f3d44', '#4a4650', '#38363e', '#524d55', '#45424a'], timber: '#1e1a20', stone: '#3b3840', wall: '#4a4750', shutter: ['#221d22', '#2d2528'], pitch: 1.35, framed: true, floors: 1, grass: '#55683f', grass2: '#4d5e3c', dirt: '#6f675a', pave: '#5b5650', lit: 0.24, conifer: 0.85, tower: '#26222c' },
  church: { plaster: ['#efe9dc', '#e6dfd0', '#f4efe5', '#dcd4c2'], roof: ['#56677f', '#4d5e78', '#64768c', '#d9d3c5'], timber: '#6a6258', stone: '#c9c4b8', wall: '#ddd6c6', shutter: ['#3f5f86', '#2f4a70'], pitch: 0.5, framed: false, floors: 0, grass: '#7aa552', grass2: '#88b05a', dirt: '#d3c8ac', pave: '#ddd4c0', lit: 0.4, conifer: 0.15, tower: '#465a7d' },
  south: { plaster: ['#e8cfa0', '#e6bd8c', '#efdcb8', '#d9a878'], roof: ['#c4683c', '#b85c34', '#cf7446', '#ad5530'], timber: '#6b4a30', stone: '#b7a888', wall: '#c9b48c', shutter: ['#2f6f6a', '#3f7a4a', '#8a4a2a'], pitch: 0.42, framed: false, floors: 0, grass: '#8fa055', grass2: '#a0a95f', dirt: '#cdb488', pave: '#d8c4a0', lit: 0.45, conifer: 0.5, tower: '#a8552f' },
  riflerder: { plaster: ['#9a9790', '#aea7a0', '#c4bcb0', '#a8a096'], roof: ['#53565e', '#696873', '#86766d'], timber: '#493b34', stone: '#8b8680', wall: '#9b968f', shutter: ['#576770', '#55483e'], pitch: 0.88, framed: false, floors: 0, grass: '#8d906d', grass2: '#737851', dirt: '#9b8a73', pave: '#aaa39b', lit: 0.32, conifer: 0.68, tower: '#656570' },
  nezeria: { plaster: ['#e0c49f', '#d2ae89', '#ebd4b0', '#cdb18d'], roof: ['#694c3b', '#855e45', '#756052'], timber: '#694833', stone: '#ab9071', wall: '#c1a989', shutter: ['#365863', '#996947'], pitch: 0.58, framed: false, floors: 0, grass: '#939765', grass2: '#727b51', dirt: '#a48c6a', pave: '#c1aa89', lit: 0.48, conifer: 0.83, tower: '#766154' },
  ofir: { plaster: ['#f1e7d2', '#e9d8bb', '#f4e3c9'], roof: ['#dfc99d', '#cbac7d', '#dabb8d'], timber: '#6f4930', stone: '#b59a74', wall: '#d3b88a', shutter: ['#357979'], pitch: 0.3, framed: false, floors: 0, grass: '#c4aa7a', grass2: '#ab925e', dirt: '#b09363', pave: '#d9c6a0', lit: 0.28, conifer: 0, tower: '#59867c' },
  grotta: { plaster: ['#62586a', '#544d60', '#6f6470'], roof: ['#514b58', '#594f5a', '#49424e'], timber: '#392f3d', stone: '#5d5460', wall: '#514853', shutter: ['#342c39'], pitch: 0.2, framed: false, floors: 0, grass: '#655b63', grass2: '#5a505a', dirt: '#554958', pave: '#807681', lit: 0.95, conifer: 0, tower: '#3e3541' },
  'grotta-surface': { plaster: ['#b2aaaf', '#a69da5', '#c4bcc2'], roof: ['#494653', '#605665', '#514753'], timber: '#3e3745', stone: '#7d747e', wall: '#79717d', shutter: ['#51455c'], pitch: 0.85, framed: false, floors: 0, grass: '#74715f', grass2: '#8a866d', dirt: '#797062', pave: '#a29aa2', lit: 0.65, conifer: 0.7, tower: '#4f4658' },
  noronado: { plaster: ['#d3b68d', '#dfcba9', '#c4aa85', '#ead8b9', '#d8ae86'], roof: ['#b65536', '#b16844', '#c97950', '#a34832'], timber: '#604936', stone: '#a59174', wall: '#bca78a', shutter: ['#3b5f51', '#3b5760', '#774d38'], pitch: 0.36, framed: false, floors: 1, grass: '#8b9861', grass2: '#a7a972', dirt: '#b4a07c', pave: '#c3b397', lit: 0.45, conifer: 0.15, tower: '#ad5b3e' },
  kalt: { plaster: ['#a3a184', '#8f8d72', '#b0ae90', '#8a8a6c'], roof: ['#5d6b3a', '#6b7344', '#54603a', '#7a6a42'], timber: '#3e3524', stone: '#7d7b68', wall: '#7d7b68', shutter: ['#3e3524', '#4a4a30'], pitch: 0.3, framed: false, floors: 0, grass: '#7b8a4a', grass2: '#8a9452', dirt: '#b3a177', pave: '#a39878', lit: 0.3, conifer: 0.4, tower: '#46503a' },
  dctm: { plaster: ['#a87a52', '#8e6442', '#9a6e4a', '#7d5638', '#b2865e'], roof: ['#6e4c34', '#5c3e2a', '#7a563c', '#4d3524', '#2e2932'], timber: '#3a2618', stone: '#484148', wall: '#8a5e3c', shutter: ['#241c20', '#3a241a'], pitch: 0.24, framed: false, floors: 0, grass: '#9a8c58', grass2: '#8e804c', dirt: '#98825a', pave: '#6e5e4d', lit: 0.03, conifer: 0.1, tower: '#28222a' },
  etow: { plaster: ['#ebe5d8', '#e0d9c8', '#f2ede2', '#d4ccb8', '#eae2cf'], roof: ['#4a7060', '#9a6e32', '#3e5e50', '#b0803a', '#344e44'], timber: '#5a4228', stone: '#ded8c8', wall: '#e4decb', shutter: ['#386454', '#9c7234', '#284458'], pitch: 0.72, framed: false, floors: 1, grass: '#58823c', grass2: '#649042', dirt: '#968a68', pave: '#cec6b4', lit: 0.56, conifer: 0.25, tower: '#b0803a' },
  ondr: { plaster: ['#241f28', '#2e2632', '#1d1922', '#382e3c', '#28222c'], roof: ['#1c1824', '#2a2234', '#36283e', '#16141e', '#422436'], timber: '#2a1e1c', stone: '#2e2834', wall: '#221e28', shutter: ['#7a1e28', '#58285a'], pitch: 1.25, framed: false, floors: 1, grass: '#2e4c2a', grass2: '#385830', dirt: '#4c4448', pave: '#38323c', lit: 0.42, conifer: 0.55, tower: '#5a2444' },
  pirt: { plaster: ['#ece8dc', '#e2dccb', '#f4f0e6', '#d4ccb8', '#d8c8a8'], roof: ['#9e543a', '#6e4830', '#4e5a68', '#b06a44', '#3a4a58'], timber: '#3b2a1c', stone: '#a8a090', wall: '#d8d0bc', shutter: ['#3c6878', '#8e382e', '#2a4838'], pitch: 0.78, framed: false, floors: 1, grass: '#748c44', grass2: '#849a4c', dirt: '#c2ae84', pave: '#b8aa8e', lit: 0.58, conifer: 0.15, tower: '#8e382e' },
  nall: { plaster: ['#c8ae82', '#b89c70', '#d4bc92', '#a88c62', '#7a6c64'], roof: ['#9e865c', '#88724c', '#b49a6c', '#746042', '#38343c'], timber: '#5a442a', stone: '#b8a47c', wall: '#b29870', shutter: ['#5c4630', '#2a2428'], pitch: 0.16, framed: false, floors: 0, grass: '#cbb278', grass2: '#bea268', dirt: '#c2a672', pave: '#9c8862', lit: 0.06, conifer: 0.05, tower: '#343038' },
  she: { plaster: ['#ede2cc', '#e4d5b8', '#f2e9d6', '#d8c6a6'], roof: ['#a8442a', '#943822', '#b85838', '#8c321e'], timber: '#5c3c24', stone: '#c8b490', wall: '#c4ad86', shutter: ['#8c2a22', '#3a5442', '#7a5228'], pitch: 0.44, framed: false, floors: 0, grass: '#8ca052', grass2: '#9ba85c', dirt: '#cbb488', pave: '#d4c09c', lit: 0.44, conifer: 0.45, tower: '#9c2824' },
  vuf: { plaster: ['#eef0ea', '#e2e6dc', '#f4f6f0', '#d6dcd0'], roof: ['#3c6478', '#a4543e', '#4a7888', '#8a4632'], timber: '#4c463a', stone: '#b6b8ae', wall: '#c2c4b8', shutter: ['#2f5a6c', '#7a4a38', '#4a6e54'], pitch: 0.48, framed: false, floors: 0, grass: '#7c9a54', grass2: '#8ca65e', dirt: '#c2b698', pave: '#c6c4b8', lit: 0.48, conifer: 0.35, tower: '#3c6478' },
  tos: { plaster: ['#f6efe0', '#efe6d0', '#fcf7ec', '#e8d8ba'], roof: ['#c25a34', '#b04a26', '#cf6e42', '#d49a42'], timber: '#5a3820', stone: '#cfc4ae', wall: '#ded2b8', shutter: ['#3c6a4a', '#2e546e', '#9a462a'], pitch: 0.42, framed: false, floors: 1, grass: '#869e50', grass2: '#96ac58', dirt: '#d0bc92', pave: '#dcd0b4', lit: 0.54, conifer: 0.4, tower: '#d4aa48' },
  okr: { plaster: ['#c8c4bc', '#bab5ac', '#d6d0c6', '#ada89e'], roof: ['#24242a', '#2e2c34', '#1e1e24', '#34323a'], timber: '#3a3430', stone: '#787678', wall: '#626066', shutter: ['#2a2a30', '#5a2a24'], pitch: 0.58, framed: false, floors: 0, grass: '#728c4e', grass2: '#7e9656', dirt: '#9e9688', pave: '#828084', lit: 0.5, conifer: 0.25, tower: '#222228' },
  buv: { plaster: ['#cfc8be', '#bfb8ae', '#dcd6cc', '#b4ada2'], roof: ['#4e2624', '#3a2020', '#5c2c28', '#302428'], timber: '#3a2e2a', stone: '#867e78', wall: '#78706a', shutter: ['#4e2220', '#2a262c'], pitch: 0.54, framed: false, floors: 0, grass: '#748e4e', grass2: '#809858', dirt: '#b2a696', pave: '#989088', lit: 0.38, conifer: 0.2, tower: '#4e2624' },
  lup: { plaster: ['#efeae0', '#f5f0e6', '#e4ded2', '#ece6da'], roof: ['#3a664c', '#4a785c', '#2f543e', '#626a62'], timber: '#5a5244', stone: '#c4beb2', wall: '#d6d0c2', shutter: ['#3a664c', '#58685c'], pitch: 0.5, framed: false, floors: 0, grass: '#7aa552', grass2: '#88b05a', dirt: '#cfc6ac', pave: '#dad2be', lit: 0.42, conifer: 0.15, tower: '#3a664c' },
  osh: { plaster: ['#eae8e2', '#dedcd6', '#f2f0ea', '#c6c4be'], roof: ['#2c303a', '#3a404c', '#523a32', '#262a32'], timber: '#4a443e', stone: '#9a9894', wall: '#b8b4ac', shutter: ['#2c3a50', '#1e2026'], pitch: 0.52, framed: false, floors: 0, grass: '#769a50', grass2: '#84a65a', dirt: '#c6beac', pave: '#c4c0b6', lit: 0.38, conifer: 0.2, tower: '#2c303a' },
  // Джака: тёпло-охристая штукатурка предгорий, базальтовые низы, терракотово-медноватые плоские крыши
  jaka: { plaster: ['#e2caa0', '#d8bc8c', '#c9aa76', '#e8d6b4', '#bfa170'], roof: ['#8c5b3a', '#70442a', '#2c262e', '#a06a42', '#3a2c24'], timber: '#4a321e', stone: '#322b32', wall: '#c9a66b', shutter: ['#2a5864', '#9a6828', '#3a241a'], pitch: 0.2, framed: false, floors: 1, grass: '#a69862', grass2: '#b2a46c', dirt: '#b89a6a', pave: '#b6a27c', lit: 0.52, conifer: 0.08, tower: '#c99848' },
  // Ятаган: горно-террасный дзёкамати — дварфийский камень внизу, белёные ярусы и сливово-синие крыши
  yatagan: { plaster: ['#ede6da', '#e0d6c6', '#cfc4b0', '#f3ede2', '#bfb4a0'], roof: ['#342230', '#4d1b36', '#252630', '#5b1e3f', '#1c1d24'], timber: '#3c251d', stone: '#3a3c42', wall: '#504e56', shutter: ['#4d1b36', '#3c251d', '#d8b468'], pitch: 0.85, framed: true, floors: 1, grass: '#6e8c54', grass2: '#7a985c', dirt: '#988c74', pave: '#908e92', lit: 0.58, conifer: 0.72, tower: '#4d1b36' },
  // Ноксворд: известняковые низы, светлая штукатурка, патинированная зелёная медь крыш и навесов
  noks: { plaster: ['#e8e2d2', '#ded6c2', '#f0ebdc', '#d2c9b4', '#e4dcc8'], roof: ['#3c6e5c', '#4a7e68', '#2e584a', '#568872', '#46505a'], timber: '#4a3624', stone: '#aca492', wall: '#c2baa6', shutter: ['#3c6e5c', '#2a4a5e', '#b89642'], pitch: 0.92, framed: true, floors: 1, grass: '#6d964e', grass2: '#7ba458', dirt: '#a89b7c', pave: '#b4ad9a', lit: 0.62, conifer: 0.45, tower: '#3c6e5c' },
  // Орда Красного Клыка: красная глина и саман, плоские террасы со спусками, ржавый песчаник
  orda: { plaster: ['#b8684c', '#a4523b', '#c47a58', '#8e4c36', '#cc8c66'], roof: ['#944e38', '#7d402e', '#a85e44', '#6b3626', '#563226'], timber: '#4a3020', stone: '#6e4234', wall: '#9a503a', shutter: ['#3a241a', '#b8684c', '#cf7954'], pitch: 0.16, framed: false, floors: 0, grass: '#9c7848', grass2: '#ab8450', dirt: '#a46b4c', pave: '#9e7054', lit: 0.36, conifer: 0.04, tower: '#a4523b' },
  // Одзукава (Дэдзима / Служба двух башен): белёная глина, мокрый кедр, серая черепица, тусклая латунь
  odzukava: { plaster: ['#d5c6aa', '#dfd2b8', '#c8b89a', '#e4dac2', '#bfb090'], roof: ['#434e52', '#3a4448', '#4e595e', '#353e42', '#565048'], timber: '#493a2e', stone: '#545a5e', wall: '#5e6468', shutter: ['#493a2e', '#a77541', '#434e52'], pitch: 0.72, framed: true, floors: 1, grass: '#6b8856', grass2: '#789460', dirt: '#9e9278', pave: '#8f9290', lit: 0.56, conifer: 0.55, tower: '#a77541' },
  // Горы Века (Лхаса / Обет дороги): белёные откосы, красные кровли монастырей и шифер долин, тёмные карнизы
  veka: { plaster: ['#eee1c5', '#e5d6b6', '#f3ead4', '#d8c7a4', '#ebe0c6'], roof: ['#752f33', '#465b6a', '#624039', '#374d49', '#5a4a42'], timber: '#614426', stone: '#7a7e82', wall: '#dfd2b6', shutter: ['#752f33', '#374d49', '#614426'], pitch: 0.42, framed: true, floors: 1, grass: '#768c52', grass2: '#82965c', dirt: '#9e927a', pave: '#9e9a90', lit: 0.46, conifer: 0.82, tower: '#752f33' },
  // Дзань Цинь (Двор двусторонней печати): охристая штукатурка, тёмное промасленное дерево, бордово-грушевая резьба и бирюзовые тенты
  dzan: { plaster: ['#d9c08e', '#cfb27c', '#e2cca0', '#c4a46c', '#d5ba88'], roof: ['#3f464c', '#4a3536', '#335356', '#353a3e', '#563938'], timber: '#34261c', stone: '#7a7872', wall: '#b8a27c', shutter: ['#6d2d34', '#2e7278', '#34261c'], pitch: 0.62, framed: true, floors: 1, grass: '#708d50', grass2: '#7c9858', dirt: '#a08c68', pave: '#9c9282', lit: 0.5, conifer: 0.62, tower: '#6d2d34' }
}

// ---------- сборка геометрии: плоские грани, цвет в вершинах ----------
type V3 = [number, number, number]
const colors = new Map<string, THREE.Color>()
const C = (hex: string): THREE.Color => {
  let c = colors.get(hex)
  if (!c) colors.set(hex, (c = new THREE.Color(hex)))
  return c
}
// Стены и бруски собраны с гранями в разные стороны, а отступ тени идёт по нормали: у вывернутых он уходил внутрь стены,
// и освещённая солнцем стена ложилась в собственную тень рябью. Отступаем всегда к свету.
{
  const from = 'shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );'
  const chunk = THREE.ShaderChunk.shadowmap_vertex
  if (chunk.includes(from)) THREE.ShaderChunk.shadowmap_vertex = chunk.replace(from, 'shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * ( ( directionalShadowMatrix[ i ] * vec4( shadowWorldNormal, 0.0 ) ).z > 0.0 ? - 1.0 : 1.0 ) * directionalLightShadows[ i ].shadowNormalBias, 0 );')
}
export class Bucket {
  p: number[] = []
  c: number[] = []
  uv: number[] = []
  /** атлас фасадов: (u, v, слой стены, слой проёма + 1) и (дерево, ставни, зерно) на вершину — см. city3d/atlas.ts */
  f: number[] = []
  t: number[] = []
  /** Треугольник с плиткой атласа; ks — светотень по вершинам (тень под карнизом и у земли) */
  triF(a: V3, b: V3, d: V3, col: string, ks: [number, number, number], fac: number[], tint: [number, number, number]): void {
    const need = this.p.length / 3
    while (this.f.length < need * 4) this.f.push(0, 0, 0, 1)
    while (this.t.length < need * 3) this.t.push(0, 0, 0)
    this.tri(a, b, d, col)
    const q = C(col), from = this.c.length - 9
    for (let i = 0; i < 3; i++) { this.c[from + i * 3] = q.r * ks[i]; this.c[from + i * 3 + 1] = q.g * ks[i]; this.c[from + i * 3 + 2] = q.b * ks[i] }
    this.f.push(...fac)
    this.t.push(...tint, ...tint, ...tint)
  }
  tri(a: V3, b: V3, d: V3, col: string, k = 1, uva?: number[]): void {
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2])
    const q = C(col)
    for (let i = 0; i < 3; i++) this.c.push(q.r * k, q.g * k, q.b * k)
    // uv держим ровно по вершинам: иначе одна коробка без uv в слое черепицы сдвигает фактуру всех следующих крыш
    if (uva) {
      const need = (this.p.length / 3 - 3) * 2
      while (this.uv.length < need) this.uv.push(0, 0)
      this.uv.push(...uva)
    } else if (this.uv.length) this.uv.push(a[0] / 2.4, a[2] / 2.4, b[0] / 2.4, b[2] / 2.4, d[0] / 2.4, d[2] / 2.4)
  }
  quad(a: V3, b: V3, d: V3, e: V3, col: string, k = 1): void {
    this.tri(a, b, d, col, k)
    this.tri(a, d, e, col, k)
  }
  /** Коробка: x,z — центр, y — низ, поворот rot вокруг вертикали */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, rot = 0): void {
    const co = Math.cos(rot) / 2, si = Math.sin(rot) / 2
    const P = (u: number, v: number, h: number): V3 => [x + u * sx * co - v * sz * si, y + h * sy, z + u * sx * si + v * sz * co]
    const a = P(-1, -1, 0), b = P(1, -1, 0), d = P(1, 1, 0), e = P(-1, 1, 0), f = P(-1, -1, 1), g = P(1, -1, 1), h = P(1, 1, 1), i = P(-1, 1, 1)
    this.quad(a, b, g, f, col, 0.92)
    this.quad(b, d, h, g, col, 1)
    this.quad(d, e, i, h, col, 0.92)
    this.quad(e, a, f, i, col, 1)
    this.quad(f, g, h, i, col, 1.05)
  }
  /** Тело вращения (r2 = 0 — конус, n = 4 — пирамида) */
  cyl(x: number, y: number, z: number, r: number, h: number, n: number, col: string, r2 = r, cap = true, rot = 0): void {
    for (let i = 0; i < n; i++) {
      const a0 = rot + (i / n) * Math.PI * 2, a1 = rot + ((i + 1) / n) * Math.PI * 2
      const A: V3 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], B: V3 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r]
      const D: V3 = [x + Math.cos(a1) * r2, y + h, z + Math.sin(a1) * r2], E: V3 = [x + Math.cos(a0) * r2, y + h, z + Math.sin(a0) * r2]
      if (r2 > 0) this.quad(A, B, D, E, col)
      else this.tri(A, B, D, col)
      if (cap && r2 > 0) this.tri([x, y + h, z], E, D, col, 1.05)
    }
  }
  geometry(): THREE.BufferGeometry | null {
    if (!this.p.length) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    while (this.uv.length && this.uv.length < (this.p.length / 3) * 2) this.uv.push(0, 0)
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    if (this.f.length) {
      while (this.f.length < (this.p.length / 3) * 4) this.f.push(0, 0, 0, 1)
      while (this.t.length < (this.p.length / 3) * 3) this.t.push(0, 0, 0)
      g.setAttribute('aFac', new THREE.Float32BufferAttribute(this.f, 4))
      g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.t, 3))
    }
    g.computeVertexNormals()
    return g
  }
}

const hashOf = (s: string): number => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7)
const rng = (seed: number) => (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mixHex = (a: string, b: string, t: number): string => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()

function noise2(seed: number): (x: number, y: number) => number {
  const P = new Uint8Array(512), R = rng(seed), V = new Float32Array(256)
  for (let i = 0; i < 256; i++) { P[i] = i; V[i] = R() }
  for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = P[i]; P[i] = P[j]; P[j] = t }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i]
  const at = (x: number, y: number): number => V[P[(P[x & 255] + y) & 255]]
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
    return at(xi, yi) * (1 - u) * (1 - v) + at(xi + 1, yi) * u * (1 - v) + at(xi, yi + 1) * (1 - u) * v + at(xi + 1, yi + 1) * u * v
  }
}

type P2 = [number, number]
export const ringOf = (flat: number[], k: number, from = 0): P2[] => {
  const out: P2[] = []
  for (let i = from; i + 1 < flat.length; i += 2) out.push([flat[i] / k, flat[i + 1] / k])
  return out
}
export const areaOf = (r: P2[]): number => r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y }, 0) / 2
export const centerOf = (r: P2[]): P2 => { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1] } return [x / r.length, y / r.length] }

/** Отрезать часть контура по прямой v = 0: оставить sign·v ≥ 0 (контур в координатах u, v) */
function clipHalf(r: P2[], sign: number): P2[] {
  const out: P2[] = []
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length]
    const da = a[1] * sign, db = b[1] * sign
    if (da >= 0) out.push(a)
    if (da > 0 !== db > 0 && da !== db) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, 0])
    }
  }
  return out
}
/** Контур наружу (свес крыши); на острых углах сдвиг ограничен */
function grow(r: P2[], d: number): P2[] {
  const o = areaOf(r) > 0 ? 1 : -1
  return r.map((p, i) => {
    const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length]
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1
    const n1: P2 = [((p[1] - a[1]) / l1) * o, (-(p[0] - a[0]) / l1) * o], n2: P2 = [((b[1] - p[1]) / l2) * o, (-(b[0] - p[0]) / l2) * o]
    const m: P2 = [n1[0] + n2[0], n1[1] + n2[1]]
    const ml = Math.hypot(m[0], m[1]) || 1
    const k = Math.min(1.6, 1 / Math.max(0.35, (m[0] * n1[0] + m[1] * n1[1]) / ml))
    return [p[0] + (m[0] / ml) * d * k, p[1] + (m[1] / ml) * d * k]
  })
}

function softDot(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  d.addColorStop(0, 'rgba(255,255,255,1)')
  d.addColorStop(0.35, 'rgba(255,255,255,.45)')
  d.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = d
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

export interface CityWorld {
  scene: THREE.Scene
  sun: THREE.DirectionalLight
  center: P2
  radius: number
  /** Ширина и высота плана в метрах — для мини-карты */
  size: P2
  /** Метров на единицу плана */
  k: number
  heightAt: (x: number, z: number) => number
  /** Можно ли стоять в этой точке (и на какой высоте настил) */
  walkable: (x: number, z: number) => boolean
  deckAt: (x: number, z: number) => number | null
  floorAt: (x: number, z: number, y: number) => number | null
  pick: (o: THREE.Vector3, d: THREE.Vector3) => number | null
  buildingTop: (i: number) => [number, number, number] | null
  spawn: () => P2
  weather: Weather[]
  opening: (camera: THREE.PerspectiveCamera, target: THREE.Vector3) => void
  streetView: (camera: THREE.PerspectiveCamera) => void
  setTime: (hour: number, focus: THREE.Vector3, weather?: Weather, effects?: boolean) => void
  /** Экспозиция кадра для текущего времени суток */
  exposure: () => number
  tick: (dt: number, t: number, cam: THREE.Camera) => void
  /** Достроились детали: нужно обновить тени */
  takeDirty: () => boolean
  setLabels: (on: boolean) => void
  /** Подписи и метки: все места на этой карте, в том числе созданные автором */
  setPlaces: (list: CityPlace[]) => void
  setMarks: (on: boolean) => void
  /** Подсветка здания при наведении и выборе */
  setHighlight: (hover: number | null, selected: number | null) => void
  pickPerson: (o: THREE.Vector3, d: THREE.Vector3) => PersonInfo | null
  /** Тап/клик по воротам: открыть или закрыть их вручную. true — луч попал в ворота */
  toggleGate: (o: THREE.Vector3, d: THREE.Vector3) => boolean
  /** Кто из жителей впереди заговаривает (реплика и точка над головой) */
  speak: (o: THREE.Vector3, d: THREE.Vector3, range: number, t: number) => Speech | null
  census: { race: Race; count: number }[]
  stages: import('./city3dLife').Life['stages']
  setNews: import('./city3dLife').Life['setNews']
  crying: import('./city3dLife').Life['crying']
  dispose: () => void
}

export interface CityPlace { id: string; name: string; x: number; y: number; building?: number | null }

export interface CityBuildOptions {
  mobile: boolean
  maxTexture: number
  places: CityPlace[]
  state: string
  culture: string
  gov?: string
  population?: string
  economy?: string
  good?: string
  heraldry?: Heraldry
  /** Вести глашатаев на выбранную дату */
  news?: HeraldNews[]
  settlement?: NonNullable<Province['settlement']>['type']
  /** Здесь идёт бой: жители попрятались, прилавки убраны, вдоль линии боя нет деревьев */
  battle?: { path: P2[]; clear: number; /** Осада: открыты ли ворота сейчас */ gates?: () => boolean; /** Склоны ущелья: добавка к высоте земли */ rise?: (x: number, z: number) => number }
}

export function pixelsPerMeter(plan: CityPlan): number {
  const scene = plan.scene
  if (scene?.ppm) return scene.ppm
  if (scene?.metric && Number.isFinite(scene.s) && scene.s > 0) return scene.s
  // У старых планов s — коэффициент упаковки; масштаб оценивается по площади дома.
  const areas = plan.buildings.map((b) => Math.abs(areaOf(ringOf(b, 1, 2)))).sort((a, b) => a - b)
  const med = areas[areas.length >> 1] || 300
  return Math.max(0.6, Math.min(Math.sqrt(med / 62), 12))
}

const compactStyles = new Set([
  'empire', 'argus', 'harn', 'garef', 'temer', 'redan', 'uuna', 'gren', 'mgn', 'reich',
  'south', 'kaya', 'lrsv', 'lyria', 'kagia', 'she', 'tos', 'noks', 'kalt', 'noronado', 'ofir',
  'jaka', 'yatagan', 'dctm', 'nall', 'etow', 'gnome', 'kulag', 'momit'
])
const openStyles = new Set(['orda', 'elf', 'silva', 'olek', 'krec', 'kogal', 'tavar', ...Object.keys(modOrcCamp.campStyles), ...Object.keys(modUgluk.uglukStyles)])

export function buildCity(plan: CityPlan, seedName: string, opts: CityBuildOptions): CityWorld {
  const S: PlanScene = plan.scene ?? { s: 1, style: 'empire', forest: 0.1, tower: 7.6, droof: [], citadel: -1, dist: [], water: [], fields: [], greens: [], squares: [], walls: [], roads: [], rivers: [], planks: [] }
  const forestCover = S.style === 'silva' ? Math.max(S.forest, 0.45) : S.forest
  const style0 = STYLES[S.style] ?? STYLES.empire
  // чёрный базальт — примета отдельных стран мира; у обычного пустынного города камень песчаный
  const st = S.pattern && !S.world && S.style === 'jaka' ? { ...style0, stone: '#a38a66' } : style0
  const R = rng(hashOf(seedName) + 1)
  const type = opts.settlement ?? (plan.buildings.length < 60 ? 'village' : 'town')
  const rural = S.scale ? S.scale === 'village' : type === 'village' || type === 'fishing'
  const port = type === 'port'
  const enclosed = type === 'castle' || type === 'temple' || type === 'tower'
  const insetLimit = S.metric || (!rural && compactStyles.has(S.style)) ? 0.18 : rural || openStyles.has(S.style) ? 0.4 : 0.25
  const mainWidth = rural ? (type === 'fishing' ? 4 : 5) : enclosed ? 5 : port ? 8 : 6
  const laneWidth = rural || enclosed || compactStyles.has(S.style) ? 2.4 : port ? 3.8 : 3
  const k = pixelsPerMeter(plan)
  const W = plan.w / k, H = plan.h / k
  const allPts = plan.buildings.flatMap((b) => ringOf(b, k, 2))
  const center: P2 = allPts.length ? centerOf(allPts) : [W / 2, H / 2]
  const radius = Math.max(30, Math.sqrt(allPts.reduce((m, p) => Math.max(m, (p[0] - center[0]) ** 2 + (p[1] - center[1]) ** 2), 0)))
  // город на вершине (Высокогорное Княжество): платформа радиуса RP вокруг скалы R0, ниже края — обрыв на DROP
  const kranz = S.style === 'kranz'
  // край платформы — по плотной застройке (хутора и пашни за ней остаются на склонах внизу или убираются)
  const coreR = (() => {
    const d = plan.buildings.map((b) => { const c = centerOf(ringOf(b, k, 2)); return Math.hypot(c[0] - center[0], c[1] - center[1]) }).sort((a, b) => a - b)
    return d.length ? d[Math.floor(d.length * 0.82)] : radius
  })()
  const RP = Math.min(radius, coreR) + 12
  const DROP = Math.min(330, Math.max(180, RP * 1.1))
  const R0 = Math.max(16, RP * 0.24)
  const PEAK = Math.max(60, RP * 0.75)

  // Сохраняем фасады рядов. Тут резерв на округление плана и стык кровель.
  const inset = (r: P2[]): P2[] => {
    const a = areaOf(r)
    if (Math.abs(a) < 18) return r
    const q = grow(r, -insetLimit)
    return Math.abs(areaOf(q)) > Math.abs(a) * 0.8 && areaOf(q) * a > 0 ? q : r
  }
  const blds = plan.buildings.map((b) => { const r = ringOf(b, k, 2); return { d: b[0], special: b[1] === 1, r: b[1] === 1 ? r : inset(r) } })
  const dists = S.dist.map((f) => ringOf(f, k))
  const waters = S.water.map((f) => ringOf(f, k))
  const fields = kranz ? [] : S.fields.map((f) => ringOf(f, k))
  const greens = S.greens.map((f) => ringOf(f, k))
  // город на вершине: площади, что оказались на скале посреди платформы, не нужны — рынок и жителей там не будет
  const squares = S.squares.map((f) => ringOf(f, k)).filter((r) => { if (!kranz) return true; const c = centerOf(r); return Math.hypot(c[0] - center[0], c[1] - center[1]) > R0 * 1.35 })
  const lines = (l: PlanLine[]): { r: P2[]; w: number }[] => l.map((q) => ({ r: ringOf(q.r, k), w: q.w / k }))
  const roads = joinRoads(lines(S.roads)), rivers = lines(S.rivers), planks = lines(S.planks), bridges = lines(S.bridges ?? []), wallLines = lines(S.walls)
  const noronado = S.style === 'noronado'
  const orcCamp = Object.hasOwn(modOrcCamp.campStyles, S.style)
  const ugluk = Object.hasOwn(modUgluk.uglukStyles, S.style)
  const abandoned = !!S.ruins && (orcCamp || ugluk || S.style === 'nezeria')
  const bowlMark = ugluk ? plan.landmarks?.find(({ name }) => name === modUgluk.uglukNames.bowl) : undefined
  const bowlFootprint = bowlMark ? blds[bowlMark.b]?.r : undefined
  const bowlCenter = bowlFootprint ? centerOf(bowlFootprint.slice(0, -1)) : null
  const bowlRadius = bowlFootprint ? modUgluk.bowlRadius(bowlFootprint) : 1
  const bowlDepth = (x: number, z: number) => bowlCenter
    ? 5 * (1 - smooth(0.52, 0.96, Math.hypot(x - bowlCenter[0], z - bowlCenter[1]) / bowlRadius)) : 0
  const ofir = S.style === 'ofir'
  const grotta = S.style === 'grotta'
  const deep = S.style === 'deep' || grotta
  const stoneHarbor = noronado || ofir
  const harborShore = stoneHarbor && planks.some((q) => q.w >= 8) ? waters[0] : null
  const squareCenter = harborShore && squares.length ? centerOf(squares[0]) : null
  const citadelWall = harborShore ? wallLines[S.citadel] : null
  const fort = citadelWall ? centerOf(citadelWall.r) : null

  const trace = (g: CanvasRenderingContext2D, r: P2[], close = true): void => {
    g.beginPath()
    r.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    if (close) g.closePath()
  }

  // ---------- маски: вода и застройка → сетка высот ----------
  const MS = 512
  const canvasMask = (paint: (g: CanvasRenderingContext2D) => void, passes: number, rad: number): Float32Array => {
    const c = document.createElement('canvas')
    c.width = c.height = MS
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.scale(MS / W, MS / H)
    g.fillStyle = g.strokeStyle = '#fff'
    g.lineCap = g.lineJoin = 'round'
    paint(g)
    const d = g.getImageData(0, 0, MS, MS).data
    let a = new Float32Array(MS * MS)
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255
    // размытие прямоугольником: ctx.filter на телефонах Safari не работает
    let b = new Float32Array(MS * MS)
    for (let p = 0; p < passes; p++) {
      for (let y = 0; y < MS; y++) { let s = a[y * MS] * (2 * rad + 1); for (let x = -rad; x < MS; x++) { if (x + rad < MS) s += a[y * MS + x + rad]; else s += a[y * MS + MS - 1]; if (x - rad - 1 >= 0) s -= a[y * MS + x - rad - 1]; else s -= a[y * MS]; if (x >= 0) b[y * MS + x] = s / (2 * rad + 1) + 0 } }
      ;[a, b] = [b, a]
      for (let x = 0; x < MS; x++) { let s = a[x] * (2 * rad + 1); for (let y = -rad; y < MS; y++) { if (y + rad < MS) s += a[(y + rad) * MS + x]; else s += a[(MS - 1) * MS + x]; if (y - rad - 1 >= 0) s -= a[(y - rad - 1) * MS + x]; else s -= a[x]; if (y >= 0) b[y * MS + x] = s / (2 * rad + 1) } }
      ;[a, b] = [b, a]
    }
    return a
  }
  const sampler = (m: Float32Array) => (x: number, z: number): number => {
    const u = Math.max(0, Math.min(MS - 1.001, (x / W) * MS)), v = Math.max(0, Math.min(MS - 1.001, (z / H) * MS))
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j
    return (m[j * MS + i] * (1 - fu) + m[j * MS + i + 1] * fu) * (1 - fv) + (m[(j + 1) * MS + i] * (1 - fu) + m[(j + 1) * MS + i + 1] * fu) * fv
  }
  const earth = S.earth && S.earth.length >= 6 ? ringOf(S.earth, k) : null
  const earthCoversFrame = earth ? [[0, 0], [W, 0], [0, H], [W, H], [W / 2, 0], [W / 2, H], [0, H / 2], [W, H / 2]].every((p) => pointIn(p as P2, earth)) : true
  const hasWater = waters.length > 0 || rivers.length > 0 || (!!earth && !earthCoversFrame && !kranz)
  const waterIn = hasWater
    ? sampler(canvasMask((g) => {
        // море за берегом: весь кадр — вода, суша вырезается контуром
        if (earth) {
          g.fillRect(0, 0, W, H)
          g.fillStyle = '#000'
          trace(g, earth)
          g.fill()
          g.fillStyle = '#fff'
        }
        waters.forEach((r) => { trace(g, r); g.fill() })
        rivers.forEach((q) => { trace(g, q.r, false); g.lineWidth = q.w; g.stroke() })
      }, rivers.length ? 1 : 2, rivers.length ? 1 : 2))
    : () => 0
  const townAt = sampler(canvasMask((g) => {
    blds.forEach((b) => { trace(g, b.r); g.fill() })
    dists.forEach((r) => { trace(g, r); g.fill() })
    wallLines.forEach((q) => { trace(g, q.r); g.fill() })
    fields.forEach((r) => { trace(g, r); g.fill() })
    roads.forEach((q) => { trace(g, q.r, false); g.lineWidth = Math.max(8, q.w * 2); g.stroke() })
  }, 3, 14))

  // город на вершине: края карты должны скрывать горы, поэтому земля уходит далеко за платформу
  const margin = Math.max(350, Math.max(W, H) * 0.6, kranz ? DROP * 3.2 : 0)
  const x0 = -margin, z0 = -margin, EW = W + margin * 2, EH = H + margin * 2
  const hillAmp = S.rocky ? 46 : S.hills ? 20 : 7
  // лес и горы стоят там, где они на карте мира; за краем сетки продолжается её крайняя клетка
  const env = S.env && !kranz && !deep ? S.env : null
  const envAt = (line: string, x: number, z: number): number => {
    const q = env!, u = Math.max(0, Math.min(q.n - 1.001, (x - q.c[0] / k) / q.k + (q.n - 1) / 2)), v = Math.max(0, Math.min(q.n - 1.001, (z - q.c[1] / k) / q.k + (q.n - 1) / 2))
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * q.n + i, d = (n: number): number => (line.charCodeAt(n) - 48) / 9
    return (d(o) * (1 - a) + d(o + 1) * a) * (1 - b) + (d(o + q.n) * (1 - a) + d(o + q.n + 1) * a) * b
  }
  const woodAt = (x: number, z: number): number => env ? envAt(env.f, x, z) : 0
  const peakAt = (x: number, z: number): number => env ? envAt(env.m, x, z) : 0
  const peakMax = env ? Math.max(...[...env.m].map(Number)) / 9 : 0
  const n1 = noise2(hashOf(seedName) + 3)
  // реальный рельеф карты мира из plan.scene.terrain (если передан при генерации)
  const T = S.terrain
  const worldH = (x: number, z: number): number => {
    if (!T || !T.h?.length) return 0
    const dxW = (x - (S.middle ? S.middle[0] / k : center[0])) / T.mPerWorld
    const dzW = (z - (S.middle ? S.middle[1] / k : center[1])) / T.mPerWorld
    const u = dxW / T.stepW + (T.gridN - 1) / 2
    const v = dzW / T.stepW + (T.gridN - 1) / 2
    const i = Math.max(0, Math.min(T.gridN - 2, Math.floor(u)))
    const j = Math.max(0, Math.min(T.gridN - 2, Math.floor(v)))
    const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j))
    const h00 = T.h[j * T.gridN + i], h10 = T.h[j * T.gridN + i + 1]
    const h01 = T.h[(j + 1) * T.gridN + i], h11 = T.h[(j + 1) * T.gridN + i + 1]
    const val = (h00 * (1 - fu) + h10 * fu) * (1 - fv) + (h01 * (1 - fu) + h11 * fu) * fv
    const hScale = T.cls >= 4 ? 2.5 : S.hills ? 2.0 : 1.5
    return (val - T.h0) * hScale
  }
  const kz = S.kranz
  const kzPeak = kz ? { cx: kz.peak.cx / k, cy: kz.peak.cy / k, r: kz.peak.r / k, h: kz.peak.h, poly: ringOf(kz.peak.poly, k) } : null
  const kzTerraces = kz ? kz.terraces.map((t) => ({ name: t.name, h: t.h, r: ringOf(t.r, k) })) : []
  const kzLifts = kz ? kz.lifts.map((l) => ({ name: l.name, main: !!l.main, top: [l.top[0] / k, l.top[1] / k] as P2, bot: [l.bot[0] / k, l.bot[1] / k] as P2 })) : []
  const kzStairs = kz ? { pts: ringOf(kz.stairs.pts, k), gates: kz.stairs.gates.map(([x, y, a]) => [x / k, y / k, a]) } : null
  const polyDist2 = (p: P2, poly: P2[], closed = true): number => {
    let m = 1e9
    const n = closed ? poly.length : poly.length - 1
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length]
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy
      const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0
      m = Math.min(m, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy))
    }
    return m
  }
  // Набережная — дело города: у деревень берег остаётся травяным.
  const quays = hasWater && rivers.length && !deep && !kranz && !rural && blds.length >= (S.pattern ? 90 : 170) ? (() => {
    const rings = wallLines.map((q) => q.r).filter((r) => r.length > 4 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 8)
    return quayRuns(rivers, (x, z) => x > 3 && z > 3 && x < W - 3 && z < H - 3 && (rings.length ? rings.some((r) => pointIn([x, z], r)) && wallLines.every((q) => polyDist2([x, z], q.r, false) > q.w / 2 + 2.4) : townAt(x, z) > 0.22))
  })() : []
  const quayGap = quays.length ? Math.max(1.2, Math.max(W, H) / 470 + 0.3) : 0
  /** Метры от кромки: меньше нуля — вода, 1e9 — набережной рядом нет */
  const quayCells = new Map<number, [P2, P2][]>()
  for (const { edge, land } of quays) edge.forEach((p, i) => { const key = Math.floor(p[0] / 12) * 4099 + Math.floor(p[1] / 12), c = quayCells.get(key); c ? c.push([p, land[i]]) : quayCells.set(key, [[p, land[i]]]) })
  const quayAt = (x: number, z: number): number => {
    if (!quays.length) return 1e9
    let best = 1e9, out = 1e9
    const i = Math.floor(x / 12), j = Math.floor(z / 12)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [p, n] of quayCells.get((i + a) * 4099 + j + b) ?? []) {
      const dx = x - p[0], dz = z - p[1], d = dx * dx + dz * dz
      if (d < best && Math.abs(dx * -n[1] + dz * n[0]) < 2.6) { best = d; out = dx * n[0] + dz * n[1] }
    }
    return out
  }
  // за краем плана берег и река продолжаются извилисто, а не прямой полосой от крайнего пикселя маски
  const waterAt = (x: number, z: number): number => {
    const d = Math.max(0, -x, x - W, -z, z - H)
    if (d <= 0 || !hasWater) return waterIn(x, z)
    const k = Math.min(d, margin * 1.2)
    const ox = (n1(x * 0.0035 + 13, z * 0.0035 + 7) - 0.5) * k * 1.7 + (n1(x * 0.012 + 3, z * 0.012 + 51) - 0.5) * k * 0.5
    const oz = (n1(x * 0.0035 + 91, z * 0.0035 + 37) - 0.5) * k * 1.7 + (n1(x * 0.012 + 77, z * 0.012 + 19) - 0.5) * k * 0.5
    return waterIn(Math.max(0, Math.min(W, x)) + ox, Math.max(0, Math.min(H, z)) + oz)
  }
  // горы вокруг города: начинаются за краем плана и растут к горизонту (не для пещер и Кулагона)
  const mtnOn = !kranz && !deep
  const mAmp = mtnOn ? margin * (env ? (peakMax > 0.45 ? 0.42 : peakMax > 0.2 ? 0.26 : 0.1) : S.rocky ? 0.42 : S.hills ? 0.24 : 0.1) : 0
  const SKIRT = mtnOn ? Math.max(EW, EH) * 0.45 : 0
  const mtnW = (x: number, z: number): number => { const d = Math.max(0, -x, x - W, -z, z - H); return env ? smooth(margin * 0.08, margin * 1.3, d) * (peakMax > 0.2 ? 0.1 + 0.9 * smooth(0.08, 0.6, peakAt(x, z)) : 1) : smooth(margin * 0.45, margin * 1.6, d) }
  const mtn = (x: number, z: number): number => {
    const w = mtnW(x, z)
    if (w <= 0) return 0
    const f0 = 1 / Math.max(170, margin * 0.6)
    let a = 0, amp = 1, fr = f0, prev = 1
    for (let o = 0; o < 4; o++) {
      let r = 1 - Math.abs(2 * n1(x * fr + 300 + o * 17, z * fr + 500 - o * 13) - 1)
      r *= r
      a += r * amp * prev
      prev = Math.min(1, r * 1.5 + 0.15)
      amp *= 0.5
      fr *= 2.1
    }
    // перевалы и долины: кольцо гор не сплошное
    const gap = 0.4 + 0.6 * smooth(0.3, 0.62, n1(x * f0 * 0.4 + 70, z * f0 * 0.4 + 90))
    // к воде горы спускаются полого
    let wb = 0
    if (hasWater) {
      const d = margin * 0.28, e = d * 0.4
      wb = (waterAt(x - d, z) + waterAt(x + d, z) + waterAt(x, z - d) + waterAt(x, z + d) + waterAt(x - e, z - e) + waterAt(x + e, z + e) + waterAt(x - e, z + e) + waterAt(x + e, z - e)) / 8
    }
    return mAmp * w * gap * (0.16 + 1.25 * a) * (1 - smooth(0, 0.55, wb))
  }
  const harborRise = (distance: number): number => 46 * smooth(9, Math.max(125, coreR), distance)
  const squareHeight = harborShore && squareCenter ? harborRise(polyDist2(squareCenter, harborShore, true)) : 0
  // Пологие ступени на подходе к замку. Особые скалы, подземелья и портовые террасы имеют свой профиль.
  const keep = !kranz && !deep && !harborShore && !orcCamp && !ugluk ? wallLines[S.citadel]?.r : undefined
  const summit = keep?.length ? centerOf(keep) : null
  const hillRadius = summit && keep ? Math.max(12, ...keep.map(([x, z]) => Math.hypot(x - summit[0], z - summit[1]))) : 0
  const slope = Math.max(62, Math.min(155, hillRadius * 2.8))
  // Перевалы: за краем плана дорога идёт долиной, горы расступаются вдоль неё до самого горизонта.
  const outward = roads.flatMap(({ r }) => {
    const off = ([x, z]: P2): boolean => x < 0 || z < 0 || x > W || z > H
    const tail = r.length > 1 ? [[...r].reverse(), r] : []
    return tail.flatMap((q) => {
      const end = q[q.length - 1], gap = Math.min(end[0], W - end[0], end[1], H - end[1])
      if (gap > 0.16 * Math.min(W, H)) return []
      const own = q.filter(off), a = own.length > 3 ? Math.atan2(end[1] - own[own.length - 4][1], end[0] - own[own.length - 4][0]) : Math.atan2(end[1] - center[1], end[0] - center[0])
      const far = [...own.filter((_, i) => i % 3 === 0), end] as P2[]
      for (let d = 60; d < margin * 3.2; d += 60) far.push([end[0] + Math.cos(a) * d, end[1] + Math.sin(a) * d])
      return [far]
    })
  })
  const PN = 144, pX = x0 - SKIRT, pZ = z0 - SKIRT, pW = EW + SKIRT * 2, pH = EH + SKIRT * 2
  const passGrid = mtnOn && outward.length ? new Float32Array(PN * PN) : null
  if (passGrid) for (let j = 0; j < PN; j++) for (let i = 0; i < PN; i++) {
    const x = pX + (i / (PN - 1)) * pW, z = pZ + (j / (PN - 1)) * pH
    const d = Math.min(...outward.map((q) => polyDist2([x, z], q, false))) + (n1(x * 0.011 + 5, z * 0.011) - 0.5) * 34
    passGrid[j * PN + i] = 1 - smooth(24, 95 + margin * 0.24, d)
  }
  /** 1 — дно долины у дороги, 0 — нетронутые горы */
  const passAt = (x: number, z: number): number => {
    if (!passGrid) return 0
    const u = Math.max(0, Math.min(PN - 1.001, ((x - pX) / pW) * (PN - 1))), v = Math.max(0, Math.min(PN - 1.001, ((z - pZ) / pH) * (PN - 1)))
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * PN + i
    return (passGrid[q] * (1 - a) + passGrid[q + 1] * a) * (1 - b) + (passGrid[q + PN] * (1 - a) + passGrid[q + PN + 1] * a) * b
  }
  const rawHeight = (x: number, z: number): number => {
    const valley = 1 - 0.94 * passAt(x, z)
    const f = 1 / Math.max(90, radius * 0.5)
    const hill = n1(x * f, z * f) * 0.65 + n1(x * f * 2.3 + 40, z * f * 2.3) * 0.28 + n1(x * f * 6 + 90, z * f * 6) * 0.07
    const out = 1 - smooth(0.02, 0.5, townAt(x, z))
    const edge = Math.min(1.5, Math.max(0, Math.max(-x, x - W, -z, z - H)) / margin)
    const wh = T ? worldH(x, z) * (0.28 + 0.72 * out) : 0
    const mtnFactor = T ? (env || T.cls >= 4 ? 0.95 : smooth(-25, 15, worldH(x, z)) * 0.75 + 0.25) : 1
    // город стоит на живой земле: улицы поднимаются и спускаются, а не лежат на плите
    const swell = S.pattern && !kranz ? ((n1(x * 0.011 + 3, z * 0.011 + 9) - 0.42) * 5.2 + (n1(x * 0.034 + 60, z * 0.034) - 0.5) * 1.5) * smooth(0.25, 0.9, townAt(x, z)) : 0
    let baseLand = 1.1 + Math.max(-0.2, swell) + wh + (n1(x * 0.02, z * 0.02) - 0.5) * 0.6 + Math.max(0, hill - 0.3) * 1.7 * hillAmp * (env ? 0.3 + 1.25 * peakAt(x, z) : 1) * out * (0.45 + edge) * (0.35 + 0.65 * valley) + mtn(x, z) * mtnFactor * valley + (opts.battle?.rise?.(x, z) ?? 0)
    if (summit) {
      const d = Math.hypot(x - summit[0], z - summit[1]) - hillRadius * .85
      const lift = (2 - smooth(0, slope * .46, d) - smooth(slope * .51, slope, d)) * slope * .065
      baseLand = Math.max(.85, baseLand) + lift
    }
    // Сводим террасу с предгорьями по радиусу, чтобы граница карты не читалась на склоне.
    const harborMix = harborShore ? 1 - smooth(radius, radius + margin * .62,
      Math.hypot(x - center[0], z - center[1]) + margin * .12 * (hill - .6)) : 0
    if (harborShore && harborMix > 0) {
      const depth = polyDist2([x, z], harborShore, true)
      const squareGrade = squareCenter ? smooth(20, 53, Math.hypot(x - squareCenter[0], z - squareCenter[1])) : 1
      const bluff = fort ? 13 * (1 - smooth(8, 39, Math.hypot(x - fort[0], z - fort[1]))) * smooth(4, 18, depth) : 0
      const coastLand = 1.1 + (baseLand - 1.1) * 0.23 + squareHeight * (1 - squareGrade) + harborRise(depth) * squareGrade + bluff
      baseLand += (coastLand - baseLand) * harborMix
    }
    // суша (вне воды) никогда не опускается ниже +0.65 м, иначе при отрицательном уклоне от карты мира дома уходят под воду
    let land = kranz ? baseLand : Math.max(0.65, baseLand)
    const w = waterAt(x, z)
    // холм спускается к воде пологим лугом, а не обрывом в одну клетку
    if (!kranz && !harborShore && land > 1.6 && hasWater) { let near = w; for (const [d, k] of [[9, 0.8], [20, 0.5]]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) near = Math.max(near, k * waterAt(x + a * d, z + b * d)); land = 1.6 + (land - 1.6) * (1 - 0.92 * smooth(0.02, 0.7, near)) }
    const h = land * (1 - smooth(0.12, 0.5, w)) - 3 * smooth(0.3, 0.75, w)
    const q = quayAt(x, z)
    // у набережной берег отвесный: суша ровная до самой стены, за ней сразу глубина
    if (q < 12) return q < quayGap ? -3 : 1.5 + (Math.max(1.1, land) - 1.5) * smooth(5, 12, q)
    if (!kranz) return h
    if (kz && kzPeak && kzTerraces.length) {
      // ярусный Химмельскранц на реальном рельефе мира
      if (pointIn([x, z], kzPeak.poly)) {
        const d = Math.hypot(x - kzPeak.cx, z - kzPeak.cy)
        const u = Math.max(0, 1 - d / Math.max(10, kzPeak.r))
        return kzTerraces[0].h + (kzPeak.h - kzTerraces[0].h) * Math.pow(u, 0.65) + (n1(x * 0.06, z * 0.06) - 0.5) * 2.5
      }
      for (const tr of kzTerraces) {
        if (pointIn([x, z], tr.r)) return tr.h + (n1(x * 0.04, z * 0.04) - 0.5) * 0.4
      }
      const outer = kzTerraces[kzTerraces.length - 1]
      const distOut = polyDist2([x, z], outer.r, true)
      const baseWorld = T ? worldH(x, z) * 1.55 : -140
      // открытая панорама южного ущелья (без мешающих передних бугров), высокие зазубренные хребты на севере, востоке и западе
      const valleySector = z > center[1] - 20 ? smooth(-20, 180, z - center[1]) * (1 - smooth(320, 720, Math.abs(x - center[0]))) : 0
      const fm = 1 / 280
      const rg = 1 - Math.abs(2 * n1(x * fm + 200, z * fm + 300) - 1)
      const rg2 = 1 - Math.abs(2 * n1(x * fm * 2.4 + 70, z * fm * 2.4 + 110) - 1)
      const rg3 = 1 - Math.abs(2 * n1(x * fm * 5.2 + 13, z * fm * 5.2 + 41) - 1)
      const mtnMask = smooth(-120, 10, baseWorld) * smooth(70, 380, distOut) * (1 - valleySector * 0.96)
      const peaks = (Math.pow(Math.max(0, rg - 0.15) / 0.85, 1.3) * 290 + rg2 * 110 + rg3 * 42) * mtnMask
      const ridge = (n1(x * 0.006 + 30, z * 0.006) * 0.5 + n1(x * 0.022, z * 0.022 + 50) * 0.5 - 0.5) * 38
      const blend = smooth(0, 95, distOut)
      let hOut = outer.h * (1 - blend) + (baseWorld + ridge + peaks) * blend
      // открытая долина Подошвы на юге/юго-западе
      if (distOut > 70 && valleySector > 0.01) {
        hOut = hOut * (1 - valleySector * 0.82) + (-170) * (valleySector * 0.82)
      }
      // трасса Ступеней: склон мягко подтягивается к профилю серпантина, чтобы ступени не уходили в склон
      if (kzStairs && kzStairs.pts.length > 1) {
        const sd = polyDist2([x, z], kzStairs.pts, false)
        if (sd < 46) {
          const wSt = 1 - smooth(12, 46, sd)
          const stU = Math.max(0, Math.min(1, (z - kzStairs.pts[0][1]) / Math.max(1, kzStairs.pts[kzStairs.pts.length - 1][1] - kzStairs.pts[0][1])))
          const stY = -170 * stU
          hOut = hOut * (1 - wSt) + stY * wSt
        }
      }
      return hOut
    }
    const r = Math.hypot(x - center[0], z - center[1])
    // скала вершины посреди платформы
    if (r < R0) return h + PEAK * Math.pow(1 - r / R0, 1.25) * (0.86 + 0.28 * n1(x * 0.08 + 11, z * 0.08))
    if (r <= RP) return h
    // за краем платформы — стена, под ней склоны горы до дна долины, с гребнями и осыпями
    const t = r - RP
    const ridge = n1(x * 0.006 + 30, z * 0.006) * 0.6 + n1(x * 0.02, z * 0.02 + 50) * 0.4
    const u = Math.min(1, t / (DROP * 1.5))
    // вокруг платформы — горный массив: хребты и пики поднимаются из долины, самые дальние выше самой платформы
    const fm = 1 / (DROP * 1.15)
    const rg = 1 - Math.abs(2 * n1(x * fm + 200, z * fm + 300) - 1)
    const peaks = Math.pow(Math.max(0, rg - 0.3) / 0.7, 1.5) * DROP * 1.5 * smooth(DROP * 0.3, DROP * 1.7, t)
    return -24 - (DROP - 24) * (1 - Math.pow(1 - u, 2.6)) * (0.72 + ridge * 0.5) + peaks + (n1(x * 0.05, z * 0.05) - 0.5) * 12 * smooth(0, 40, t)
  }
  // На планах с узким руслом отдаём больше узлов городу, оставляя редкую сетку за его краем.
  const channel = Math.min(...rivers.filter(q => q.w > 0).map(q => q.w))
  const baseN = opts.mobile ? 150 : EW > 2500 ? 384 : 256
  const fine = channel < EW / baseN * 2 || quays.length > 0
  // за листом узлы сгущаются к его краю: иначе берег реки сразу за городом выходит зубцами
  const PAD = opts.mobile ? 28 : 60, EASE = 1.7
  const samples = (size: number): number => Math.min(opts.mobile ? 300 : 580, Math.max(baseN, Math.ceil(size * 1.8 / channel) + PAD * 2, quays.length ? Math.ceil(size / 1.6) + PAD * 2 : 0))
  const GN = fine ? samples(W) : baseN
  const GM = fine ? samples(H) : Math.max(2, Math.round((GN * EH) / EW))
  const coordinate = (i: number, size: number, n: number): number => !fine ? -margin + (i / n) * (size + margin * 2)
    : i < PAD ? -margin * Math.pow(1 - i / PAD, EASE) : i > n - PAD ? size + margin * Math.pow((i - n + PAD) / PAD, EASE) : size * (i - PAD) / (n - PAD * 2)
  const indexAt = (x: number, size: number, n: number): number => !fine ? (x + margin) / (size + 2 * margin) * n
    : x < 0 ? PAD * (1 - Math.pow(-x / margin, 1 / EASE)) : x > size ? n - PAD + PAD * Math.pow((x - size) / margin, 1 / EASE) : PAD + x / size * (n - PAD * 2)
  const hgrid = new Float32Array((GN + 1) * (GM + 1))
  for (let j = 0; j <= GM; j++) for (let i = 0; i <= GN; i++) {
    const x = coordinate(i, W, GN), z = coordinate(j, H, GM)
    hgrid[j * (GN + 1) + i] = rawHeight(x, z) - bowlDepth(x, z)
  }
  const relief = !kranz && !deep && !harborShore && !bowlCenter && !!(S.rocky || S.hills)
  if (relief) {
    // Маска вдоль улиц и стен, включая мелкие хутора за чертой городских кварталов.
    const occupied = sampler(canvasMask(g => {
      // Поля и подъездные дороги нередко продолжаются за обрезом плана.
      g.scale(W / EW, H / EH)
      g.translate(margin, margin)
      for (const { r } of blds) { trace(g, r); g.fill(); g.lineWidth = 5; g.stroke() }
      for (const r of [...squares, ...fields]) { trace(g, r); g.fill() }
      for (const { r, w } of [...roads, ...planks, ...bridges]) { trace(g, r, false); g.lineWidth = w + 6; g.stroke() }
      for (const { r, w } of wallLines) { trace(g, r); g.lineWidth = w + 10; g.stroke() }
    }, 0, 0))
    shapeSlope({
      xs: Array.from({ length: GN + 1 }, (_, i) => coordinate(i, W, GN)),
      zs: Array.from({ length: GM + 1 }, (_, j) => coordinate(j, H, GM)),
      heights: hgrid, center, radius, margin, rocky: !!S.rocky, noise: n1, world: worldH,
      occupied: (x, z) => occupied((x + margin) * W / EW, (z + margin) * H / EH),
      water: hasWater ? waterAt : undefined
    })
  }
  const heightAt = (x: number, z: number): number => {
    const u = Math.max(0, Math.min(GN - 0.001, indexAt(x, W, GN))), v = Math.max(0, Math.min(GM - 0.001, indexAt(z, H, GM)))
    const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, L = GN + 1
    // Диагональ b–c совпадает с индексами groundGeo. Билинейная интерполяция
    // на переломе скалы может дать точку по другую сторону видимой поверхности.
    const a = j * L + i, b = a + 1, c = a + L, d = c + 1
    return fu + fv <= 1
      ? hgrid[a] * (1 - fu - fv) + hgrid[b] * fu + hgrid[c] * fv
      : hgrid[d] * (fu + fv - 1) + hgrid[b] * (1 - fv) + hgrid[c] * (1 - fu)
  }

  // ---------- сетка занятости: столкновения, выбор здания, места для деревьев ----------
  const cell = Math.max(0.75, Math.max(W, H) / 1800)
  const gw = Math.ceil(W / cell), gh = Math.ceil(H / cell)
  const grid = new Int32Array(gw * gh) // >0 здание+1, -1 стена, -2 вода, -3 настил, -4 область моста
  const fillPoly = (r: P2[], v: number): void => {
    let a = 1e9, b = -1e9
    for (const p of r) { a = Math.min(a, p[1]); b = Math.max(b, p[1]) }
    const y0 = Math.max(0, Math.floor(a / cell)), y1 = Math.min(gh - 1, Math.ceil(b / cell))
    for (let j = y0; j <= y1; j++) {
      const y = (j + 0.5) * cell, xs: number[] = []
      for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[(i + 1) % r.length]
        if (p[1] > y !== q[1] > y) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]))
      }
      xs.sort((m, n) => m - n)
      for (let n = 0; n + 1 < xs.length; n += 2) for (let i = Math.max(0, Math.floor(xs[n] / cell)); i <= Math.min(gw - 1, Math.floor(xs[n + 1] / cell)); i++) grid[j * gw + i] = v
    }
  }
  const fillLine = (r: P2[], w: number, v: number): void => {
    for (let s = 1; s < r.length; s++) {
      const [ax, ay] = r[s - 1], [bx, by] = r[s]
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / (cell / 2)), rr = Math.ceil(w / 2 / cell)
      for (let t = 0; t <= n; t++) {
        const cx = Math.floor((ax + ((bx - ax) * t) / n) / cell), cy = Math.floor((ay + ((by - ay) * t) / n) / cell)
        for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
          const gx = cx + dx, gy = cy + dy
          if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && dx * dx + dy * dy <= rr * rr) grid[gy * gw + gx] = v
        }
      }
    }
  }
  /** Мелкий предмет на земле (бочка, ящик, фонарь, сушилка…): закрывает свободные клетки круга, чтобы сквозь него не ходили */
  const blockProp = (x: number, z: number, rad: number): void => {
    const rr = Math.max(0, Math.ceil(rad / cell) - 1), cx = Math.floor(x / cell), cy = Math.floor(z / cell)
    for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
      const gx = cx + dx, gy = cy + dy
      if (gx >= 0 && gy >= 0 && gx < gw && gy < gh && dx * dx + dy * dy <= rr * rr + 0.5 && grid[gy * gw + gx] === 0) grid[gy * gw + gx] = -1
    }
  }
  if (hasWater) for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (heightAt((i + 0.5) * cell, (j + 0.5) * cell) < -0.2) grid[j * gw + i] = -2
  // ---------- мосты: профиль настила — концы на берегах, над водой горб не ниже 1.8 м ----------
  type Bridge = { a: P2; ux: number; uz: number; L: number; w: number; ya: number; yb: number; hump: number; d0: number; d1: number }
  const bridgeList: Bridge[] = []
  const deckY = (B: Bridge, d: number): number => { const t = Math.max(0, Math.min(1, d / B.L)); return B.ya + (B.yb - B.ya) * t + B.hump * Math.sin(Math.PI * t) }
  for (const q of bridges) for (let s = 1; s < q.r.length; s++) {
    const start = q.r[s - 1], end = q.r[s], length = Math.hypot(end[0] - start[0], end[1] - start[1])
    if (length < 4) continue
    const ux = (end[0] - start[0]) / length, uz = (end[1] - start[1]) / length
    // Конец моста мог оказаться посреди русла: дотягиваем настил до настоящего берега,
    // не сдвигая стыки пролётов.
    const bank = (p: P2, dir: number): P2 => {
      if (heightAt(...p) >= 0.2) return p
      for (let d = 1; d <= 45; d += 1) {
        const shore: P2 = [p[0] + ux * dir * d, p[1] + uz * dir * d]
        if (shore[0] < 0 || shore[1] < 0 || shore[0] > W || shore[1] > H) break
        if (heightAt(...shore) >= 0.2) return [shore[0] + ux * dir * 0.8, shore[1] + uz * dir * 0.8]
      }
      return p
    }
    const a = s === 1 ? bank(start, -1) : start, b = s === q.r.length - 1 ? bank(end, 1) : end
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    let d0 = -1, d1 = -1
    for (let d = 0; d <= L; d += 0.5) if (heightAt(a[0] + ux * d, a[1] + uz * d) < -0.2) { if (d0 < 0) d0 = d; d1 = d }
    if (d0 < 0) continue
    // берега не нашлось — моста, который обрывается в реке, не ставим
    if ((s === 1 && heightAt(...a) < -0.2) || (s === q.r.length - 1 && heightAt(...b) < -0.2)) continue
    const ya = Math.max(heightAt(a[0], a[1]), 0.2), yb = Math.max(heightAt(b[0], b[1]), 0.2)
    // просвет под аркой: короткому мосту хватает метра, иначе он встаёт горбом
    const clear = L < 14 ? 1.1 : 1.8
    let hump = Math.min(0.8, L * 0.05)
    for (let d = d0; d <= d1; d += 0.5) { const t = d / L, sn = Math.sin(Math.PI * t); if (sn > 0.05) hump = Math.max(hump, (clear - (ya + (yb - ya) * t)) / sn) }
    bridgeList.push({ a, ux, uz, L, w: Math.max(q.w, 4.5), ya, yb, hump: Math.min(hump, 4, Math.max(0.7, L * 0.11)), d0, d1 })
  }
  // высота настила моста в точке (null — не на мосту); ходят по нему между парапетами
  const bridgeAt = (x: number, z: number): number | null => {
    let best: number | null = null
    for (const B of bridgeList) {
      const px = x - B.a[0], pz = z - B.a[1], d = px * B.ux + pz * B.uz
      if (d < -1e-6 || d > B.L + 1e-6 || Math.abs(-px * B.uz + pz * B.ux) > B.w / 2 - 0.45) continue
      const h = deckY(B, d)
      if (best === null || h > best) best = h
    }
    return best
  }
  bridgeList.forEach((B) => fillLine([B.a, [B.a[0] + B.ux * B.L, B.a[1] + B.uz * B.L]], B.w - 1.2, -4))
  planks.forEach((q) => fillLine(q.r, Math.max(q.w, 3), -3))
  const gridAt = (x: number, z: number): number => {
    const i = Math.floor(x / cell), j = Math.floor(z / cell)
    if (i < 0 || j < 0 || i >= gw || j >= gh) return 0
    const v = grid[j * gw + i]
    if (v !== -4) return v
    // У fillLine круглые концы. За границей моста под ногами берег или вода,
    // иначе «Прогулка» поднимает камеру на высоту причала (DECK).
    if (bridgeAt(x, z) !== null) return -3
    return heightAt(x, z) < -0.2 ? -2 : 0
  }

  const profile = cityProfile(S.style, S.country || opts.state)
  // размах укреплений: у столиц стены вдвое выше, чем у городка
  const rank = Math.min(4, Math.max(S.grand ?? 0, blds.length >= 3000 ? 4 : blds.length >= 1000 ? 3 : blds.length >= 450 ? 2 : blds.length >= 170 || type === 'castle' ? 1 : 0, type === 'capital' ? 2 : 0))
  const walls = planWalls({ rank, wallLines, roads: [...bridges, ...roads, ...planks], heightAt, fillLine, fillPoly, hasWater, bridgeList, S, k, orcCamp, type, material: profile.городская_стена })
  const { gatePts, towerSpots } = walls

  // ---------- что за здание: особые получают свою модель и место вокруг ----------
  const N = blds.length
  const marks = new Map<number, string>((plan.landmarks ?? []).map((l) => [l.b, l.name]))
  // локации автора: их здания не сносятся, и название тоже может дать модель («Банк», «Собор»…)
  const hasPlanMarks = (plan.landmarks?.length ?? 0) > 0
  for (const q of opts.places) {
    if (q.building == null || marks.has(q.building)) continue
    if (hasPlanMarks && q.id.startsWith('city-')) continue
    marks.set(q.building, q.name)
  }
  function pointIn([x, y]: P2, r: P2[]): boolean {
    let c = false
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c
    return c
  }
  const kindOf = (i: number): string => {
    const n = marks.get(i) ?? ''
    if (/храм|церк|часовн|капелл|сан-|санта-/i.test(n)) return 'temple'
    if (/замок|кастра|цитадел|гнездо|крепост|кастелян/i.test(n)) return 'keep'
    if (/ратуш|палат|совет|дворец|губернатор|подест|магистрат/i.test(n)) return 'civic'
    if (/мельниц/i.test(n)) return 'mill'
    if (blds[i].special) return S.citadel >= 0 && pointIn(centerOf(blds[i].r), wallLines[S.citadel].r) ? 'keep' : 'temple'
    return ''
  }
  const obbOf = (r: P2[]): { ux: number; uz: number; cx: number; cz: number; L: number; W: number } => {
    let best = 1e18, out = { ux: 1, uz: 0, cx: 0, cz: 0, L: 1, W: 1 }
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (l < 0.01) continue // у своих планов контур замкнут повторной точкой
      const ax = (q[0] - p[0]) / l, az = (q[1] - p[1]) / l
      let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9
      for (const w of r) { const u = w[0] * ax + w[1] * az, v = -w[0] * az + w[1] * ax; a0 = Math.min(a0, u); a1 = Math.max(a1, u); c0 = Math.min(c0, v); c1 = Math.max(c1, v) }
      const sq = (a1 - a0) * (c1 - c0)
      if (sq < best) {
        best = sq
        const mu = (a0 + a1) / 2, mv = (c0 + c1) / 2, cx = mu * ax - mv * az, cz = mu * az + mv * ax
        out = a1 - a0 >= c1 - c0 ? { ux: ax, uz: az, cx, cz, L: a1 - a0, W: c1 - c0 } : { ux: -az, uz: ax, cx, cz, L: c1 - c0, W: a1 - a0 }
      }
    }
    return out
  }
  const at0 = (r: number, a: number): P2 => [center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r]
  const hubAim: P2 = bowlCenter ?? (squares[0] ? centerOf(squares[0]) : kranz ? at0(R0 * 1.7, 0.6) : center)
  const townScale = N < 60 ? 0.42 : N < 150 ? 0.62 : N < 500 ? 0.84 : 1
  interface Mon { i: number; kind: CityMonumentKind; x: number; z: number; rot: number; L: number; W: number }
  const mons: Mon[] = planLandmarks(S, k, marks, N)
  const removed = new Uint8Array(N)
  const inRect = (m: Omit<Mon, 'i' | 'kind'>, x: number, z: number, pad = 0): boolean => {
    const c = Math.cos(m.rot), n = Math.sin(m.rot), dx = x - m.x, dz = z - m.z
    return Math.abs(dx * c + dz * n) <= m.L / 2 + pad && Math.abs(-dx * n + dz * c) <= m.W / 2 + pad
  }
  const rectBlocked = (m: Omit<Mon, 'i' | 'kind'>): boolean => {
    const c = Math.cos(m.rot), n = Math.sin(m.rot)
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
      const u = (a / 3) * (m.L / 2), v = (b / 3) * (m.W / 2), x = m.x + u * c - v * n, z = m.z + u * n + v * c
      if (x < 0 || z < 0 || x > W || z > H) return true
      const g = gridAt(x, z)
      if (g === -1 || g === -2 || g === -3) return true
    }
    return false
  }
  const townMod = orcCamp ? modOrcCamp : CUSTOM_MODULES[S.style]
  for (const [i, name] of marks) {
    if (mons.some(m => m.i === i)) continue
    const cSz = townMod?.customMonSize?.(name, N, S.style) ?? null
    const kind = monumentKind(name, N) ?? namedLandmark(name, !rural && !enclosed) ?? (cSz ? 'hall' : null)
    if (!kind || !blds[i]) continue
    const o = obbOf(blds[i].r)
    const want = cSz ?? (kind === 'market' ? [24, 13] : MON_SIZE[kind])
    let L = Math.max(o.L, want[0] * townScale), Wd = Math.max(o.W, want[1] * townScale)
    let rot = Math.atan2(o.uz, o.ux)
    // перед смотрит на центр
    const front = -Math.sin(rot) * (hubAim[0] - o.cx) + Math.cos(rot) * (hubAim[1] - o.cz)
    if (front < 0) rot += Math.PI
    let placed: Mon | null = null
    for (let t = 0; t < 5 && !placed; t++) {
      const m = { i, kind, x: o.cx, z: o.cz, rot, L, W: Wd }
      if (!rectBlocked(m)) placed = m
      L = Math.max(o.L, L * 0.84)
      Wd = Math.max(o.W, Wd * 0.84)
    }
    if (!placed) placed = { i, kind, x: o.cx, z: o.cz, rot, L: o.L, W: o.W }
    mons.push(placed)
  }
  // соседние домики уступают место зданию; примечательные остаются
  blds.forEach((b, i) => {
    if (marks.has(i)) return
    const c = centerOf(b.r)
    // сносим по площади: задет хоть угол или середина ребра дома — дом уступает
    const pts: P2[] = [c, ...b.r, ...b.r.map((p, j) => { const q = b.r[(j + 1) % b.r.length]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as P2 })]
    const monCorners = (m: Mon): P2[] => { const co = Math.cos(m.rot), n = Math.sin(m.rot); return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([u, v]) => [m.x + (u * m.L) / 2 * co - (v * m.W) / 2 * n, m.z + (u * m.L) / 2 * n + (v * m.W) / 2 * co] as P2) }
    if (mons.some((m) => pts.some((p) => inRect(m, p[0], p[1], 1.5)) || monCorners(m).some((p) => pointIn(p, b.r)))) removed[i] = 1
    // угловые и надвратные башни стоят свободно: дом, задевший башню, уступает
    if (towerSpots.some((t) => pointIn([t.x, t.z], b.r) || pts.some((p) => Math.hypot(p[0] - t.x, p[1] - t.z) < t.r))) removed[i] = 1
    // на вершине — скала и дворец, домов там нет (для старых планов без kz)
    if (kranz && !kz && Math.hypot(c[0] - center[0], c[1] - center[1]) < R0 * 1.08) removed[i] = 1
    // за краем платформы — обрыв, домов там нет (для старых планов без kz)
    if (kranz && !kz && Math.hypot(c[0] - center[0], c[1] - center[1]) > RP - 5) removed[i] = 1
  })
  blds.forEach((b, i) => { if (!removed[i]) fillPoly(b.r, i + 1) })
  // скала посреди платформы и стена по краю — для жителей и улиц непроходимы
  if (kranz && !kz) {
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const r = Math.hypot((i + 0.5) * cell - center[0], (j + 0.5) * cell - center[1])
      if ((r < R0 * 1.12 || r > RP - 2) && grid[j * gw + i] === 0) grid[j * gw + i] = -1
    }
  }
  // Доминанты строятся от одной отметки. Выравниваем пятно по их фактическому
  // развороту, не перенося берег и не засыпая русло.
  if (relief) for (const m of mons) {
    const y = heightAt(m.x, m.z), r = Math.hypot(m.L, m.W) / 2 + 6
    const toX = Math.min(GN, Math.ceil(indexAt(m.x + r, W, GN)))
    const toZ = Math.min(GM, Math.ceil(indexAt(m.z + r, H, GM)))
    for (let j = Math.max(0, Math.floor(indexAt(m.z - r, H, GM))); j <= toZ; j++)
      for (let i = Math.max(0, Math.floor(indexAt(m.x - r, W, GN))); i <= toX; i++) {
        const q = j * (GN + 1) + i, x = coordinate(i, W, GN), z = coordinate(j, H, GM)
        if (hgrid[q] < .5 || y < .5 || !inRect(m, x, z, 5)) continue
        hgrid[q] += (y - hgrid[q]) * (inRect(m, x, z, 2) ? 1 : .45)
      }
  }
  const monAt = new Map<number, Mon>(mons.map((m) => [m.i, m]))
  for (const m of mons) {
    const c = Math.cos(m.rot), n = Math.sin(m.rot)
    fillPoly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, d]) => { const u = (a * m.L) / 2, v = (d * m.W) / 2; return [m.x + u * c - v * n, m.z + u * n + v * c] as P2 }), m.i + 1)
  }

  // ---------- двери и улицы ----------
  const doorEdges = new Map<number, number>()
  const doors: P2[] = []
  const pois: P2[] = []
  blds.forEach((b, i) => {
    if (removed[i]) return
    const m = monAt.get(i)
    if (m) {
      const d = m.W / 2 + 2
      const pt: P2 = [m.x - Math.sin(m.rot) * d, m.z + Math.cos(m.rot) * d]
      pois.push(pt)
      doors.push(pt)
      return
    }
    const o = areaOf(b.r) > 0 ? 1 : -1
    let best = -1, bl = 1.6
    let pt: P2 | null = null
    b.r.forEach((a, e) => {
      const c = b.r[(e + 1) % b.r.length], l = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (l <= bl) return
      const nx = ((c[1] - a[1]) / l) * o, nz = (-(c[0] - a[0]) / l) * o
      const mx = (a[0] + c[0]) / 2 + nx * 1.1, mz = (a[1] + c[1]) / 2 + nz * 1.1
      const g = gridAt(mx, mz)
      if (g > 0) return
      bl = l; best = e; pt = [(a[0] + c[0]) / 2 + nx * 1.4, (a[1] + c[1]) / 2 + nz * 1.4]
    })
    if (pt) { doorEdges.set(i, best); doors.push(pt); if (marks.has(i)) pois.push(pt) }
  })
  squares.forEach((r) => {
    const c = centerOf(r)
    fillLine([c, [c[0] + 0.1, c[1]]], 3.4, N + 2)
    pois.push([c[0] + 5, c[1] + 2], [c[0] - 4, c[1] - 5])
  })
  const planRoads = [...roads, ...bridges]
  const roadInk = roadSurface(planRoads)
  const roadAt = sampler(canvasMask((c) => c.fill(roadInk), 0, 0))
  const farInk = sampler(canvasMask((c) => { c.scale(W / EW, H / EH); c.translate(margin, margin); c.fill(roadInk) }, 1, 0)), farRoad = (x: number, z: number): number => farInk((x + margin) * W / EW, (z + margin) * H / EH)
  // берег вне набережных пологий: отмель, на которой лежат валуны и растёт камыш, а не ступень в три метра
  if (S.pattern && hasWater && !harborShore && !kranz && !deep) {
    const L = GN + 1, ends = bridgeList.flatMap((q) => [q.a, [q.a[0] + q.ux * q.L, q.a[1] + q.uz * q.L] as P2]), soft: number[] = []
    for (let j = 3; j <= GM - 3; j++) for (let i = 3; i <= GN - 3; i++) {
      const q = j * L + i, wet = hgrid[q] < 0
      let edge = false
      for (let b = -3; b <= 3 && !edge; b++) for (let a = -3; a <= 3; a++) if (hgrid[q + b * L + a] < 0 !== wet) { edge = true; break }
      if (!edge) continue
      const x = coordinate(i, W, GN), z = coordinate(j, H, GM)
      if (Math.abs(quayAt(x, z)) < 16 || gridAt(x, z) > 0 || gridAt(x, z) === -4 || ends.some((e) => Math.abs(e[0] - x) < 10 && Math.abs(e[1] - z) < 10)) continue
      soft.push(q)
    }
    const next = new Float32Array(soft.length)
    for (let pass = 0; pass < 4; pass++) {
      soft.forEach((q, n) => { next[n] = (hgrid[q] * 2 + hgrid[q - 1] + hgrid[q + 1] + hgrid[q - L] + hgrid[q + L] + (hgrid[q - L - 1] + hgrid[q - L + 1] + hgrid[q + L - 1] + hgrid[q + L + 1]) * 0.5) / 8 })
      soft.forEach((q, n) => { hgrid[q] = next[n] })
    }
  }
  // колея утоплена, обочина чуть приподнята: дорога не наклейка на траве
  if (!kranz && !deep) {
    const rut = sampler(canvasMask((c) => c.fill(roadInk), 1, 1)), ends = bridgeList.flatMap((q) => [q.a, [q.a[0] + q.ux * q.L, q.a[1] + q.uz * q.L] as P2])
    for (let j = 0; j <= GM; j++) for (let i = 0; i <= GN; i++) {
      const x = coordinate(i, W, GN), z = coordinate(j, H, GM), q = j * (GN + 1) + i
      if (x < 0 || z < 0 || x > W || z > H || hgrid[q] < 0.7 || (quays.length && Math.abs(quayAt(x, z)) < quayGap * 2 + 3)) continue
      const v = rut(x, z)
      if (v < 0.03 || ends.some((e) => Math.abs(e[0] - x) < 9 && Math.abs(e[1] - z) < 9)) continue
      hgrid[q] += townAt(x, z) > 0.4 ? -0.1 * smooth(0.5, 0.95, v) : 0.14 * smooth(0.03, 0.25, v) - 0.4 * smooth(0.35, 0.95, v)
    }
  }
  const plaza = plazaFeature(profile, squares, S.style, (!rural || mons.some(m => m.kind === 'cathedral')) && !S.ruins && !enclosed && !kranz && !orcCamp && !ugluk, mons, gridAt, roadAt, heightAt, pointIn, fillPoly)
  // концы дорог — главные цели улиц. За городской стеной это только выезды с карты: тупик слободского проулка
  // в поле главной улицей не считается, иначе от каждого такого тупика к воротам тянется мощёная колея вдоль стены
  const ringWall = wallLines.find((w, i) => i !== S.citadel && w.r.length > 2)
  const edgeGap = Math.max(W, H) * 0.06
  const roadEnds: P2[] = roads.flatMap((q) => (q.r.length ? [q.r[0], q.r[q.r.length - 1]] : [])).filter((p) => p[0] > 0 && p[1] > 0 && p[0] < W && p[1] < H)
    .filter((p) => !ringWall || pointIn(p, ringWall.r) || Math.min(p[0], p[1], W - p[0], H - p[1]) < edgeGap)
  let streets: Streets | null = null
  if (doors.length > 1) {
    streets = buildStreets({
      W, H,
      cell: Math.max(1.4, Math.max(W, H) / (opts.mobile ? 420 : 640)),
      // проезд ворот уже клетки сетки (башни по бокам почти смыкаются), поэтому у самих ворот стена проходима:
      // иначе город внутри отрезан, центр улиц уезжает в поле, и все пути огибают стену кольцами
      free: (x, z) => {
        const g = gridAt(x, z)
        if (g === -1 && gatePts.some((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 10)) return true
        return (g === 0 || g === -3) && (heightAt(x, z) > 0.05 || bridgeAt(x, z) !== null)
      },
      roadAt,
      hub: hubAim,
      mains: [...gatePts, ...pois, ...roadEnds],
      doors
    })
  }

  // ---------- земля: всё плоское рисуется на холсте ----------
  const texMax = Math.min(opts.maxTexture, opts.mobile ? 2048 : 4096)
  const tc = document.createElement('canvas')
  tc.width = texMax
  tc.height = Math.round((texMax * EH) / EW)
  const g = tc.getContext('2d')!
  const pxPerM = tc.width / EW
  const soil = S.tint && S.world ? mixHex(st.grass, S.tint, 0.62) : st.grass
  const groundFill = S.snow ? '#dfe5e8' : env ? (S.rocky ? mixHex(soil, '#8d8a78', 0.25) : soil) : S.rocky ? mixHex(st.grass, '#8d8a78', 0.45) : st.grass
  g.fillStyle = groundFill
  g.fillRect(0, 0, tc.width, tc.height)
  const RT = rng(hashOf(seedName) + 5)
  for (let i = 0; i < 2600; i++) {
    const x = RT() * tc.width, y = RT() * tc.height, r = (6 + RT() * 60) * (tc.width / 2048)
    g.fillStyle = S.snow ? (RT() < 0.7 ? '#eef2f4' : '#bcc5c6') : RT() < 0.5 ? st.grass2 : mixHex(groundFill, '#39482a', 0.35)
    g.globalAlpha = 0.09 + RT() * 0.14
    g.beginPath()
    g.ellipse(x, y, r, r * (0.5 + RT() * 0.5), RT() * 3, 0, 7)
    g.fill()
  }
  // луг неровный: выгоревшие охристые поляны, свежая зелень в низинах, тёмные пятна у леса
  if (!deep && !kranz && !abandoned) for (let i = 0; i < 420; i++) {
    const x = RT() * tc.width, y = RT() * tc.height, r = (30 + RT() * 130) * (tc.width / 2048), tone = RT()
    const col = tone < 0.4 ? mixHex(st.grass, '#d3bb62', 0.7) : tone < 0.72 ? mixHex(st.grass2, '#a8c257', 0.6) : mixHex(st.grass, '#4c7a45', 0.65)
    const soft = g.createRadialGradient(x, y, 0, x, y, r)
    soft.addColorStop(0, col + '70'); soft.addColorStop(0.6, col + '38'); soft.addColorStop(1, col + '00')
    g.fillStyle = soft
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  g.globalAlpha = 1
  g.save()
  g.translate(margin * pxPerM, margin * pxPerM)
  g.scale(pxPerM, pxPerM)
  g.lineCap = g.lineJoin = 'round'
  // поля: борозды по длинной стороне
  const FIELD_BASE = S.style === 'deep' ? ['#4a3f4a', '#3f4a3a', '#5a4a3a', '#46403a'] : S.style === 'styria' || S.style === 'ondr' ? ['#5f5d42', '#52543a', '#665d44', '#4a5236'] : S.style === 'dctm' || S.style === 'nall' || S.style === 'jaka' || S.style === 'orda' ? ['#a6925c', '#988450', '#b09a64', '#8c7a48'] : S.style === 'south' || S.style === 'she' || S.style === 'vuf' || S.style === 'tos' || S.style === 'yatagan' || S.style === 'noks' ? ['#9a8b52', '#828648', '#a08e5a', '#707b40'] : ['#8e844a', '#7c8244', '#6d7c3e', '#887846', '#667a3c']
  const country = !deep && !kranz && !abandoned && !orcCamp && !ugluk
    ? countryside(roads, center, W, H, margin, heightAt, gridAt) : { paths: [], sites: [] }
  const FIELD = FIELD_BASE.map((col) => mixHex(st.grass, col, .84))
  fields.forEach((r, i) => {
    const col = FIELD[i % FIELD.length]
    g.save()
    trace(g, r)
    g.fillStyle = col
    g.fill()
    g.clip()
    let best = 0, ang = 0
    r.forEach((p, n) => { const q = r[(n + 1) % r.length]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; ang = Math.atan2(q[1] - p[1], q[0] - p[0]) } })
    const [cx, cy] = centerOf(r)
    g.translate(cx, cy)
    g.rotate(ang)
    g.strokeStyle = mixHex(col, '#3f3a20', 0.32)
    g.lineWidth = 0.55
    g.beginPath()
    const span = Math.max(best * 1.4, 40)
    for (let strip = 0, y = -span; y < span; y += 8, strip++) {
      g.fillStyle = mixHex(col, strip % 3 === 0 ? '#eec576' : strip % 3 === 1 ? '#576836' : '#be9250', .32)
      g.fillRect(-span, y, 2 * span, 7.7)
    }
    for (let y = -span; y < span; y += 1.7) { g.moveTo(-span, y); g.lineTo(span, y) }
    g.stroke()
    g.restore()
    trace(g, r)
    g.strokeStyle = mixHex(col, '#3f3a20', 0.45)
    g.lineWidth = 0.8
    g.stroke()
  })
  // внутри стен настоящего города трава не растёт: земля утоптана от стены до стены
  const packed = rural || kranz || deep || blds.length < 170 ? [] : wallLines.map((q) => q.r).filter((r) => r.length > 4 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 8)
  packed.forEach((r) => { trace(g, r); g.fillStyle = mixHex(st.dirt, st.pave, 0.35); g.globalAlpha = 0.93; g.fill(); g.globalAlpha = 1 })
  greens.forEach((r) => { trace(g, r); g.fillStyle = mixHex(st.grass, '#2f4a22', 0.35); g.fill() })
  // берег
  const sand = S.style === 'styria' || S.style === 'ondr' ? '#585258' : S.style === 'dctm' || S.style === 'nall' || S.style === 'jaka' || S.style === 'orda' ? '#ceb884' : '#d6c79a'
  waters.forEach((r) => { trace(g, r); g.strokeStyle = sand; g.lineWidth = 7; g.stroke() })
  // Вне плана русло идёт по продолжению маски. Линия исходника там уже не совпадает с берегом.
  if (rivers.length) {
    g.save()
    g.beginPath()
    g.rect(0, 0, W, H)
    g.clip()
    rivers.forEach((q) => { trace(g, q.r, false); g.strokeStyle = sand; g.lineWidth = q.w + 5; g.stroke() })
    g.restore()
  }
  // земля кварталов и площади: утоптанная земля и мостовая
  const built = new Float32Array(dists.length)
  blds.forEach((b, i) => { if (b.d >= 0 && !removed[i]) built[b.d] += Math.abs(areaOf(b.r)) })
  const dense = dists.map((r, i) => built[i] / Math.max(1, Math.abs(areaOf(r))))
  dists.forEach((r, i) => { trace(g, r); g.fillStyle = st.dirt; g.globalAlpha = dense[i] > 0.34 ? 0.9 : dense[i] > 0.2 ? 0.45 : 0.14; g.fill(); g.globalAlpha = 1 })
  // дворы за домами: там, где не ходят и не ездят, пробивается трава
  const yards = packed.length > 0 && !orcCamp && S.style !== 'styria' && S.style !== 'ondr' && ((q) => q.g > q.r * 1.08)(new THREE.Color(st.grass))
  const nearRoad = (x: number, z: number, d: number): boolean => roadAt(x, z) > 0.1 || [0, 1, 2, 3, 4, 5].some((i) => roadAt(x + Math.cos(i * 1.047) * d, z + Math.sin(i * 1.047) * d) > 0.1)
  const isYard = (x: number, z: number): boolean => yards && gridAt(x, z) === 0 && packed.some((r) => pointIn([x, z], r)) && !squares.some((r) => pointIn([x, z], r)) && !nearRoad(x, z, 3.5)
  if (yards) {
    const tile = document.createElement('canvas'), q = tile.getContext('2d')!, YR = rng(hashOf(seedName) + 77)
    tile.width = Math.min(2048, g.canvas.width); tile.height = Math.round((tile.width * H) / W)
    q.scale(tile.width / W, tile.height / H); q.lineJoin = q.lineCap = 'round'
    packed.forEach((r) => { trace(q, r); q.fillStyle = mixHex(st.grass, st.grass2, 0.4); q.fill() })
    q.globalCompositeOperation = 'destination-out'
    q.strokeStyle = q.fillStyle = '#000'
    packed.forEach((r) => { trace(q, r); q.lineWidth = 9; q.stroke() })
    roads.forEach((v) => { trace(q, v.r, false); q.lineWidth = v.w + 5; q.stroke() })
    squares.forEach((r) => { trace(q, r); q.lineWidth = 9; q.fill(); q.stroke() })
    // протоптанные места: трава редеет пятнами
    q.globalAlpha = 0.3
    for (let i = 0; i < (W * H) / 130; i++) { q.beginPath(); q.ellipse(YR() * W, YR() * H, 1 + YR() * 4, 1 + YR() * 3, YR() * 3, 0, 7); q.fill() }
    g.save(); g.filter = `blur(${Math.max(1, Math.round((g.canvas.width / W) * 1.1))}px)`; g.globalAlpha = 0.8; g.drawImage(tile, 0, 0, W, H); g.restore()
  }
  const speck = (r: P2[], n: number, col: string, alpha: number, size: number): void => {
    g.save()
    trace(g, r)
    g.clip()
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9
    for (const p of r) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]) }
    g.fillStyle = col
    g.globalAlpha = alpha
    for (let i = 0; i < n; i++) { const s = size * (0.5 + RT()); g.fillRect(a + RT() * (b - a), c + RT() * (d - c), s, s * 0.7) }
    g.restore()
  }
  dists.forEach((r, i) => { if (dense[i] > 0.2) speck(r, Math.min(5000, Math.abs(areaOf(r)) / 6), mixHex(st.dirt, '#3a3020', 0.4), 0.22, 0.9) })


  // Оси плана и подходы к дверям образуют два общих контура: полотно и обочина.
  // В Т-, Y- и Х-узлах обочина остаётся снаружи, земля под дорогой рисуется один раз.
  const links: typeof roads = []
  if (streets) {
    const T = streets, mainMin = Math.max(5, Math.round(N * 0.035))
    for (let q = 0; q < T.traffic.length; q++) {
      const parent = T.parent[q]
      if (!T.traffic[q] || parent < 0 || !T.traffic[parent]) continue
      const a: P2 = [T.sp[q * 2], T.sp[q * 2 + 1]]
      const b: P2 = [T.sp[parent * 2], T.sp[parent * 2 + 1]]
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2
      if (roadAt(a[0], a[1]) > 0.4 && roadAt(b[0], b[1]) > 0.4 && roadAt(x, z) > 0.4) continue
      const main = T.traffic[q] >= mainMin || (T.main[q] && T.traffic[q] >= 6)
      const width = roads.length === 0 && main ? mainWidth : T.traffic[q] >= 3 ? laneWidth : 1.15
      // На старых планах свободная полоса бывает уже расчётной улицы.
      const w = Math.min(width, 2 * T.clearance[q], 2 * T.clearance[parent])
      if (w >= 0.7 && gridAt(x, z) <= 0) links.push({ r: [a, b], w })
    }
  }
  for (const { r, w } of country.paths) {
    trace(g, r, false)
    g.lineWidth = w
    g.strokeStyle = st.dirt
    g.stroke()
    g.lineWidth = 1.3
    g.strokeStyle = mixHex(st.dirt, st.grass, .53)
    g.stroke()
  }
  // набережная мощёная от кромки до домов: песка у каменной стены не бывает
  const embankment = quays.map((q) => ({ r: q.edge.map((p, i) => [p[0] + q.land[i][0] * 3.6, p[1] + q.land[i][1] * 3.6] as P2), w: 7.4 }))
  const paving = paintRoads(g, [...planRoads, ...links], squares, S.style, (rural && !mons.length) || orcCamp, st, mixHex, profile.мощение, { size: [W, H], quays: embankment, wards: packed, mobile: !!opts.mobile })

  // тень у основания домов: читается даже там, где нет настоящих теней
  g.strokeStyle = 'rgba(25,18,10,.3)'
  g.lineWidth = 1.5
  blds.forEach((b, i) => { if (!removed[i]) { trace(g, b.r); g.stroke() } })
  g.restore()

  // Мягкая контактная тень фасадов. На весь город одна маска, без экранного прохода.
  const contact = document.createElement('canvas')
  contact.width = contact.height = opts.mobile ? 512 : 1024
  const ink = contact.getContext('2d')!
  ink.fillStyle = '#fff'
  ink.fillRect(0, 0, contact.width, contact.height)
  ink.scale(contact.width / W, contact.height / H)
  ink.lineJoin = 'round'
  // замок и хутор не заполняют свой участок: тень по его границе висела бы сама по себе
  const hollow = new Set(mons.filter((m) => isOutskirt(m.kind) || m.kind === 'castle').map((m) => m.i))
  for (const width of [6, 3.2, 1.6]) {
    ink.lineWidth = width
    ink.strokeStyle = 'rgba(0,0,0,.15)'
    blds.forEach((b, i) => { if (!removed[i] && !hollow.has(i)) { trace(ink, b.r); ink.stroke() } })
  }
  const ao = { value: new THREE.CanvasTexture(contact) }
  const effectsOn = { value: !opts.mobile }
  const groundTex = new THREE.CanvasTexture(tc)
  groundTex.colorSpace = THREE.SRGBColorSpace
  groundTex.anisotropy = 8
  const scene = new THREE.Scene()
  const disposable: { dispose: () => void }[] = [groundTex, ao.value]
  // цвет земли по высоте и уклону: камень на кручах и высоте, лес на склонах, снег на вершинах, песок у воды
  const landRock = new THREE.Color('#8b8878'), landShore = new THREE.Color(sand), landSnow = new THREE.Color(1.5, 1.52, 1.6), landWood = new THREE.Color(0.5, 0.66, 0.46)
  const snowLine = Math.max(95, mAmp * 0.66)
  const mountain = relief && !!S.rocky
  const cliff = S.snow ? new THREE.Color(.5, .5, .53) : new THREE.Color(.58, .48, .98), snow = S.snow ? new THREE.Color(1.12, 1.14, 1.18) : new THREE.Color(3.2, 2.85, 5.3)
  const paintLand = (tmp: THREE.Color, x: number, z: number, y: number, sl: number): void => {
    tmp.setRGB(1, 1, 1)
    const mw = mtnOn ? mtnW(x, z) : 0
    const lo = 12 + mw * mAmp * 0.4
    if (mw > 0 && forestCover > 0.02) {
      const wood = env ? (S.snow ? 0.35 : 1) * smooth(0.2, 0.7, woodAt(x, z)) * (1 - smooth(lo * 1.3, lo * 2, y)) : smooth(0.42, 0.6, n1(x * 0.011 + 21, z * 0.011 + 8) * 0.7 + n1(x * 0.04, z * 0.04 + 33) * 0.3) * mw * Math.min(1, forestCover * 3) * (1 - smooth(lo * 0.7, lo * 1.1, y))
      if (env) tmp.lerp(landWood, wood * 0.45).multiplyScalar(1 - (S.snow ? 0.12 : 0.42) * wood * smooth(margin * 0.1, margin * 0.7, Math.max(0, -x, x - W, -z, z - H)))
      else tmp.lerp(landWood, wood * 0.8)
    }
    const rockHeight = harborShore ? y * .44 + (n1(x * .009, z * .009) - .5) * 16 : y
    const rk = Math.max(smooth(lo, lo + 18 + mw * mAmp * 0.3, rockHeight) * 0.85, mw * smooth(0.55, 1.05, sl) * 0.9)
    if (rk > 0) tmp.lerp(landRock, relief ? rk * .32 : rk)
    if (mw > 0 && y > snowLine * 0.7) tmp.lerp(landSnow, smooth(snowLine * 0.8, snowLine * 1.1, y + (n1(x * 0.03 + 5, z * 0.03) - 0.5) * snowLine * 0.25) * (1 - smooth(1.1, 2.2, sl) * 0.7) * 0.92)
    if (mountain && y > 1) {
      // Цвет вершины умножается на зелёную текстуру земли. Компенсируем её тон.
      const grain = n1(x * .046, z * .046)
      const exposure = Math.max(smooth(S.snow ? .5 : .28, S.snow ? 1.15 : .8, sl), S.snow ? 0 : smooth(62, 108, y))
      tmp.lerp(cliff, exposure).multiplyScalar(1 + (grain - .5) * .58 * exposure)
      const cap = smooth(99, 132, y + 29 * (grain - .5)) * (1 - .9 * smooth(.67, 1.65, sl))
      tmp.lerp(snow, cap)
    }
    if (y < 0.55 && hasWater) tmp.lerp(landShore, 0.75 * smooth(0.55, 0.1, y))
    if (y < -0.3) tmp.multiplyScalar(0.55)
  }
  const groundGeo = new THREE.BufferGeometry()
  {
    const n = (GN + 1) * (GM + 1), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3)
    const rock = C('#8b8878'), white = new THREE.Color(1, 1, 1), tmp = new THREE.Color()
    for (let j = 0; j <= GM; j++)
      for (let i = 0; i <= GN; i++) {
        const q = j * (GN + 1) + i, x = coordinate(i, W, GN), z = coordinate(j, H, GM), y = hgrid[q]
        pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z
        uv[q * 2] = (x - x0) / EW; uv[q * 2 + 1] = 1 - (z - z0) / EH
        tmp.copy(white)
        if (kranz) {
          if (kz && kzPeak && kzTerraces.length) {
            const darkRock = C('#5d5a52')
            if (pointIn([x, z], kzPeak.poly)) {
              tmp.lerp(darkRock, 0.8)
              if (y > kzPeak.h - 12) tmp.setRGB(1.48, 1.52, 1.6)
            } else if (!pointIn([x, z], kzTerraces[kzTerraces.length - 1].r)) {
              const sl = Math.abs((hgrid[q + 1] ?? y) - y) + Math.abs((hgrid[q + GN + 1] ?? y) - y)
              const meadow = smooth(-95, -175, y) * (1 - Math.min(1, (sl / (EW / GN)) * 0.65))
              tmp.setRGB(0.42, 0.68, 0.36).lerp(darkRock, 1 - meadow)
              const snow = smooth(8, 72, y + (n1(x * 0.03 + 5, z * 0.03) - 0.5) * 40) * (1 - Math.min(1, (sl / (EW / GN)) * 0.28))
              tmp.lerp(new THREE.Color(1.52, 1.55, 1.64), snow * 0.94)
            }
            col[q * 3] = tmp.r; col[q * 3 + 1] = tmp.g; col[q * 3 + 2] = tmp.b
            continue
          }
          const r = Math.hypot(x - center[0], z - center[1])
          if (r < R0) { tmp.lerp(rock, 0.9); if (y > PEAK * 0.55) tmp.setRGB(1.55, 1.58, 1.65) }
          else if (r > RP) {
            // долина внизу — луга, выше — голый камень, на вершинах — снег; крутые склоны всегда камень
            const sl = Math.abs((hgrid[q + 1] ?? y) - y) + Math.abs((hgrid[q + GN + 1] ?? y) - y)
            const meadow = smooth(-DROP * 0.62, -DROP * 0.92, y) * (1 - Math.min(1, (sl / (EW / GN)) * 0.8))
            tmp.setRGB(0.74, 1.06, 0.62).lerp(rock, 1 - meadow)
            const snow = smooth(-DROP * 0.55, DROP * 0.02, y + (n1(x * 0.03 + 5, z * 0.03) - 0.5) * DROP * 0.3) * (1 - Math.min(1, (sl / (EW / GN)) * 0.35))
            tmp.lerp(new THREE.Color(1.5, 1.52, 1.6), snow * 0.9)
          }
          col[q * 3] = tmp.r; col[q * 3 + 1] = tmp.g; col[q * 3 + 2] = tmp.b
          continue
        }
        const di = i < GN ? 1 : -1, dj = j < GM ? 1 : -1
        paintLand(tmp, x, z, y, Math.hypot((hgrid[q + di] - y) / (coordinate(i + di, W, GN) - x),
          (hgrid[q + dj * (GN + 1)] - y) / (coordinate(j + dj, H, GM) - z)))
        if (bowlCenter) tmp.multiplyScalar(1 - 0.12 * bowlDepth(x, z))
        col[q * 3] = tmp.r; col[q * 3 + 1] = tmp.g; col[q * 3 + 2] = tmp.b
      }
    const idx = new Uint32Array(GN * GM * 6)
    let e = 0
    for (let j = 0; j < GM; j++)
      for (let i = 0; i < GN; i++) {
        const a = j * (GN + 1) + i, b = a + 1, c = a + GN + 1, d = c + 1
        idx[e++] = a; idx[e++] = c; idx[e++] = b; idx[e++] = b; idx[e++] = c; idx[e++] = d
      }
    groundGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    groundGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    groundGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    groundGeo.setIndex(new THREE.BufferAttribute(idx, 1))
    groundGeo.computeVertexNormals()
  }
  // мелкая фактура поверх холста: вблизи земля, скалы и мостовые не расплываются (также используется как bumpMap)
  const grain = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const q = c.getContext('2d')!
    q.fillStyle = '#808080'
    q.fillRect(0, 0, 512, 512)
    const RG = rng(31)
    for (let i = 0; i < 6500; i++) {
      const v = 70 + Math.floor(RG() * 120)
      q.fillStyle = `rgba(${v},${v},${v},${0.28 + RG() * 0.45})`
      const x = RG() * 512, y = RG() * 512, w = 1.2 + RG() * 6.5
      for (const [ox, oy] of [[0, 0], [512, 0], [0, 512], [-512, 0], [0, -512]]) { q.beginPath(); q.ellipse(x + ox, y + oy, w, w * (0.4 + RG() * 0.6), RG() * 3, 0, 7); q.fill() }
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 4
    return t
  })()
  const turf = turfTexture()
  disposable.push(turf)
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, vertexColors: true, roughness: 0.92, metalness: 0.02, bumpMap: grain, bumpScale: 0.65 })
  // скалы красят только траву: дорога на склоне остаётся земляной
  groundMat.defines = { ...groundMat.defines, GROUND_PLAN: 1 }
  disposable.push(grain)
  // дымка слабее на высоте: вершины дальних гор видны над горизонтом
  const hazeUni = { value: new THREE.Vector2(mtnOn ? Math.max(14, mAmp * 0.15) : 1e6, mtnOn ? Math.max(40, mAmp * 0.7) : 2e6) }
  const landShader = (sh: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }): void => {
    sh.uniforms.uGrain = { value: grain }
    sh.uniforms.uHz = hazeUni
    sh.uniforms.uTurf = { value: turf }
    sh.uniforms.uRock = { value: new THREE.Color('#8f8a7c') }
    sh.uniforms.uRocky = { value: mtnOn && !mountain ? 1 : 0 }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGr; varying float vGy; varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGr = position.xz; vGy = position.y; vWn = normalize(mat3(modelMatrix) * objectNormal);')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGr; varying float vGy; varying vec3 vWn; uniform sampler2D uGrain; uniform vec2 uHz; uniform vec3 uRock; uniform float uRocky;\nuniform sampler2D uTurf;\n#define LAID 0.0\n#define STONE(p) 0.0')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat steep = smoothstep(0.16, 0.52, 1.0 - abs(vWn.y));\nfloat g1 = texture2D(uGrain, vGr * 0.08).r;\nfloat g2 = texture2D(uGrain, vGr * 0.28 + 0.37).r;\nfloat crag = abs(sin(vGr.x * 0.09 + vGy * 0.12) * cos(vGr.y * 0.08 - vGy * 0.09));\nfloat rockStrata = texture2D(uGrain, vec2((vGr.x + vGr.y) * 0.04, vGy * 0.18)).r * (0.65 + 0.45 * crag);\ndiffuseColor.rgb *= mix(0.62 + 0.34 * g1 + 0.28 * g2, 0.44 + 0.78 * rockStrata, steep);\n#ifdef GROUND_PLAN\nfloat grassy = smoothstep(0.0, 0.05, diffuseColor.g - diffuseColor.r);\ndiffuseColor.rgb *= mix(vec3(dot(vColor.rgb, vec3(0.3, 0.5, 0.2))) / max(vColor.rgb, vec3(0.02)), vec3(1.0), grassy);\n#endif\nfloat lawn = smoothstep(0.02, 0.09, diffuseColor.g - diffuseColor.r) * smoothstep(0.02, 0.1, diffuseColor.g - diffuseColor.b) * (1.0 - steep);\n#ifdef GROUND_PLAN\nfloat bare = steep * grassy * smoothstep(3.0, 9.0, vGy) * uRocky;\nif (bare > 0.0) { float s1 = texture2D(uGrain, vec2((vGr.x - vGr.y) * 0.022, vGy * 0.075)).r, s2 = texture2D(uGrain, vec2(vGr.x + vGr.y * 0.6, vGy * 2.4) * 0.11).r, s3 = texture2D(uGrain, vGr * 0.45).r, capped = smoothstep(1.15, 1.45, max(vColor.r, vColor.b)); vec3 cliffs = mix(uRock * (0.25 + 0.75 * s1 + 0.9 * s2 * s2 + 0.3 * s3), vec3(0.78, 0.8, 0.84) * (0.8 + 0.3 * s2), capped); diffuseColor.rgb = mix(diffuseColor.rgb, cliffs / max(vColor.rgb, vec3(0.02)), bare * 0.85); }\n#endif\nif (lawn > 0.0) { float m1 = texture2D(uGrain, vGr * 0.0021 + 0.13).r * 0.6 + texture2D(uGrain, vGr * 0.0063).r * 0.4, m2 = texture2D(uGrain, vGr * 0.017 + 0.4).r; float dry = smoothstep(0.44, 0.6, m1 * 0.75 + m2 * 0.25); vec3 tone = mix(vec3(0.88, 0.92, 0.96), vec3(1.36, 1.02, 0.9), dry); diffuseColor.rgb *= mix(vec3(1.0), tone * (0.86 + 0.3 * m2), lawn); }' + turfColor)
      .replace('#include <normal_fragment_maps>', '#ifdef GROUND_PLAN\n' + turfNormal + '\n#else\n#include <normal_fragment_maps>\n#endif')
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\nfloat fogK = smoothstep(fogNear, fogFar, vFogDepth) * (1.0 - 0.6 * smoothstep(uHz.x, uHz.y, vGy));\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogK);\n#endif')
  }
  groundMat.onBeforeCompile = paving(THREE, disposable, sh => {
    landShader(sh)
    sh.uniforms.uContact = ao
    sh.uniforms.uSize = { value: new THREE.Vector2(W, H) }
    sh.uniforms.uEffects = effectsOn
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uContact; uniform vec2 uSize; uniform bool uEffects;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 planUV = vGr / uSize;
        if (uEffects && all(greaterThan(planUV,vec2(0.))) && all(lessThan(planUV,vec2(1.))))
          diffuseColor.rgb *= texture2D(uContact, vec2(planUV.x, 1.-planUV.y)).r;`)
  })
  const ground = new THREE.Mesh(groundGeo, groundMat)
  ground.receiveShadow = true
  scene.add(ground)
  if (mtnOn) {
    // «юбка»: местность за краем земли города — предгорья и хребты до горизонта; сетка втрое реже,
    // внутренний ряд клеток заходит под землю города, чтобы на стыке не было щелей
    const nxi = Math.round(GN / 3), nzi = Math.max(4, Math.round(GM / 3)), csx = EW / nxi, csz = EH / nzi
    const kx = Math.ceil(SKIRT / csx), kz = Math.ceil(SKIRT / csz), NX = nxi + kx * 2, NZ = nzi + kz * 2, L = NX + 1
    const n = L * (NZ + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), hs = new Float32Array(n)
    for (let j = 0; j <= NZ; j++)
      for (let i = 0; i <= NX; i++) {
        const q = j * L + i, ii = i - kx, jj = j - kz, x = x0 + ii * csx, z = z0 + jj * csz
        const inside = ii >= 0 && ii <= nxi && jj >= 0 && jj <= nzi
        const inner = ii > 0 && ii < nxi && jj > 0 && jj < nzi
        hs[q] = inner ? heightAt(x, z) - 6 : inside ? heightAt(x, z) : rawHeight(x, z)
        pos[q * 3] = x; pos[q * 3 + 1] = hs[q]; pos[q * 3 + 2] = z
      }
    const tmp = new THREE.Color()
    for (let j = 0; j <= NZ; j++)
      for (let i = 0; i <= NX; i++) {
        const q = j * L + i, y = hs[q]
        paintLand(tmp, pos[q * 3], pos[q * 3 + 2], y, Math.hypot((hs[i < NX ? q + 1 : q - 1] - y) / csx, (hs[j < NZ ? q + L : q - L] - y) / csz))
        col[q * 3] = tmp.r; col[q * 3 + 1] = tmp.g; col[q * 3 + 2] = tmp.b
      }
    const idx: number[] = []
    for (let j = 0; j < NZ; j++)
      for (let i = 0; i < NX; i++) {
        const ii = i - kx, jj = j - kz
        if (ii >= 1 && ii < nxi - 1 && jj >= 1 && jj < nzi - 1) continue
        const a = j * L + i, b = a + 1, c = a + L, d = c + 1
        idx.push(a, c, b, b, c, d)
      }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const mat = new THREE.MeshLambertMaterial({ color: groundFill, vertexColors: true })
    mat.onBeforeCompile = landShader as never
    scene.add(new THREE.Mesh(geo, mat))
    disposable.push(geo, mat)
  }
  disposable.push(groundGeo, groundMat)

  // ---------- материалы и куски города ----------
  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 })
  const roofMat = new THREE.MeshStandardMaterial({ name: 'city-roof', vertexColors: true, side: THREE.DoubleSide, roughness: 0.74 })
  const glowMat = new THREE.MeshBasicMaterial({ color: '#39464f', toneMapped: false, side: THREE.DoubleSide, fog: true })
  // стены и крыши читают общий атлас: кладка, дерево, окна и черепица без лишних треугольников
  const facade: FacadeUniforms = { uFac: { value: facadeTexture(opts.mobile ? 128 : 256) }, uNight: { value: 0 }, uLit: { value: st.lit } }
  useFacadeAtlas(solidMat, facade)
  useFacadeAtlas(roofMat, facade)
  disposable.push(solidMat, roofMat, glowMat, facade.uFac.value)
  const CHUNK = Math.max(90, radius / (opts.mobile ? 2 : 3))
  interface Chunk { solid: Bucket; roof: Bucket; glow: Bucket }
  const chunks = new Map<string, Chunk>()
  const chunkAt = (x: number, z: number): Chunk => {
    const key = `${Math.floor(x / CHUNK)}:${Math.floor(z / CHUNK)}`
    let c = chunks.get(key)
    if (!c) chunks.set(key, (c = { solid: new Bucket(), roof: new Bucket(), glow: new Bucket() }))
    return c
  }
  // детальность по размеру: столица в десять тысяч домов и деревня строятся по-разному
  const detail = opts.mobile ? (N > 900 ? 0 : N > 250 ? 1 : 2) : N > 5000 ? 0 : N > 1800 ? 1 : 2

  const tops = new Float32Array(N)
  const crenel = (ch: Chunk, a: P2, b: P2, y: number, col: string, t: number, step = 2.1): void => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(b[1] - a[1], b[0] - a[0])
    const n = Math.max(1, Math.floor(len / step))
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n
      ch.solid.box(a[0] + (b[0] - a[0]) * f, y, a[1] + (b[1] - a[1]) * f, (len / n) * 0.55, 1.1, t, col, rot)
    }
  }

  const faithSign = (b: Bucket, x: number, y: number, z: number, rot: number, moon: boolean): void => {
    const col = moon ? '#16141a' : '#d8c070', cy = y + 1.75, cs = Math.cos(rot), sn = Math.sin(rot)
    const p = (a: number, r: number, up = 0): V3 => [x + Math.cos(a) * r * cs, cy + up + Math.sin(a) * r, z + Math.cos(a) * r * sn]
    b.box(x, y - 0.2, z, 0.15, moon ? 1.4 : 1.2, 0.15, col, rot)
    const n = 14
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, c = ((i + 1) / n) * 6.283
      if (moon) { if (i < n / 2 + 1 && i > 0) continue; const w = (q: number): number => 0.62 - 0.4 * Math.max(0, -Math.sin(q)); b.quad(p(a, 0.72), p(c, 0.72), p(c, w(c)), p(a, w(a)), col) }
      else b.quad(p(a, 0.62), p(c, 0.62), p(c, 0.4), p(a, 0.4), col)
    }
    if (!moon) for (let i = 0; i < 7; i++) { const a = 1.571 + (i / 7) * 6.283; b.tri(p(a - 0.17, 0.62), p(a + 0.17, 0.62), p(a, 1.08), col) }
  }

  const monStyle: MonStyle = {
    // смолёное дерево на больших гладких стенах уходило в черноту
    wall: S.style === 'norse' || S.style === 'viking' ? mixHex(mixHex(st.wall, st.plaster[0], 0.35), '#b8946a', 0.42) : mixHex(st.wall, st.plaster[0], 0.35),
    stone: st.stone,
    roof: S.style === 'styria' || S.style === 'ondr' ? '#241f2c' : S.style === 'okr' ? '#24242a' : st.roof[0],
    dark: S.style === 'styria' ? '#1f1c24' : st.tower,
    pillar: mixHex(st.plaster[2], '#ffffff', 0.3),
    banner: S.style === 'styria' ? '#2a1a2a' : S.style === 'dctm' || S.style === 'nall' ? '#2a2228' : S.style === 'jaka' ? '#c99848' : S.style === 'yatagan' ? '#66123f' : S.style === 'noks' ? '#3c6e5c' : S.style === 'orda' ? '#a4523b' : S.style === 'ondr' ? '#8e1e2c' : S.style === 'lup' ? '#3a664c' : S.style === 'osh' ? '#f0eee8' : S.style === 'buv' ? '#7a2220' : S.style === 'church' ? '#d8c070' : '#8f2f2f',
    timber: st.timber
  }
  const wonderOut: WonderOut = { giants: [], trees: [], bushes: [] }
  const citadelOut: CitadelOut = { beats: [], flags: [] }
  const monOut: MonOut = { smoke: [], beacon: [], spin: [], herd: [] }
  const extraSmoke: V3[] = []
  const signs: Site[] = [], laundry: Site[] = [], barrels: Site[] = [], lamps: Site[] = []
  const glows: number[] = []
  const sunGlints: number[] = []
  const extraClimbs: { ax: number; az: number; bx: number; bz: number; w: number; ya: number; yb: number }[] = []
  const chimneys: [number, number, number][] = []
  // кабачок: вывеска на столбе (в Церкви Тьмы и Пустоши — без вывесок), столы и лавки
  const tavern = (q: { x: number; z: number; y: number; rot: number; ch: Chunk }): void => {
    const c = Math.cos(q.rot), n = Math.sin(q.rot), b = q.ch.solid
    if (S.style !== 'dctm' && S.style !== 'nall') {
      const foot = Math.min(q.y, heightAt(q.x + c * 2, q.z + n * 2)) - 0.2
      b.box(q.x + c * 2, foot, q.z + n * 2, 0.14, q.y + 3.1 - foot, 0.14, st.timber)
      b.box(q.x + c * 2.3, q.y + 2.98, q.z + n * 2.3, 0.9, 0.1, 0.1, st.timber, q.rot)
      b.box(q.x + c * 2.3, q.y + 2.2, q.z + n * 2.3, 0.75, 0.75, 0.06, S.style === 'styria' ? '#3a2c3a' : '#a8862e', q.rot)
    }
    // стол на козлах и две лавки, каждый по своей земле
    for (const sd of [-1.1, 0.5]) {
      const tx = q.x + c * sd, tz = q.z + n * sd, y = Math.max(...[-0.5, 0.5].map((d) => heightAt(tx + c * d, tz + n * d)))
      const bench = (off: number, top: number, wide: number, col: string): void => {
        const x = tx - n * off, z = tz + c * off
        b.box(x, y + top - 0.08, z, 1.3, 0.08, wide, col, q.rot)
        for (const d of [-0.5, 0.5]) { const px = x + c * d, pz = z + n * d, g = heightAt(px, pz) - 0.12; b.box(px, g, pz, 0.09, y + top - 0.08 - g, wide * 0.8, '#5a4028', q.rot) }
      }
      bench(0, 0.8, 0.7, '#7a5a38'); bench(-0.68, 0.44, 0.27, '#6a4a2c'); bench(0.68, 0.44, 0.27, '#6a4a2c')
      for (const [d, o] of [[-0.35, 0.15], [0.3, -0.18]]) b.cyl(tx + c * d - n * o, y + 0.8, tz + n * d + c * o, 0.07, 0.15, 7, '#b99a62')
    }
  }
  const customCtx: CityCustomCtx = {
    seedName, style: S.style, st, W, H, k, center, radius, detail, mobile: opts.mobile, hasWater, DECK: 1.5, N,
    blds, squares, dists, waters, rivers, roads, bridges: bridgeList, walls: wallLines, marks,
    heightAt, gridAt, fillPoly, fillLine, blockProp, chunkAt, smokeSrc: extraSmoke, glows, sunGlints,
    addClimb: (ax, az, bx, bz, w, ya, yb) => extraClimbs.push({ ax, az, bx, bz, w, ya, yb }),
    rng, hashOf, mixHex, centerOf, areaOf, pointIn, obbOf,
  }
  const landmarks = { style: S.style, palette: monStyle, scene, solidMat, roofMat, mobile: opts.mobile, heightAt, newBucket: () => new Bucket(), disposable }
  if (plaza) buildLandmark(plaza, landmarks)
  // каменные стены замков, храмов и мельниц получают ту же кладку, что городская стена
  const hueOf = (h: string): number[] => { const q = new THREE.Color(h), m = Math.max(q.r, q.g, q.b) || 1; return [q.r / m, q.g / m, q.b / m] }
  const masonry = [st.stone, st.wall, monStyle.stone, monStyle.wall].map(hueOf)
  const plankHue = ['#a97e4f', '#9b7145', '#b58a59', '#8f683f'].map(hueOf)
  const clad = (b: Bucket, from: number, yard = false): void => {
    const gap = (h: number[], q: number[]): number => Math.abs(h[0] - q[0]) + Math.abs(h[1] - q[1]) + Math.abs(h[2] - q[2])
    const { p, c, f, t } = b
    while (f.length < (from / 3) * 4) f.push(0, 0, 0, 1)
    while (t.length < from) t.push(0, 0, 0)
    for (let i = from; i < p.length; i += 9) {
      const m = Math.max(c[i], c[i + 1], c[i + 2]) || 1, ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, nz), big = Math.hypot(l, ny) > 2.4
      const wall = big && Math.abs(ny) < l * 0.4 && m > 0.12 && masonry.some((q) => Math.abs(q[0] - c[i] / m) + Math.abs(q[1] - c[i + 1] / m) + Math.abs(q[2] - c[i + 2] / m) < 0.035)
      // рабочие постройки: дощатые стены — доской, верх под фахверком — штукатуркой, низ — кладкой
      const h = [c[i] / m, c[i + 1] / m, c[i + 2] / m], wood = yard && big && !wall && Math.abs(ny) < l * 0.4 && plankHue.some((q) => gap(h, q) < 0.03)
      const skin = wood ? WALL.planks : yard && gap(h, hueOf(monStyle.wall)) < gap(h, hueOf(monStyle.stone)) ? WALL.plaster : WALL.ashlar
      for (let j = 0; j < 9; j += 3) { if (wall || wood) f.push((p[i + j] * nz - p[i + j + 2] * nx) / l / 3, p[i + j + 1] / 3, skin, 1); else f.push(0, 0, 0, 1); t.push(0, 0, 0) }
    }
  }
  // крыши больших зданий кроются тем же, чем дома вокруг: раньше они были ровно закрашены
  const lookHere = resolveHouseStyle(S.style, st, S.country || opts.state || '', rural ? Math.min(59, N) : N)
  const roofSkin = ROOF[lookHere.roofMat === 'thatch' || lookHere.roofMat === 'turf' ? 'shingle' : lookHere.roofMat]
  monStyle.flat = lookHere.wall === 'adobe'
  const cladRoof = (b: Bucket, from: number): void => {
    const { p, f, t } = b
    while (f.length < (from / 3) * 4) f.push(0, 0, 0, 1)
    while (t.length < from) t.push(0, 0, 0)
    for (let i = from; i < p.length; i += 9) {
      if (f.length > (i / 3) * 4) continue
      const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, nz), n = Math.hypot(l, ny)
      const slope = l > n * 0.12 && Math.abs(ny) > n * 0.08 && n > 0.6
      for (let j = 0; j < 9; j += 3) { if (slope) f.push((p[i + j] * nz - p[i + j + 2] * nx) / l / 1.6, (p[i + j + 1] * n) / l / 1.6, roofSkin, 1); else f.push(0, 0, 0, 1); t.push(0, 0, 0) }
    }
  }
  const mod = townMod
  for (const m of mons) {
    const info: CustomMonInfo = { ...m, name: marks.get(m.i) ?? '', y: heightAt(m.x, m.z) }
    if (m.kind === 'whitecitadel') {
      tops[m.i] = buildCitadel(chunkAt(m.x, m.z), m.x, m.z, Math.min(m.L, m.W) / 2, Math.PI / 2, heightAt(m.x, m.z), !!opts.mobile, citadelOut)
      continue
    }
    const customTop = isWonder(m.kind) ? null : (mod?.buildCustomLandmark?.(customCtx, info) ?? null)
    const body = chunkAt(m.x, m.z).solid, from = body.p.length, cover = chunkAt(m.x, m.z).roof, fromRoof = cover.p.length
    tops[m.i] = customTop ?? (isOutskirt(m.kind) ? buildOutskirt(m.kind, chunkAt(m.x, m.z), m.x, m.z, m.rot, m.L, m.W, heightAt(m.x, m.z), monStyle, monOut, heightAt) : null) ?? (isWonder(m.kind) ? buildWonder(m.kind, chunkAt(m.x, m.z), m.x, m.z, m.rot, m.L, m.W, heightAt(m.x, m.z), monStyle, monOut, wonderOut) : null) ?? (isWorkyard(m.kind) ? buildYard(m.kind, chunkAt(m.x, m.z), m.x, m.z, m.rot, m.L, m.W, heightAt(m.x, m.z), monStyle, monOut, heightAt) : null) ?? buildLandmark(m, landmarks) ?? buildMonument((m.kind === 'market' ? 'hall' : m.kind) as MonKind, chunkAt(m.x, m.z), m.x, m.z, m.rot, m.L, m.W, heightAt(m.x, m.z), monStyle, monOut)
    if (!customTop && !orcCamp && S.style !== 'viking') { clad(body, from, isWorkyard(m.kind) || m.kind === 'meadhall' || m.kind === 'clockwork'); cladRoof(cover, fromRoof) }
  }
  // кварталы народов: где живут дварфы, эльфы или орки, часть кварталов строится в их духе — так каждый город свой
  const population = populationFor({ population: opts.population, state: opts.state, culture: opts.culture, style: S.style, forest: forestCover, hills: !!S.hills, rocky: !!S.rocky, water: hasWater, buildings: N })
  const popTotal = population.reduce((s, q) => s + q.weight, 0) || 1
  const shareOf = (ids: string[]): number => population.filter((q) => ids.includes(q.race.id)).reduce((s, q) => s + q.weight, 0) / popTotal
  const CULT_SHARE = { dwarf: shareOf(['dwarves', 'gnomes']), elf: shareOf(['high-elves', 'wood-elves', 'sylva', 'eleons', 'eluins']), orc: shareOf(['orcs', 'ogres', 'goliaths', 'tsions']) }
  type Cult = 'human' | 'gnome' | keyof typeof CULT_SHARE
  const dwStyle = S.style === 'dwarf' || S.style === 'deep'
  const gnStyle = S.style === 'gnome'
  const elStyle = S.style === 'elf' || S.style === 'silva'
  const pickCult = (u: number, k: number): Cult => {
    let acc = 0
    for (const [c, s] of Object.entries(CULT_SHARE) as [Cult, number][]) {
      acc += s * k
      if (u < acc) return c
    }
    return 'human'
  }
  const distRnd = rng(hashOf(seedName) + 4049)
  const distCult = S.dist.map(() => pickCult(distRnd(), 1.6))
  const houseCult = (idx: number, u: number): Cult => {
    if (dwStyle) return 'dwarf'
    if (ofir || grotta || S.style === 'grotta-surface') return 'human'
    if (gnStyle) return 'gnome'
    if (elStyle) return u < 0.85 ? 'elf' : 'human'
    if (S.style === 'olek' || S.style === 'ondr' || S.style === 'etow') return 'human' // элуины/О'Ндар/Вост. Башня используют свой каменный/стеклянный стиль, а не бело-зелёный Сильвленд
    const dc = distCult[blds[idx].d] ?? 'human'
    if (dc !== 'human') return u < 0.75 ? dc : 'human'
    return pickCult(u, 0.35)
  }
  const CULT_LOOK = {
    dwarf: { wall: ['#8d8579', '#7d766c', '#9a9184', '#867c6e'], roof: ['#4f4a45', '#5b5149', '#463f3a', '#5e5048'], shutter: '#3b3633', pitch: 0.55, eave: -0.3 },
    elf: { wall: ['#eef0e4', '#e2e9dc', '#f2eee0', '#dfe6d6'], roof: ['#4f7a5a', '#3f6b66', '#5c7f4a', '#6a8a6a'], shutter: '#5d7f5a', pitch: 1.75, eave: 0.9 },
    orc: { wall: ['#6b5136', '#5c4630', '#74583a', '#4f3c2a'], roof: ['#7d6a4a', '#6a5a3c', '#857150', '#5f5238'], shutter: '', pitch: 0.85, eave: -0.2 },
    gnome: { wall: ['#d9c27a', '#c97a5a', '#7aa3a0', '#e0d0b0', '#b8c9a0', '#d99a6a', '#c9b0d0'], roof: ['#4f8a78', '#5a9a86', '#a8552f', '#3f6a8a', '#8a3a3a', '#b8783a'], shutter: '#2f5a6a', pitch: 1.45, eave: 0.4 }
  }
  const FLOWERS = ['#c0504d', '#d9a441', '#8e5ea2', '#e07a9a', '#f0d36a']
  // у каждого поселения своё лицо: оттенок штукатурки, тон крыш, крутизна скатов, ставни, сколько цветов и дворов
  const TR = rng(hashOf(seedName) + 77)
  const town = {
    tint: ['#ffffff', '#f3e3c4', '#e6eee6', '#f6e8dc', '#ece0d4', '#f0efe0'][Math.floor(TR() * 6)],
    tintK: 0.1 + TR() * 0.22,
    roofTone: ['#7a3a2a', '#5d4a3e', '#8a5a30', '#4a5a6a', '#6a6a3a', '#9a4a2a'][Math.floor(TR() * 6)],
    roofK: TR() * 0.3,
    pitchK: 0.85 + TR() * 0.35,
    shutters: [['#3f6a4a', '#2f4f6a'], ['#8a3a2a', '#3a3a3a'], ['#4a6a8a', '#d8c9a0'], ['#5a7a3a', '#8a6a3a'], ['#2a4a6a', '#6a2a2a']][Math.floor(TR() * 5)],
    flowers: 0.5 + TR() * 1.0,
    // дворы с огородами: в деревне почти у каждого дома, в большом городе — только на окраинах
    yard: N < 80 ? 0.85 : N < 300 ? 0.45 : 0.12
  }
  const AWNINGS = S.style === 'styria' ? ['#2a2230', '#3a2c3a', '#40303a'] : S.style === 'viking' ? ['#6a5440', '#7a6650', '#5a4634', '#8a7a62'] : ['#b03a2e', '#d9b44a', '#3f6a8a', '#5d8a4a', '#c97a3a', '#e8e0c8']
  const hs = resolveHouseStyle(S.style, st, S.country || opts.state || '', rural ? Math.min(59, N) : N)
  // этажность растёт к площади
  const hub0: P2 = squares[0] ? centerOf(squares[0]) : center
  const coreSpan = Math.max(45, Math.min(radius, coreR) * 0.85)
  const pickForm = (u: number): RoofForm => {
    let sum = hs.roofs.reduce((n, q) => n + q[1], 0) * u
    for (const [form, w] of hs.roofs) if ((sum -= w) < 0) return form
    return hs.roofs[0][0]
  }
  // один дом заданной детальности; случайность своя у каждого дома, поэтому при достройке он остаётся тем же
  const buildHouse = (idx: number, ch: Chunk, detail: number, first: boolean): void => {
    const b = blds[idx]
    let r = b.r.filter((p, i) => { const q = b.r[(i + 1) % b.r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.25 })
    if (r.length < 3) { r = b.r; if (r.length < 3) return }
    const ctr = centerOf(r)
    // пол — по самому высокому углу участка, ниже его добирает цоколь
    const ground0 = heightAt(ctr[0], ctr[1])
    let highest = ground0
    for (let i = 0; i < r.length; i++) {
      const [x, z] = r[i], [u, v] = r[(i + 1) % r.length]
      const n = relief ? Math.ceil(Math.hypot(u - x, v - z) / 1.5) : 1
      for (let j = 0; j < n; j++) highest = Math.max(highest, heightAt(x + (u - x) * j / n, z + (v - z) * j / n))
    }
    const base = S.style === 'silva' ? ground0 : (relief ? highest : Math.min(ground0 + 2.2, highest)) + .04
    if (abandoned) {
      const ruinsTop = ugluk ? modUgluk.ruinedCurtain(customCtx, ch, r, idx) : null
      if (ruinsTop !== null) {
        tops[idx] = ruinsTop
        return
      }
      let top = base
      r.forEach(([x, z], i) => {
        if ((i + idx) % 4 === 0) return
        const [nx, nz] = r[(i + 1) % r.length]
        const foot = Math.min(heightAt(x, z), heightAt(nx, nz)) - 0.2
        const cap = Math.max(heightAt(x, z), heightAt(nx, nz)) + 0.5 + ((i + idx) % 3) * 0.34
        ch.solid.box((x + nx) / 2, foot, (z + nz) / 2, Math.hypot(nx - x, nz - z), cap - foot, 0.42, st.stone, Math.atan2(nz - z, nx - x))
        top = Math.max(top, cap)
      })
      tops[idx] = top
      return
    }
    if (ugluk) {
      tops[idx] = modUgluk.shelter(customCtx, ch, r, idx)
      return
    }
    const area = Math.abs(areaOf(r))
    const kind0 = kindOf(idx)
    const vik = S.style === 'viking'
    // у викингов цитадель и ратуша — не каменные башни, а большие длинные залы
    const hall = (vik || orcCamp) && (kind0 === 'keep' || kind0 === 'civic')
    const kind = hall ? '' : kind0
    const rv = rng(hashOf(seedName) + idx * 7919 + 13)
    const rx = rng(hashOf(seedName) + idx * 104729 + 77)
    const orient = areaOf(r) > 0 ? 1 : -1

    // ось конька — длинная сторона наименьшего описанного прямоугольника
    let best = 1e18, ux = 1, uz = 0, u0 = 0, u1 = 0, v0 = 0, v1 = 0
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length]
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      const ax = (q[0] - p[0]) / l, az = (q[1] - p[1]) / l
      let a0 = 1e9, a1 = -1e9, c0 = 1e9, c1 = -1e9
      for (const w of r) {
        const u = w[0] * ax + w[1] * az, v = -w[0] * az + w[1] * ax
        a0 = Math.min(a0, u); a1 = Math.max(a1, u); c0 = Math.min(c0, v); c1 = Math.max(c1, v)
      }
      const s = (a1 - a0) * (c1 - c0)
      if (s < best) {
        best = s
        if (a1 - a0 >= c1 - c0) { ux = ax; uz = az; u0 = a0; u1 = a1; v0 = c0; v1 = c1 } else { ux = -az; uz = ax; u0 = c0; u1 = c1; v0 = -a1; v1 = -a0 }
      }
    }
    const vc = (v0 + v1) / 2, hw = Math.max(0.8, (v1 - v0) / 2)
    const toUV = (p: P2): P2 => [p[0] * ux + p[1] * uz, -p[0] * uz + p[1] * ux - vc]
    const fromUV = (u: number, v: number): P2 => [u * ux - (v + vc) * uz, u * uz + (v + vc) * ux]

    const far = smooth(0.3, 1.15, Math.hypot(ctr[0] - hub0[0], ctr[1] - hub0[1]) / coreSpan)
    let floors = Math.max(1, Math.floor(hs.floorsCenter + (hs.floorsEdge - hs.floorsCenter) * far + rv() * 0.9 - 0.2))
    if (area < 24) floors = 1
    else if (area < 45) floors = Math.min(floors, 2)
    const cult: Cult = kind ? 'human' : houseCult(idx, rng(hashOf(seedName) + idx * 104729)())
    const look = cult === 'human' || orcCamp ? null : CULT_LOOK[cult]
    if (cult === 'dwarf' || cult === 'orc') floors = Math.max(1, floors - 1)
    if (cult === 'gnome' && area < 140) floors += 1
    if (vik || orcCamp || grotta) floors = 1
    if (rural && !kind) floors = Math.min(2, floors)
    if (S.floors?.[idx] && !kind && !vik && !orcCamp && !grotta) floors = Math.max(1, Math.min(9, Math.round(S.floors[idx])))
    if (kind === 'civic') floors = Math.max(floors, 3)
    const walls = hs.wallColors ?? st.plaster
    const plaster0 = look ? look.wall[Math.floor(rv() * look.wall.length)] : mixHex(walls[Math.floor(rv() * walls.length)], town.tint, town.tintK)
    // у каждого дома свой оттенок стены: светлее или темнее, чуть к общей пастельной гамме
    const plaster = mixHex(mixHex(plaster0, rx() < 0.5 ? '#e8dcc0' : '#b9a98c', rx() * (look ? 0.1 : 0.22)), '#cfc2a4', look ? 0.04 : 0.12)
    const quoin = rx() < 0.4
    const tiles = look ? look.roof : hs.roofColors ?? S.droof[b.d] ?? S.roof ?? st.roof
    const pal = S.style !== 'empire' || look ? tiles : rx() < 0.1 ? ['#6f6478', '#5f6672'] : rx() < 0.12 ? ['#a98a55', '#9c7f50'] : tiles.map((q) => mixHex(q, '#a0674c', 0.42))
    const roofCol = kind === 'temple' ? (vik ? mixHex(st.tower, '#8a6a48', 0.4) : st.tower) : kind === 'keep' ? mixHex(st.stone, '#000', 0.2) : look ? pal[Math.floor(rv() * pal.length)] : mixHex(pal[Math.floor(rv() * pal.length)], town.roofTone, town.roofK * rv())
    const stoneBody = !vik && (kind === 'temple' || kind === 'keep' || kind === 'civic')
    // хоф у викингов — деревянный, но светлее жилых срубов, чтобы не сливаться в чёрную глыбу
    const wallCol = stoneBody ? mixHex(st.wall, st.plaster[0], 0.3) : vik && kind === 'temple' ? mixHex(plaster, '#9a7a52', 0.35) : plaster
    // у соседей разная высота этажа — линия крыш не строем
    const fh = kind === 'keep' ? 4 : 2.7 + rx() * 0.5
    let h0 = fh + 0.35 + (look?.eave ?? 0)
    let eave = h0 + (floors - 1) * fh
    if (orcCamp) h0 = eave = hall || kind ? 4.1 : 2.8
    else if (kind === 'temple') { floors = 1; h0 = eave = vik ? Math.min(7, 4.5 + Math.sqrt(area) * 0.1) : Math.min(16, 8 + Math.sqrt(area) * 0.2) }
    else if (kind === 'keep') { eave = Math.min(22, 11 + Math.sqrt(area) * 0.3); floors = Math.floor(eave / fh); h0 = eave - (floors - 1) * fh }
    else if (vik) h0 = eave = hall ? 4.4 : 2.7
    // дварфы лиги: плоская каменная крыша с парапетом, на ней сушат руду
    let form: RoofForm = pickForm(rx())
    if (kind === 'keep' || (dwStyle && !kind && !hall)) form = 'flat'
    else if (vik) form = 'steep'
    else if (cult === 'gnome' || cult === 'elf' && !elStyle) form = 'steep'
    else if (cult === 'orc' || cult === 'dwarf') form = 'gable'
    else if (kind) form = hs.roofs[0][0] === 'curved' ? 'curved' : 'steep'
    if ((grotta || ofir) && !kind) form = 'flat'
    let flat = form === 'flat'
    // эльфы строят высокие крутые крыши, дварфы — низкие каменные, орки — приземистые
    const pf0 = st.pitch * (look?.pitch ?? 1) * (kind ? 1 : town.pitchK)
    const pf = form === 'steep' ? Math.max(pf0 * 1.08, 1.05) : form === 'gable' && !look ? Math.max(0.42, Math.min(1.05, pf0)) : form === 'hip' ? Math.max(0.42, Math.min(0.85, pf0)) : form === 'curved' ? Math.max(0.55, Math.min(0.85, pf0)) : form === 'pyramid' ? Math.max(0.95, pf0) : pf0
    const rise = flat ? 0 : Math.min(hw * pf, hw > 8 ? (cult === 'elf' ? 11 : hall ? 12 : vik ? 9 : 7) : 99)
    let pitch = flat ? 0 : rise / hw
    tops[idx] = base + eave + rise + (flat ? 0.6 : 0)
    // Сильвленд: каждый дом — живое дерево с дуплом; ни стен, ни крыш. Дверь, окна и лестница вырезаны в стволе
    if (S.style === 'silva') {
      const big = kind === 'keep' || kind === 'civic' || kind === 'temple'
      const R = Math.min(3.8, (0.8 + Math.sqrt(area) * 0.13) * (big ? 1.45 : 1))
      const sp = big ? (kind === 'temple' ? 1 : 0) : Math.floor(rv() * 6)
      const H = 4.8 + floors * 2.9 + (big ? 4.5 : 0) + (sp === 4 ? 3 : 0)
      const BARK = ['#6a4a2c', '#e2ded0', '#7a6a50', '#8a8478', '#5a4030', '#6a5a3e'][sp]
      const LEAF = [['#4f7a34', '#5a8a3a', '#3f6a2e'], ['#8aae48', '#9ab852', '#7a9e42'], ['#6a9a3e', '#76a846', '#5a8a38'], ['#5a7a3a', '#8a7a2e', '#6a8a3a'], ['#2f5a3a', '#3a6a42', '#27503a'], ['#8aa050', '#9ab060', '#7a9444']][sp]
      const lc = (): string => LEAF[Math.floor(rv() * LEAF.length)]
      const rT = (y: number): number => R * (1 - 0.28 * ((y - base) / H))
      // направление двери: к самой длинной стороне участка
      let bi = 0, bl = 0
      for (let i = 0; i < r.length; i++) { const l = Math.hypot(r[(i + 1) % r.length][0] - r[i][0], r[(i + 1) % r.length][1] - r[i][1]); if (l > bl) { bl = l; bi = i } }
      const mx0 = (r[bi][0] + r[(bi + 1) % r.length][0]) / 2 - ctr[0], mz0 = (r[bi][1] + r[(bi + 1) % r.length][1]) / 2 - ctr[1]
      const a0 = Math.atan2(mz0, mx0) + (rv() - 0.5) * 0.5
      const cx0 = ctr[0], cz0 = ctr[1]
      const polar = (a: number, d: number): [number, number] => [cx0 + Math.cos(a) * d, cz0 + Math.sin(a) * d]
      // ствол и лёгкое расширение у корней
      ch.solid.cyl(cx0, base - 0.5, cz0, R * 1.18, 1.3, 12, BARK, R, false)
      ch.solid.cyl(cx0, base + 0.8, cz0, R, H - 0.8, 12, BARK, R * 0.72, true)
      if (detail >= 1) {
        for (let k = 0; k < 5; k++) {
          const a = a0 + 0.6 + (k / 5) * Math.PI * 2 + (rx() - 0.5) * 0.4, [rx1, rz1] = polar(a, R * 0.8), [rx2, rz2] = polar(a, R + 1.5 + rx() * 1.2)
          const px = -Math.sin(a) * 0.45, pz = Math.cos(a) * 0.45
          ch.solid.tri([rx1, base + 1.5, rz1], [rx2 + px, base - 0.1, rz2 + pz], [rx2 - px, base - 0.1, rz2 - pz], BARK)
          ch.solid.tri([rx1, base + 1.5, rz1], [rx2 - px, base - 0.1, rz2 - pz], [rx2 + px, base - 0.1, rz2 + pz], BARK)
        }
        if (sp === 1) for (let k = 0; k < 7; k++) { const a = rx() * 6.28, y = base + 0.8 + rx() * (H - 1.5), [qx, qz] = polar(a, rT(y) * 0.97); ch.solid.box(qx, y, qz, 0.1, 0.12, 0.5, '#2f2c28', a) }
      }
      // дверь в дупле, лестница из корней
      const [dx0, dz0] = polar(a0, R * 0.95)
      ch.solid.box(dx0, base, dz0, 0.26, 2.15, 1.25, mixHex(BARK, '#000', 0.4), a0)
      ch.solid.box(dx0, base + 0.05, dz0, 0.34, 2.3, 1.45, mixHex(BARK, '#000', 0.2), a0)
      ch.solid.box(dx0, base, dz0, 0.3, 2.1, 1.2, '#241a10', a0)
      ch.glow.box(dx0, base + 0.6, dz0, 0.34, 0.7, 0.5, '#ffffff', a0)
      for (let s = 0; s < 3; s++) { const [sx1, sz1] = polar(a0, R + 0.5 + s * 0.7); ch.solid.box(sx1, base - 0.15, sz1, 0.9, 0.3 + (2 - s) * 0.14, 1.5 - s * 0.2, mixHex(BARK, '#3a2a18', 0.3), a0) }
      // окна-дупла по ярусам
      if (detail >= 1) {
        const nW = Math.min(3, floors + (big ? 1 : 0))
        for (let k = 0; k < nW; k++) {
          const y = base + 2.7 + k * 2.7
          if (y > base + H - 1.4) break
          for (const sg of [-1, 1]) {
            const a = a0 + sg * (0.8 + k * 0.12), [qx, qz] = polar(a, rT(y) * 0.96)
            ch.solid.box(qx, y, qz, 0.24, 0.95, 0.62, mixHex(BARK, '#000', 0.45), a)
            ch.solid.box(qx, y + 0.06, qz, 0.28, 0.8, 0.5, '#1f1810', a)
            if (rx() < 0.65) ch.glow.box(qx, y + 0.12, qz, 0.31, 0.62, 0.38, '#ffffff', a)
          }
        }
      }
      // крона
      const cr = Math.min(8.5, R * 2.5 + 2.3 + (big ? 1.5 : 0))
      const yb = base + H - 1
      if (sp === 4) {
        for (let t = 0; t < 4; t++) { const rr = cr * (0.95 - t * 0.2), y = base + H * 0.3 + t * H * 0.24; ch.solid.cyl(cx0, y, cz0, rr, H * 0.3, 9, lc(), 0.05, true) }
      } else if (sp === 1) {
        ch.solid.cyl(cx0, yb - 0.5, cz0, cr * 0.5, cr * 0.5, 8, lc(), cr * 0.8)
        ch.solid.cyl(cx0, yb, cz0, cr * 0.8, cr * 0.7, 8, lc(), cr * 0.9)
        ch.solid.cyl(cx0, yb + cr * 0.7, cz0, cr * 0.9, cr * 0.6, 8, lc(), cr * 0.25)
      } else {
        ch.solid.cyl(cx0, yb - 0.8, cz0, cr * 0.45, cr * 0.5, 9, lc(), cr * 0.95)
        ch.solid.cyl(cx0, yb - 0.3, cz0, cr * 0.95, cr * 0.7, 9, lc(), cr)
        ch.solid.cyl(cx0, yb + cr * 0.4, cz0, cr, cr * 0.6, 9, lc(), cr * 0.45)
        if (detail >= 1) for (let k = 0; k < 3; k++) { const a = rx() * 6.28, [bx, bz] = polar(a, cr * 0.7); ch.solid.cyl(bx, yb - 0.2 + rx() * 1.2, bz, cr * 0.42, cr * 0.45, 7, lc(), cr * 0.2) }
      }
      if (sp === 5 && detail >= 1) for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.28, [qx, qz] = polar(a, cr * 0.97), px = -Math.sin(a) * 0.3, pz = Math.cos(a) * 0.3; ch.solid.quad([qx - px, yb - 0.2, qz - pz], [qx + px, yb - 0.2, qz + pz], [qx + px, yb - 3.2, qz + pz], [qx - px, yb - 3.2, qz - pz], LEAF[1]) }
      // фонари в кроне и лианный подъёмник
      if (detail >= 1) {
        for (let k = 0; k < (big ? 4 : 2); k++) { const a = a0 + 0.5 + k * 1.6, [lx, lz] = polar(a, cr * 0.55); ch.solid.box(lx, yb + 0.2, lz, 0.05, 1.2, 0.05, '#4a5a2a'); ch.glow.box(lx, yb - 0.4, lz, 0.34, 0.5, 0.34, '#ffffff', a) }
        if (H > 8 && rx() < 0.55) { const a = a0 + 2.4, [lx, lz] = polar(a, R + 0.35); ch.solid.box(lx, base, lz, 0.06, H - 1, 0.06, '#5a6a2e'); ch.solid.box(lx, base + 0.6 + rx() * (H * 0.5), lz, 0.9, 0.12, 0.9, '#8a6a3a', a) }
        if (first && rv() < 0.4 && chimneys.length < 400) chimneys.push([cx0, base + H * 0.6, cz0])
      }
      // ветви-мостки к соседним деревьям
      if (detail >= 1) {
        for (let k = 0; k < 4; k++) {
          const a = a0 + k * Math.PI / 2 + 0.7
          for (let dd = 4; dd <= 15; dd += 1.5) {
            const [qx, qz] = polar(a, dd), v = gridAt(qx, qz)
            if (v > 0 && v !== idx + 1) {
              if (v - 1 < idx) break
              const oc = centerOf(blds[v - 1].r), L = Math.hypot(oc[0] - cx0, oc[1] - cz0), an = Math.atan2(oc[1] - cz0, oc[0] - cx0)
              const y = Math.max(base, heightAt(oc[0], oc[1])) + 4.6
              const ln = L - R - 1.4
              if (ln > 1.5 && ln < 16) {
                const [px, pz] = polar(an, R + 0.7 + ln / 2)
                ch.solid.box(px, y, pz, ln, 0.14, 1.0, '#7a5a30', an)
                for (const sg of [-1, 1]) ch.solid.box(px - Math.sin(an) * sg * 0.5, y + 0.8, pz + Math.cos(an) * sg * 0.5, ln, 0.05, 0.05, '#5a6a2e', an)
              }
              break
            }
          }
        }
      }
      tops[idx] = base + H + cr * 0.6
      return
    }

    const edges: HouseEdge[] = r.map((a, i) => {
      const c = r[(i + 1) % r.length]
      const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1
      const nx = ((c[1] - a[1]) / l) * orient, nz = (-(c[0] - a[0]) / l) * orient
      const other = gridAt((a[0] + c[0]) / 2 + nx * 1.1, (a[1] + c[1]) / 2 + nz * 1.1)
      return { a, b: c, n: [nx, nz], len: l, hidden: other > 0 && other !== idx + 1 }
    })
    const visible = edges.filter((e) => !e.hidden && e.len > 1.6)
    // дверь там же, куда ведут тропы жителей; иначе — самая длинная открытая стена
    let door: HouseEdge | null = visible.length ? visible.reduce((a, e) => (e.len > a.len ? e : a), visible[0]) : null
    const planDoor = doorEdges.get(idx)
    if (planDoor !== undefined) {
      const mx = (b.r[planDoor][0] + b.r[(planDoor + 1) % b.r.length][0]) / 2, mz = (b.r[planDoor][1] + b.r[(planDoor + 1) % b.r.length][1]) / 2
      const near = (e: HouseEdge): number => Math.hypot((e.a[0] + e.b[0]) / 2 - mx, (e.a[1] + e.b[1]) / 2 - mz)
      if (visible.length) door = visible.reduce((a, e) => (near(e) < near(a) ? e : a), visible[0])
    }
    const shop = !kind && !!door && N > 40 && door.len > 2.6 && roadAt((door.a[0] + door.b[0]) / 2 + door.n[0] * 3, (door.a[1] + door.b[1]) / 2 + door.n[1] * 3) > 0.5 && rx() < 0.3
    if (first && door && !kind && !stoneBody && !orcCamp) {
      const [nx, nz] = door.n, a = Math.atan2(nx, nz)
      const x = (door.a[0]+door.b[0])/2, z = (door.a[1]+door.b[1])/2
      if (gridAt(x+nx*1.35,z+nz*1.35) === 0) {
        if ((shop || (idx % 13 === 4 && door.len > 3)) && !['dctm','nall'].includes(S.style)) signs.push({ x, z, y: base+2.64, a })
        else if (floors > 1 && door.len > 5 && idx % (opts.mobile ? 9 : 5) === 0)
          laundry.push({ x, z, y: base+4.61, a })
        if (door.len > 4 && idx % (opts.mobile ? 7 : 5) === 2 && houseDetail < 2) {
          const bx = x+nx*.65+nz*1.43, bz = z+nz*.65-nx*1.43
          if (gridAt(bx,bz) === 0 && heightAt(bx,bz) > .2) {
            barrels.push({ x: bx, z: bz, y: heightAt(bx,bz), a })
            blockProp(bx,bz,.38)
          }
        }
      }
    }
    const shutter = vik ? st.timber : look ? look.shutter || st.timber : rv() < 0.5 ? town.shutters[Math.floor(rv() * 2)] : st.shutter[Math.floor(rv() * st.shutter.length)]
    // ящики с цветами под окнами — у людей и эльфов, не у каждого дома
    const flowers = !vik && !kind && cult !== 'dwarf' && cult !== 'orc' && S.style !== 'styria' && S.style !== 'jaka' && S.style !== 'orda' && rv() < (cult === 'elf' ? 0.7 : 0.35) * town.flowers
    const wallMat: WallMat = stoneBody ? 'ashlar' : cult === 'dwarf' ? 'ashlar' : cult === 'orc' ? 'planks' : vik ? 'logs' : hs.wall
    // одноэтажный фахверковый дом чаще весь в балках, без каменного низа
    const groundMat: WallMat = stoneBody || cult === 'dwarf' ? 'ashlar' : cult === 'orc' || vik ? wallMat : hs.framed && floors === 1 && rx() < 0.7 ? wallMat : hs.ground
    const groundCol = groundMat === wallMat ? wallCol : groundMat === 'brick' ? mixHex('#9a6250', wallCol, 0.25) : mixHex(st.stone, wallCol, 0.45)
    const framed = hs.framed && !kind && cult === 'human'
    const res = buildHouseShell({
      ch, r, edges, axis: { u0, u1, hw, toUV, fromUV }, base, detail, floors, h0, fh,
      jetty: framed ? hs.jetty : 0,
      ground: WALL[groundMat], wall: WALL[wallMat], groundCol, wallCol, stone: cult === 'dwarf' ? mixHex(st.stone, '#000', 0.25) : st.stone,
      trim: cult === 'elf' ? '#b59a6a' : cult === 'dwarf' ? '#7a5a2a' : st.timber,
      shutter, framed, frontage: kind ? undefined : hs,
      windows: vik && !kind ? null : kind === 'temple' || cult === 'elf' ? 'arched' : kind === 'keep' || cult === 'dwarf' || cult === 'orc' ? 'small' : kind === 'civic' ? 'window' : hs.windows,
      shutters: !kind && cult === 'human' && rx() < hs.shutters,
      arched: kind === 'temple' || kind === 'civic' || cult === 'elf' || (!framed && hs.arched),
      door: door ? edges.indexOf(door) : -1, shop,
      form, rise, over: vik ? 0.8 : kind ? 0.55 : look ? 0.4 : hs.over * (0.85 + rx() * 0.3),
      roofMat: ROOF[kind === 'temple' || kind === 'civic' ? (hs.roofMat === 'pantile' ? 'pantile' : 'slate') : cult === 'orc' ? 'thatch' : cult === 'dwarf' ? 'slab' : vik ? 'shingle' : hs.roofMat],
      roofCol, roofK: S.style === 'styria' ? 1.5 : 1,
      seed: idx * 31 + 7, heightAt,
      flowers: flowers ? () => FLOWERS[Math.floor(rv() * FLOWERS.length)] : null
    })
    form = res.form
    flat = form === 'flat'
    pitch = res.pitch
    const gabled = form === 'gable' || form === 'steep'
    // руда и мешки на плоской крыше
    if (flat && kind !== 'keep' && detail >= 2 && rv() < 0.4) ch.solid.box(ctr[0], base + eave, ctr[1], 1.2, 0.4, 0.9, rv() < 0.5 ? '#6a4a3a' : '#8a7a5a', rv() * 3)
    if (kind === 'keep') {
      for (const e of edges) crenel(ch, e.a, e.b, base + eave, wallCol, 0.7, 2.2)
      for (const p of r) if (r.length <= 10) ch.solid.cyl(p[0], base, p[1], 2.2, eave + 2.2, 8, wallCol)
      if (area > 90) {
        const s = Math.sqrt(area) * 0.42
        ch.solid.cyl(ctr[0], base + eave - 1, ctr[1], s * 0.6, 7, 10, mixHex(wallCol, '#000', 0.06))
        for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; ch.solid.box(ctr[0] + Math.cos(a) * s * 0.6, base + eave + 6, ctr[1] + Math.sin(a) * s * 0.6, 0.9, 1, 0.6, wallCol, a + 1.57) }
        ch.solid.box(ctr[0], base + eave + 6, ctr[1], 0.1, 5, 0.1, '#2a2420')
        ch.solid.box(ctr[0] + 0.8, base + eave + 9.8, ctr[1], 1.6, 1, 0.05, S.style === 'styria' ? '#2a1a2a' : '#8f2f2f')
      }
    }
    // Креит: на щипцах — скрещённые доски, концы которых вырезаны драконьими головами
    if (vik && detail >= 1 && kind !== 'keep') {
      const top = base + eave + rise
      const ov = 0.8
      const strip = (u: number, v0: number, y0: number, v1: number, y1: number, w: number, col: string): void => {
        const dv = v1 - v0, dy = y1 - y0, l = Math.hypot(dv, dy) || 1
        const nv = (-dy / l) * (w / 2), ny = (dv / l) * (w / 2)
        const P = (v: number, y: number): V3 => { const p = fromUV(u, v); return [p[0], y, p[1]] }
        const A = P(v0 + nv, y0 + ny), B = P(v1 + nv, y1 + ny), Cq = P(v1 - nv, y1 - ny), Dq = P(v0 - nv, y0 - ny)
        ch.solid.quad(A, B, Cq, Dq, col)
        ch.solid.quad(Dq, Cq, B, A, col)
      }
      const board = mixHex(st.timber, '#7a5a3a', 0.45)
      const head = hall ? '#6a2a1a' : mixHex(st.timber, '#5a3a22', 0.4)
      const big = hall ? 1.5 : 1
      for (const [u, out] of [[u0 - ov - 0.05, -1], [u1 + ov + 0.05, 1]] as [number, number][]) {
        for (const s of [1, -1]) {
          // доска идёт по краю ската от свеса к коньку и дальше за конёк, перекрещиваясь с другой
          const vE = s * (hw + ov), yE = top - (hw + ov) * pitch
          const vT = -s * 0.55 * big, yT = top + 0.55 * big * pitch
          strip(u, vE, yE, vT, yT, 0.22, board)
          // голова дракона: шея загибается наружу, морда смотрит вперёд
          const vH = vT - s * 0.32 * big, yH = yT + 0.22 * big
          strip(u, vT, yT, vH, yH, 0.22 * big, head)
          strip(u + out * 0.01, vH, yH, vH - s * 0.22 * big, yH - 0.1 * big, 0.17 * big, head)
        }
      }
    }

    const wq = (e: HouseEdge, t0: number, t1: number, y0: number, y1: number, off: number): [V3, V3, V3, V3] => {
      const ax = e.a[0] + (e.b[0] - e.a[0]) * t0 + e.n[0] * off, az = e.a[1] + (e.b[1] - e.a[1]) * t0 + e.n[1] * off
      const bx = e.a[0] + (e.b[0] - e.a[0]) * t1 + e.n[0] * off, bz = e.a[1] + (e.b[1] - e.a[1]) * t1 + e.n[1] * off
      return [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]]
    }
    // кабачок: вывеска и столы у двери, если перед домом оживлённая улица
    if (door && !kind && detail >= 2 && N > 30 && rv() < 0.07) {
      const cx = (door.a[0] + door.b[0]) / 2 + door.n[0] * 2.4, cz = (door.a[1] + door.b[1]) / 2 + door.n[1] * 2.4
      if (gridAt(cx, cz) === 0) tavern({ x: cx, z: cz, y: heightAt(cx, cz), rot: Math.atan2(door.b[1] - door.a[1], door.b[0] - door.a[0]), ch })
    }
    if (detail >= 2 && !kind) for (const e of visible) {
      // дварфы: пояс рун под карнизом и каменные углы
      if (dwStyle) {
        ch.solid.quad(...wq(e, 0, 1, base + eave - 0.75, base + eave - 0.45, 0.05), mixHex(wallCol, '#000', 0.3))
        for (const t0 of [0, 1 - 0.3 / e.len]) ch.solid.quad(...wq(e, t0, t0 + 0.3 / e.len, base + 0.5, base + eave - 0.75, 0.07), mixHex(wallCol, '#fff', 0.12))
      }
      // угловые камни у оштукатуренных домов
      if (!vik && !flat && quoin && !hs.framed && cult === 'human' && wallMat === 'plaster') {
        const qc = mixHex(wallCol, st.stone, 0.72)
        for (let k = 0, y = base + 0.55; y + 0.42 < base + eave - 0.3; k++, y += 0.62) {
          const w = (k % 2 ? 0.24 : 0.42) / e.len
          ch.solid.quad(...wq(e, 0, w, y, y + 0.42, 0.06), qc)
          ch.solid.quad(...wq(e, 1 - w, 1, y, y + 0.42, 0.06), qc)
        }
      }
    }
    if (door && !stoneBody && detail >= 1) {
      const cx = (door.a[0] + door.b[0]) / 2, cz = (door.a[1] + door.b[1]) / 2
      const rot = Math.atan2(door.b[1] - door.a[1], door.b[0] - door.a[0])
      // от порога до самой земли, сколько бы ни было склона
      const entry: Entry = { ch, x: cx, z: cz, n: door.n, rot, base, len: door.len, heightAt, free: (x, z) => { const v = gridAt(x, z); return (v === 0 || v === idx + 1) && roadAt(x, z) < 0.5 && heightAt(x, z) > 0.2 }, stone: mixHex(st.stone, '#ffffff', 0.12), dark: mixHex(st.stone, '#2a251e', 0.18), timber: st.timber, roof: mixHex(roofCol, st.timber, 0.2) }
      const stairs = steps(entry)
      const porched = !vik && !kind && !flat && !shop && !dwStyle && door.len > 4 && eave > 3.4 && rx() < 0.18 && gridAt(cx + door.n[0] * 1.9, cz + door.n[1] * 1.9) === 0 && roadAt(cx + door.n[0] * 2.1, cz + door.n[1] * 2.1) < 0.4
      if (porched) porch(entry)
      // фонарь у двери: ночью тёплое пятно
      if (!vik && idx % 4 === 1) {
        const lx = cx + Math.cos(rot) * 0.85 + door.n[0] * 0.2, lz = cz + Math.sin(rot) * 0.85 + door.n[1] * 0.2
        ch.solid.box(lx, base + 2.42, lz, 0.26, 0.07, 0.26, '#2a2420', rot)
        ch.glow.box(lx, base + 2.1, lz, 0.18, 0.3, 0.18, '#ffffff', rot)
        if (first && glows.length < 540) glows.push(lx, base + 2.25, lz)
      }
      if (detail >= 2 && !shop && !dwStyle) {
        // навес над дверью на кронштейнах, бочка или ящик рядом
        if (rv() < 0.55 && !porched && eave > 3.1) canopy(entry)
        if (gridAt(cx + door.n[0] * 2.1, cz + door.n[1] * 2.1) === 0 && rv() < 0.5 && stairs !== 1) {
          const sx = cx + Math.cos(rot) * 1.5 + door.n[0] * 0.55, sz = cz + Math.sin(rot) * 1.5 + door.n[1] * 0.55
          if (rv() < 0.5) ch.solid.cyl(sx, heightAt(sx, sz), sz, 0.36, 0.95, 7, '#6e4a2c')
          else ch.solid.box(sx, heightAt(sx, sz), sz, 0.8, 0.7, 0.8, '#8a6a42', rot)
          blockProp(sx, sz, 0.5)
        }
      }
    }
    // дымоход
    // у дварфов трубы есть всегда и толще: дома с горнами
    if ((vik || orcCamp) && !kind && first && rv() < 0.6 && chimneys.length < 400) {
      // у викингов не трубы, а дымовое отверстие в коньке
      const [cx, cz] = fromUV((u0 + u1) / 2, 0)
      chimneys.push([cx, base + eave + rise + 0.3, cz])
    } else if (!vik && !orcCamp && !kind && (detail >= 1 || idx % 6 === 0) && cult !== 'elf' && (cult === 'dwarf' || rv() < hs.chimneys) && hw < 7 && hw > 1.6) {
      const cw = cult === 'dwarf' ? 1.15 : 0.6 + rx() * 0.3
      // труба стоит на самой крыше: все четыре угла внутри контура дома (у Г-образных и косых домов
      // прямоугольник шире контура — раньше труба висела над пустотой), основание ниже ската у нижнего угла
      let cx = 0, cz = 0, v = 0, cu = 0, ok = false
      for (let t = 0; t < 6 && !ok; t++) {
        const u = u0 + (u1 - u0) * (0.2 + rv() * 0.6)
        v = (rv() - 0.5) * Math.max(0, hw - cw) * 0.8
        cu = u
        ;[cx, cz] = fromUV(u, v)
        const h = cw * 0.5 + 0.25
        ok = [[-h, -h], [h, -h], [h, h], [-h, h]].every(([a, b]) => pointIn(fromUV(u + a, v + b), r))
      }
      const y = base + eave + Math.max(-0.5, res.roofY(cu, Math.abs(v) + cw * 0.5)) - 0.25
      if (ok) {
      // трубы разной высоты, часть — кирпичные, с горшком наверху
      const chH = 1.5 + rx() * 1.2
      const chCol = cult === 'human' && rx() < 0.45 ? mixHex('#9a6a55', st.stone, 0.3) : st.stone
      ch.solid.box(cx, y, cz, cw, chH, cw, chCol, Math.atan2(uz, ux))
      ch.solid.box(cx, y + chH, cz, cw + 0.2, 0.16, cw + 0.2, mixHex(chCol, '#000', 0.3), Math.atan2(uz, ux))
      if (!dwStyle && detail >= 2 && rx() < 0.6) ch.solid.cyl(cx, y + chH + 0.16, cz, 0.15, 0.38, 6, '#8a5a48', 0.12)
      if (dwStyle) ch.glow.box(cx, y + chH + 0.14, cz, cw * 0.6, 0.04, cw * 0.6, '#ffffff', Math.atan2(uz, ux))
      if (first && chimneys.length < 400) chimneys.push([cx, y + chH + 0.2, cz])
      }
    }
    // слуховые окна на скате — у части домов с простой прямоугольной крышей
    if (!vik && !kind && gabled && detail >= 1 && r.length === 4 && hw > 2.5 && hw < 7 && u1 - u0 > 6 && pitch > 0.35 && rx() < 0.4) {
      const nd = u1 - u0 > 11 && rx() < 0.5 ? 2 : 1, sgn = rx() < 0.5 ? 1 : -1, rot = Math.atan2(uz, ux)
      for (let k = 0; k < nd; k++) {
        const u = u0 + (u1 - u0) * (nd === 1 ? 0.3 + rx() * 0.4 : k ? 0.7 : 0.3)
        const vm = hw * 0.5, yTop = base + eave + rise - vm * pitch + 0.85, yLow = base + eave + rise - (vm + 0.75) * pitch
        const [dx, dz] = fromUV(u, sgn * vm), [fx, fz] = fromUV(u, sgn * (vm + 0.72))
        ch.solid.box(dx, yLow, dz, 1.25, yTop - yLow, 1.4, wallCol, rot)
        ch.roof.box(dx, yTop, dz, 1.6, 0.16, 1.75, roofCol, rot)
        ch.solid.box(fx, yTop - 0.85, fz, 0.7, 0.62, 0.1, '#2b3138', rot)
      }
    }
    // крылечки, эркеры, балконы и боковые пристройки + отличия по расе/роли (убирают вид «одинокой коробки»)
    if (!vik && !kind && !flat && detail >= 2 && floors >= 2 && door && rx() < 0.35) {
      const dx = (door.a[0] + door.b[0]) / 2, dz = (door.a[1] + door.b[1]) / 2, [nx, nz] = door.n
      const rot = Math.atan2(door.b[1] - door.a[1], door.b[0] - door.a[0])
      const bw = Math.min(3.4, door.len * 0.52), by = base + eave * 0.5
      const bx = dx + nx * 0.65, bz = dz + nz * 0.65
      ch.solid.box(bx, by, bz, bw, 0.16, 1.25, st.timber, rot)
      ch.solid.box(bx + nx * 0.55, by + 0.86, bz + nz * 0.55, bw, 0.1, 0.1, st.timber, rot)
      for (let k = 0; k <= 5; k++) { const t = (k / 5 - 0.5) * (bw - 0.1); ch.solid.box(bx + nx * 0.55 + Math.cos(rot) * t, by + 0.16, bz + nz * 0.55 + Math.sin(rot) * t, 0.07, 0.7, 0.07, st.timber, rot) }
    }
    if (!kind && !flat && detail >= 1 && r.length === 4 && rx() < 0.45) {
      const rot = Math.atan2(uz, ux)
      if (cult === 'dwarf' || dwStyle) {
        // массивные каменные контрфорсы по углам у дварфов
        for (const p of r) { const foot = Math.min(base, heightAt(p[0], p[1])) - 0.6; ch.solid.box(p[0], foot, p[1], 0.85, base + 0.7 - foot, 0.85, mixHex(st.stone, '#000', 0.26), rot); ch.solid.box(p[0], base + 0.7, p[1], 0.62, eave * 0.85 - 1, 0.62, mixHex(st.stone, '#000', 0.16), rot) }
      } else if (cult === 'elf' || S.style === 'elf' || S.style === 'silva') {
        // изящная эльфийская башенка-шпиль на углу богатых домов
        const p = r[0]
        ch.solid.cyl(p[0], base + eave * 0.5, p[1], 1.0, eave * 0.85, 6, wallCol)
        ch.roof.cyl(p[0], base + eave * 1.35, p[1], 1.25, 2.8, 6, st.tower)
      } else if (cult === 'gnome' || S.style === 'gnome') {
        // гномья мансарда / медная башенка-фонарь на коньке
        const [gx, gz] = fromUV((u0 + u1) / 2, 0)
        ch.solid.cyl(gx, base + eave + rise * 0.5, gz, 0.9, 1.8, 6, st.timber)
        ch.roof.cyl(gx, base + eave + rise * 0.5 + 1.8, gz, 1.15, 2.0, 6, mixHex('#4f8a74', roofCol, 0.4))
      } else if (['south', 'kaya', 'lrsv', 'kalt'].includes(S.style) && door) {
        // южный навес-пергола над входом
        const dx = (door.a[0] + door.b[0]) / 2, dz = (door.a[1] + door.b[1]) / 2, [nx, nz] = door.n
        const rotD = Math.atan2(door.b[1] - door.a[1], door.b[0] - door.a[0])
        ch.solid.box(dx + nx * 1.1, base + 2.4, dz + nz * 1.1, Math.min(3.2, door.len * 0.6), 0.14, 1.8, st.timber, rotD)
      }
    }
    // двор по месту: у воды — рыбацкий, на людной улице — лавка, иногда мастерская, в деревне — огород за плетнём
    if (!kind && detail >= 1 && door) {
      const dx = (door.a[0] + door.b[0]) / 2, dz = (door.a[1] + door.b[1]) / 2, [nx, nz] = door.n
      const rot = Math.atan2(door.b[1] - door.a[1], door.b[0] - door.a[0]), co = Math.cos(rot), si = Math.sin(rot)
      const free = (x: number, z: number): boolean => gridAt(x, z) === 0 && waterAt(x, z) < 0.2 && roadAt(x, z) < 0.3
      const at = (along: number, out: number): P2 => [dx + co * along + nx * out, dz + si * along + nz * out]
      const ground = (p: P2): number => heightAt(p[0], p[1])
      const water = hasWater && [4, 7, 10].some((d) => waterAt(dx + nx * d, dz + nz * d) > 0.4)
      const kindRoll = rv()
      if (water) {
        // сушилка для сетей, перевёрнутая лодка, бочка с уловом
        const p = at(2.4, 2.2)
        if (free(...p)) {
          const y = ground(p)
          for (const s of [-1.2, 1.2]) ch.solid.box(p[0] + co * s, y, p[1] + si * s, 0.1, 1.9, 0.1, st.timber)
          ch.solid.box(p[0], y + 1.75, p[1], 2.6, 0.06, 0.06, st.timber, rot)
          blockProp(p[0], p[1], 1.3)
          ch.solid.quad([p[0] - co * 1.2, y + 1.75, p[1] - si * 1.2], [p[0] + co * 1.2, y + 1.75, p[1] + si * 1.2], [p[0] + co * 1.2 + nx * 0.05, y + 0.5, p[1] + si * 1.2 + nz * 0.05], [p[0] - co * 1.2 + nx * 0.05, y + 0.5, p[1] - si * 1.2 + nz * 0.05], '#8a7a58')
        }
        const q = at(-2.2, 2.6)
        if (free(...q)) {
          const y = ground(q)
          blockProp(q[0], q[1], 1.6)
          ch.solid.box(q[0], y + 0.05, q[1], 3.2, 0.42, 1.05, '#5a4026', rot)
          ch.solid.box(q[0], y + 0.47, q[1], 2.6, 0.12, 0.8, '#6e4e30', rot)
          ch.solid.cyl(...([q[0] + nx * 1.2, y, q[1] + nz * 1.2] as V3), 0.32, 0.8, 7, '#6e4a2c')
        }
      } else if (shop) {
        // лавка: полосатый навес над входом, ящики и корзины с товаром
        const awn = AWNINGS[Math.floor(rv() * AWNINGS.length)], wdt = Math.min(3.6, door.len * 0.8)
        const a0: V3 = [dx - co * wdt / 2 + nx * 0.1, base + 2.7, dz - si * wdt / 2 + nz * 0.1], a1: V3 = [dx + co * wdt / 2 + nx * 0.1, base + 2.7, dz + si * wdt / 2 + nz * 0.1]
        const b1: V3 = [a1[0] + nx * 1.7, base + 2.05, a1[2] + nz * 1.7], b0: V3 = [a0[0] + nx * 1.7, base + 2.05, a0[2] + nz * 1.7]
        const stripes = 5
        for (let i = 0; i < stripes; i++) {
          const f0 = i / stripes, f1 = (i + 1) / stripes, L = (A: V3, B: V3, f: number): V3 => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f]
          ch.solid.quad(L(a0, a1, f0), L(a0, a1, f1), L(b0, b1, f1), L(b0, b1, f0), i % 2 ? awn : '#efe8d6')
        }
        for (const s of [-1, 1]) { const px = dx + co * s * (wdt / 2 - 0.1) + nx * 1.66, pz = dz + si * s * (wdt / 2 - 0.1) + nz * 1.66, y = Math.min(base, heightAt(px, pz)) - 0.1; ch.solid.box(px, y, pz, 0.08, base + 2.08 - y, 0.08, st.timber) }
        for (let i = 0; i < 3; i++) {
          const p = at(-wdt / 2 + 0.5 + i * 0.9, 1.0)
          const y = heightAt(p[0], p[1]) - 0.03
          if (i === 1 && wdt < 3.4) continue
          ch.solid.box(p[0], y, p[1], 0.7, 0.45, 0.6, '#8a6a42', rot)
          blockProp(p[0], p[1], 0.45)
          ch.solid.box(p[0], y + 0.45, p[1], 0.6, 0.14, 0.5, ['#c9843a', '#8fa04a', '#c94a3a', '#d8c070', '#7a4a8a'][Math.floor(rv() * 5)], rot)
        }
      } else if (kindRoll > 0.93 && N > 20) {
        // мастерская: поленница у стены, наковальня на чурбаке, колесо у двери
        const p = at(door.len * 0.35, 0.7)
        if (free(...p)) {
          const y = ground(p)
          blockProp(p[0], p[1], 1.1)
          for (let row = 0; row < 3; row++) ch.solid.box(p[0], y + row * 0.3, p[1], 2.2, 0.3, 0.6, row % 2 ? '#7a5a38' : '#8a6a42', rot)
        }
        const q = at(-1.6, 1.8)
        if (free(...q)) {
          const y = ground(q)
          blockProp(q[0], q[1], 0.4)
          ch.solid.cyl(q[0], y, q[1], 0.35, 0.6, 8, '#6e4a2c')
          ch.solid.box(q[0], y + 0.6, q[1], 0.6, 0.26, 0.26, '#3a3a40', rot)
        }
      }
      // огород за плетнём с задней стороны дома, стог или поленница
      if (rv() < town.yard && !grotta) {
        const bx = ctr[0] - nx * (hw + 4.2), bz = ctr[1] - nz * (hw + 4.2)
        if (free(bx, bz) && free(bx + co * 3, bz + si * 3) && free(bx - co * 3, bz - si * 3) && free(bx - nx * 2.4, bz - nz * 2.4) && Math.max(...[[3.2, 2.1], [-3.2, 2.1], [3.2, -2.1], [-3.2, -2.1]].map(([u, v]) => Math.abs(heightAt(bx + co * u - nx * v, bz + si * u - nz * v) - heightAt(bx, bz)))) < 0.22) {
          const y = heightAt(bx, bz), fw = 6.4, fd = 4.2
          const corner = (u: number, v: number): P2 => [bx + co * u - nx * v, bz + si * u - nz * v]
          for (let u = -fw / 2; u <= fw / 2; u += 0.7) for (let v = -fd / 2; v <= fd / 2; v += 0.7) { const c = corner(u, v); blockProp(c[0], c[1], 0.4) }
          const posts: P2[] = [corner(-fw / 2, -fd / 2), corner(fw / 2, -fd / 2), corner(fw / 2, fd / 2), corner(-fw / 2, fd / 2)]
          for (let s = 0; s < 4; s++) {
            const A = posts[s], B = posts[(s + 1) % 4], len = Math.hypot(B[0] - A[0], B[1] - A[1]), rr = Math.atan2(B[1] - A[1], B[0] - A[0])
            const n = Math.max(2, Math.round(len / 0.9))
            for (let i = 0; i < n; i++) { const f = i / n; ch.solid.box(A[0] + (B[0] - A[0]) * f, y, A[1] + (B[1] - A[1]) * f, 0.07, 0.95, 0.07, '#7a5e3c') }
            for (const h of [0.35, 0.75]) ch.solid.box((A[0] + B[0]) / 2, y + h, (A[1] + B[1]) / 2, len, 0.06, 0.05, '#6a4e30', rr)
          }
          // грядки: тёмная земля и зелень рядами
          for (let i = 0; i < 4; i++) {
            const v = -fd / 2 + 0.7 + i * 0.95, p = corner(0, v)
            ch.solid.box(p[0], y, p[1], fw - 1.0, 0.14, 0.55, '#5a4430', rot)
            ch.solid.box(p[0], y + 0.14, p[1], fw - 1.4, 0.16, 0.32, ['#5f8a3a', '#6f9a40', '#8aa04a', '#4f7a34'][Math.floor(rv() * 4)], rot)
          }
          const hp = corner(fw / 2 + 1.4, 0)
          if (free(...hp)) {
            blockProp(hp[0], hp[1], 1.1)
            if (rv() < 0.5) haystack(ch.solid, hp[0], hp[1], heightAt, 0.9 + rv() * 0.2, idx)
            else for (let row = 0; row < 3; row++) ch.solid.box(hp[0], y + row * 0.28, hp[1], 1.8, 0.28, 0.55, row % 2 ? '#7a5a38' : '#8a6a42', rot + 1.57)
          }
        }
      }
    }
    // гномы: башенка мастерской на углу, медная труба с паром, латунная шестерня на щипце
    if (cult === 'gnome' && !kind && detail >= 1) {
      if (rv() < 0.5 && r.length >= 4) {
        const k = Math.floor(rv() * r.length), [tx, tz] = r[k]
        const tr0 = Math.min(1.3, Math.max(0.8, hw * 0.35)), th = eave + rise * 0.7 + 1.6
        ch.solid.cyl(tx, base - 0.5, tz, tr0, th + 0.5, 10, mixHex(wallCol, '#fff', 0.12))
        ch.solid.cyl(tx, base + th, tz, tr0 + 0.35, 2.4 + tr0, 10, roofCol, 0)
        ch.solid.cyl(tx, base + th + 2.4 + tr0, tz, 0.05, 0.9, 4, '#b8903a', 0.02)
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; ch.glow.box(tx + Math.cos(a) * (tr0 + 0.02), base + th - 1.3, tz + Math.sin(a) * (tr0 + 0.02), 0.32, 0.42, 0.06, '#ffffff', a + Math.PI / 2) }
        tops[idx] = Math.max(tops[idx], base + th + 3.3 + tr0)
      }
      if (rv() < 0.65) {
        const [cx, cz] = fromUV(u0 + (u1 - u0) * (0.25 + rv() * 0.5), hw * 0.3)
        const y = base + eave + rise - hw * 0.3 * pitch - 0.3
        ch.solid.cyl(cx, y, cz, 0.24, 2.1, 7, '#b0703a')
        ch.solid.cyl(cx, y + 2.1, cz, 0.36, 0.25, 7, '#7a8a5a')
        if (first && chimneys.length < 400) chimneys.push([cx, y + 2.4, cz])
      }
      if (detail >= 2 && rise > 1.2) {
        const gr = Math.min(hw * 0.42, 1.25), gy = base + eave + rise * 0.38
        for (const [u, out] of [[u0 - 0.05, -1], [u1 + 0.05, 1]] as [number, number][]) {
          const pts: V3[] = []
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2, rr = i % 2 ? gr : gr * 0.78
            const w = fromUV(u + out * 0.02, Math.cos(a) * rr)
            pts.push([w[0], gy + Math.sin(a) * rr, w[1]])
          }
          const c0 = fromUV(u + out * 0.02, 0), cc: V3 = [c0[0], gy, c0[1]]
          for (let i = 0; i < 20; i++) { ch.solid.tri(cc, pts[i], pts[(i + 1) % 20], '#c9963a'); ch.solid.tri(cc, pts[(i + 1) % 20], pts[i], '#c9963a') }
          const h0 = fromUV(u + out * 0.04, 0)
          ch.solid.box(h0[0], gy - 0.18, h0[1], 0.36, 0.36, 0.36, '#5a4a2a')
        }
      }
    }
    // эльфийский конёк: тонкие резные шпили на концах
    if (cult === 'elf' && detail >= 2) {
      for (const u of [u0 - 0.2, u1 + 0.2]) {
        const [px, pz] = fromUV(u, 0)
        ch.solid.cyl(px, base + eave + rise - 0.1, pz, 0.12, 1.6, 6, '#b59a6a', 0.02)
      }
    }
    // орочьи дома: клыки-колья по углам кровли
    if (cult === 'orc' && detail >= 2) {
      for (const u of [u0 - 0.25, u1 + 0.25]) {
        const [px, pz] = fromUV(u, 0)
        ch.solid.cyl(px, base + eave + rise - 0.6, pz, 0.16, 1.9, 5, '#d8cfb4', 0.02)
      }
    }
    // башня с шатром у храма, башенка с часами у ратуши, крылья у мельницы
    if (kind === 'temple' && vik) {
      // хоф: не каменная колокольня, а ярусная деревянная башенка на коньке, как у ставкирки
      const s = Math.max(2.4, Math.min(5, hw * 0.7)), rot = Math.atan2(uz, ux) + Math.PI / 4, y0 = base + eave + rise * 0.55
      ch.solid.box(ctr[0], y0, ctr[1], s, rise * 0.45 + 2.4, s, wallCol, rot - Math.PI / 4)
      const y1 = base + eave + rise + 2.4
      ch.solid.cyl(ctr[0], y1, ctr[1], s * 0.95, 1.6, 4, roofCol, s * 0.45, true, rot)
      ch.solid.box(ctr[0], y1 + 1.6, ctr[1], s * 0.55, 1.6, s * 0.55, wallCol, rot - Math.PI / 4)
      ch.solid.cyl(ctr[0], y1 + 3.2, ctr[1], s * 0.6, s * 1.1, 4, roofCol, 0, false, rot)
      ch.solid.box(ctr[0], y1 + 3.2 + s * 1.1, ctr[1], 0.14, 1.4, 0.14, '#d8c070')
      tops[idx] = Math.max(tops[idx], y1 + 3.2 + s * 1.1 + 1.4)
    } else if (kind === 'temple') {
      const [tx, tz] = fromUV(u0 + Math.min(hw, (u1 - u0) / 4), 0)
      const s = Math.max(3.4, Math.min(9, hw * 1.25)), th = eave + rise + 8 + Math.sqrt(area) * 0.3, rot = Math.atan2(uz, ux)
      ch.solid.box(tx, base, tz, s, th, s, wallCol, rot)
      ch.solid.cyl(tx, base + th, tz, s * 0.72, s * 2, 4, st.tower, 0, false, rot + Math.PI / 4)
      // знак Света — солнечный круг с лучами; в Стирии и Ондре — тёмный полумесяц
      faithSign(ch.solid, tx, base + th + s * 2, tz, rot, S.style === 'styria' || S.style === 'ondr')
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2
        const wx = tx + (Math.cos(a) * s) / 2, wz = tz + (Math.sin(a) * s) / 2
        const perp = a + Math.PI / 2
        const P = (d: number, y: number): V3 => [wx + Math.cos(perp) * d + Math.cos(a) * 0.06, y, wz + Math.sin(perp) * d + Math.sin(a) * 0.06]
        ch.glow.quad(P(-0.5, base + th - 3.4), P(0.5, base + th - 3.4), P(0.5, base + th - 1), P(-0.5, base + th - 1), '#ffffff')
      }
      tops[idx] = Math.max(tops[idx], base + th + s * 2)
    }
    if (kind === 'civic') {
      const s = Math.min(5, hw), rot = Math.atan2(uz, ux)
      ch.solid.box(ctr[0], base + eave, ctr[1], s, rise + 6, s, wallCol, rot)
      ch.solid.cyl(ctr[0], base + eave + rise + 6, ctr[1], s * 0.72, s * 1.2, 4, roofCol, 0, false, rot + Math.PI / 4)
      tops[idx] = base + eave + rise + 6 + s * 1.2
    }
    if (kind === 'mill') {
      ch.solid.cyl(ctr[0], base + eave, ctr[1], 2.2, 4, 8, wallCol, 1.6)
      ch.solid.cyl(ctr[0], base + eave + 4, ctr[1], 1.9, 2, 8, roofCol, 0, false)
      const rot = Math.atan2(uz, ux)
      const hx = ctr[0] + Math.cos(rot) * 2.1, hz = ctr[1] + Math.sin(rot) * 2.1, hy = base + eave + 4.5
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.4, dx = -Math.sin(rot) * Math.cos(a), dz = Math.cos(rot) * Math.cos(a), dy = Math.sin(a)
        ch.solid.quad([hx, hy, hz], [hx + dx * 7, hy + dy * 7, hz + dz * 7], [hx + dx * 7 + Math.sin(a) * 0, hy + dy * 7 + 1, hz + dz * 7], [hx, hy + 1, hz], '#d9cfb4')
      }
    }
  }
  // дома лежат кусками: большой город строится упрощённо, а вокруг камеры куски достраиваются окнами и фахверком
  interface HouseCell { idxs: number[]; lvl: number; meshes: THREE.Mesh[]; x: number; z: number }
  const houseDetail = opts.mobile && N >= 150 ? 0 : detail
  const nearDetail = opts.mobile && houseDetail === 0 ? 1 : 2
  const HCELL = opts.mobile ? 180 : 120
  const cells = new Map<string, HouseCell>()
  blds.forEach((b, i) => {
    if (removed[i] || monAt.has(i)) return
    const c = centerOf(b.r), key = `${Math.floor(c[0] / HCELL)}:${Math.floor(c[1] / HCELL)}`
    let h = cells.get(key)
    if (!h) cells.set(key, (h = { idxs: [], lvl: houseDetail, meshes: [], x: (Math.floor(c[0] / HCELL) + 0.5) * HCELL, z: (Math.floor(c[1] / HCELL) + 0.5) * HCELL }))
    h.idxs.push(i)
  })
  const makeMeshes = (ch: Chunk): THREE.Mesh[] => {
    const out: THREE.Mesh[] = []
    const add = (b: Bucket, m: THREE.Material, shadow: boolean): void => {
      const geo = b.geometry()
      if (!geo) return
      geo.computeBoundingSphere()
      const mesh = new THREE.Mesh(geo, m)
      mesh.castShadow = shadow
      mesh.receiveShadow = shadow
      scene.add(mesh)
      out.push(mesh)
    }
    add(ch.solid, solidMat, true)
    add(ch.roof, roofMat, true)
    add(ch.glow, glowMat, false)
    return out
  }
  const fillCell = (h: HouseCell, lvl: number, first: boolean): void => {
    const ch: Chunk = { solid: new Bucket(), roof: new Bucket(), glow: new Bucket() }
    for (const i of h.idxs) buildHouse(i, ch, lvl, first)
    for (const m of h.meshes) { scene.remove(m); m.geometry.dispose() }
    h.meshes = makeMeshes(ch)
    h.lvl = lvl
  }
  for (const h of cells.values()) fillCell(h, houseDetail, true)
  let dirty = false
  let upgradeWait = 0
  const upgradeNear = (cam: THREE.Camera, dt: number): void => {
    upgradeWait -= dt
    if (upgradeWait > 0) return
    const low = cam.position.y - heightAt(cam.position.x, cam.position.z) < (opts.mobile ? 45 : 110)
    if (!low && !opts.mobile) return
    const reach = (opts.mobile ? 0.95 : 1.8) * HCELL
    let best: HouseCell | null = null, bd = reach
    let far: HouseCell | null = null
    for (const h of cells.values()) {
      const d = Math.hypot(h.x - cam.position.x, h.z - cam.position.z)
      if (opts.mobile && h.lvl > houseDetail && (!low || d > reach * 1.5)) far = h
      if (low && h.lvl < nearDetail && d < bd) { bd = d; best = h }
    }
    if (far || best) {
      if (far) fillCell(far, houseDetail, false)
      else if (best) fillCell(best, nearDetail, false)
      dirty = true
      upgradeWait = 0.12
    }
  }

  // ---------- подъём пешком: поверхности (верх стен, площадки) и лестницы ----------
  // поверхность — повёрнутый прямоугольник, высота растёт линейно вдоль него
  type Climb = { ax: number; az: number; bx: number; bz: number; w: number; ya: number; yb: number }
  const climbs: Climb[] = []
  const surfH = (s: Climb, x: number, z: number): number | null => {
    const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz
    if (l2 < 1e-6) return null
    const px = x - s.ax, pz = z - s.az, t = (px * dx + pz * dz) / l2
    if (t < 0 || t > 1) return null
    if (Math.abs(px * dz - pz * dx) / Math.sqrt(l2) > s.w / 2) return null
    return s.ya + (s.yb - s.ya) * t
  }
  // лестница от земли в (sx,sz) до высоты hEnd в (ex,ez); tail — хвост у стены, который не проверяем на занятость
  const addStair = (sx: number, sz: number, ex: number, ez: number, w: number, hEnd: number, c1: string, c2: string, tail: number, chk?: number[], okWall = false): boolean => {
    const L = Math.hypot(ex - sx, ez - sz)
    if (L < 2) return false
    const ux = (ex - sx) / L, uz = (ez - sz) / L, px = -uz, pz = ux
    const y0 = heightAt(sx, sz)
    if ((hEnd - y0) / L > 0.7 || hEnd < y0 + 1) return false
    for (let d = 0; d <= L - tail; d += 0.75) {
      const lin = y0 + ((hEnd - y0) * d) / L
      for (const o of chk ?? [-w / 2, 0, w / 2]) {
        const x = sx + ux * d + px * o, z = sz + uz * d + pz * o
        if ((gridAt(x, z) !== 0 && !(okWall && gridAt(x, z) === -1)) || heightAt(x, z) < -0.2 || heightAt(x, z) > lin + 0.5) return false
      }
    }
    // ступень не выше 24 см, нижняя стоит на каменном башмаке
    const n = Math.max(2, Math.ceil(L / 0.7), S.pattern ? Math.round((hEnd - y0) / 0.24) : 0), riser = (hEnd - y0) / n, rot = Math.atan2(uz, ux)
    if (S.pattern) { const g = Math.min(heightAt(sx - px * w / 2, sz - pz * w / 2), heightAt(sx + px * w / 2, sz + pz * w / 2), heightAt(sx + ux * 1.2, sz + uz * 1.2), y0) - 0.3; chunkAt(sx, sz).solid.box(sx + ux * 0.35, g, sz + uz * 0.35, 1.1, y0 + riser * 0.9 - g, w + 0.36, st.stone, rot) }
    // деревянная лестница: ступени-доски, две тетивы-балки, столбы-опоры и перила
    const line = (d: number): number => y0 + riser * 0.5 + ((hEnd - y0) * d) / L
    const q2 = (ch: Chunk, a: V3, b: V3, d2: V3, e: V3, col: string): void => { ch.solid.quad(a, b, d2, e, col); ch.solid.quad(e, d2, b, a, col) }
    const beam = (off: number, dA: number, dB: number, yA: number, yB: number, t: number, hg: number, col: string): void => {
      const mx = sx + ux * (dA + dB) / 2, mz = sz + uz * (dA + dB) / 2, ch = chunkAt(mx, mz)
      const P = (d: number, l: number, y: number): V3 => [sx + ux * d + px * (off + l), y, sz + uz * d + pz * (off + l)]
      for (const l of [-t / 2, t / 2]) q2(ch, P(dA, l, yA - hg), P(dB, l, yB - hg), P(dB, l, yB), P(dA, l, yA), col)
      q2(ch, P(dA, -t / 2, yA), P(dB, -t / 2, yB), P(dB, t / 2, yB), P(dA, t / 2, yA), col)
    }
    for (let k = 0; k < n; k++) {
      const d = ((k + 0.5) * L) / n, x = sx + ux * d, z = sz + uz * d
      const top = y0 + riser * (k + 1)
      chunkAt(x, z).solid.box(x, top - 0.14, z, L / n + 0.04, 0.14, w, k % 2 ? c1 : c2, rot)
      if (detail >= 1) chunkAt(x, z).solid.box(x - ux * (L / n) * 0.4, top - 0.02, z - uz * (L / n) * 0.4, 0.08, 0.04, w + 0.04, mixHex(c2, '#000', 0.25), rot)
    }
    chunkAt(ex, ez).solid.box(ex + ux * 0.6, hEnd - 0.28, ez + uz * 0.6, 1.4, 0.28, w + 0.3, mixHex(c1, '#000', 0.12), rot)
    const timb = mixHex(c1, '#000', 0.15)
    for (const sg of [-1, 1]) {
      const off = sg * (w / 2 - 0.1)
      beam(off, 0, L, line(0) - 0.1, line(L) - 0.1, 0.2, 0.55, timb)
      // перила: столбы и поручень
      const posts: number[] = []
      for (let d = 0; d < L - 0.2; d += 2.1) posts.push(d)
      posts.push(L - 0.1)
      for (const d of posts) {
        const x = sx + ux * d + px * off, z = sz + uz * d + pz * off
        chunkAt(x, z).solid.box(x, line(d) - 0.1, z, 0.12, 1.05, 0.12, timb, rot)
      }
      beam(off, 0, L - 0.1, line(0) + 0.95, line(L - 0.1) + 0.95, 0.1, 0.1, c2)
      beam(off, 0, L - 0.1, line(0) + 0.5, line(L - 0.1) + 0.5, 0.06, 0.06, c2)
      // опоры под тетивой
      for (let d = 1.5; d < L - 0.3; d += 3) {
        const x = sx + ux * d + px * off, z = sz + uz * d + pz * off, g = heightAt(x, z)
        if (line(d) - g > 1) chunkAt(x, z).solid.box(x, g - 0.8, z, 0.22, line(d) - 0.65 - g + 0.8, 0.22, timb, rot)
      }
    }
    climbs.push({ ax: sx, az: sz, bx: ex, bz: ez, w, ya: y0 + riser / 2, yb: hEnd + riser / 2 })
    // под лестницей и по бокам не пройти (первые метры у земли остаются проходимыми)
    const lead = Math.min(L - 1, 1.6 + cell)
    fillLine([[sx + ux * lead, sz + uz * lead], [ex, ez]], w + 0.4, -1)
    return true
  }

  const { gateShut, updateGates, toggleGate, flagSites, beats } = buildWalls({ ...walls, rank, wallLines, heightAt, bridgeAt, S, st, type, orcCamp, abandoned, detail, chunkAt, centerOf, mixHex, crenel, addStair, climbs, scene, solidMat, disposable, newBucket: () => new Bucket() })
  flagSites.push(...citadelOut.flags)

  // ---------- мосты и причалы ----------
  const solidAt = (x: number, z: number): Bucket => chunkAt(x, z).solid
  if (mountain) retainingWalls(roads, heightAt, gridAt, roadAt, solidAt, st.stone)
  // каменная набережная — дело города; у деревень берег остаётся травяным
  const quayside = buildQuays(quays, { ground: heightAt, grid: gridAt, solid: solidAt, bridges: [...bridges, ...bridgeList.map((q) => ({ r: [q.a, [q.a[0] + q.ux * q.L, q.a[1] + q.uz * q.L]] as P2[], w: q.w }))], slab: quayGap * 2 + 0.8, stone: st.stone, pave: st.pave, mix: mixHex })
  quayside.boats.forEach((q, i) => boat(solidAt(q.x, q.z), q.x, q.z, q.a, i % 3 === 0))
  farms(country.sites, heightAt, solidAt, st.roof[0], st.stone)
  const DECK = 1.5
  planks.forEach((q) => {
    // у каменной набережной свои сходы и причалы: деревянный мосток прошёл бы сквозь парапет
    if (S.pattern && quays.length && q.r.some((e) => Math.abs(quayAt(e[0], e[1])) < 6)) return
    const w = Math.max(q.w, 3.2)
    const stoneMole = stoneHarbor && w >= 8
    for (let s = 1; s < q.r.length; s++) {
      const a = q.r[s - 1], b = q.r[s], ch = chunkAt(a[0], a[1])
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), rot = Math.atan2(b[1] - a[1], b[0] - a[0])
      const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2
      if (stoneMole) {
        ch.solid.box(cx, -3.2, cz, len + 0.35, DECK + 3.2, w, st.stone, rot)
        ch.solid.box(cx, DECK - 0.25, cz, len + 0.35, 0.25, w, st.pave, rot)
        const offset = w / 2 - 0.32
        ch.solid.box(cx - Math.sin(rot) * offset, DECK, cz + Math.cos(rot) * offset, len, 0.84, 0.64, st.wall, rot)
        continue
      }
      ch.solid.box(cx, DECK - 0.2, cz, len + 0.2, 0.2, w, '#6b4f33', rot)
      const n = Math.max(1, Math.floor(len / 4))
      for (let i = 0; i <= n; i++) {
        const f = i / n, px = a[0] + (b[0] - a[0]) * f, pz = a[1] + (b[1] - a[1]) * f
        for (const sd of [-1, 1]) {
          const ox = -Math.sin(rot) * (w / 2) * sd, oz = Math.cos(rot) * (w / 2) * sd
          ch.solid.box(px + ox, -3, pz + oz, 0.28, DECK + 3.8, 0.28, '#4a3522')
        }
      }
      for (const sd of [-1, 1]) ch.solid.box(cx - Math.sin(rot) * (w / 2) * sd, DECK + 0.7, cz + Math.cos(rot) * (w / 2) * sd, len, 0.1, 0.1, '#4a3522', rot)
    }
  })

  // каменный мост арками (дерево — у северных стилей): настил с парапетами/перилами на уровне улицы, по нему ходят
  const woodBridge = ['viking', 'norse', 'alpine', 'chea', 'gnome', 'elf'].includes(S.style)
  bridgeList.forEach((B) => {
    const { a, ux, uz, L, w } = B, px = -uz, pz = ux, rot = Math.atan2(uz, ux)
    const P = (d: number, o: number, y: number): V3 => [a[0] + ux * d + px * o, y, a[1] + uz * d + pz * o]
    // У solidMat уже включён DoubleSide. Обратная копия грани даёт рябь на арках.
    const q2 = (ch: Chunk, p1: V3, p2: V3, p3: V3, p4: V3, col: string): void => { ch.solid.quad(p1, p2, p3, p4, col) }
    // боковая стена с той же кладкой, что у городских стен
    const wallQ = (ch: Chunk, dA: number, dB: number, o: number, y0: number, y1: number, y2: number, y3: number, col: string): void => {
      const uv = (d: number, y: number): number[] => [d / 3, y / 3, WALL.ashlar, 1]
      ch.solid.triF(P(dA, o, y0), P(dB, o, y1), P(dB, o, y2), col, [0.8, 0.8, 1], [...uv(dA, y0), ...uv(dB, y1), ...uv(dB, y2)], [0, 0, 0])
      ch.solid.triF(P(dA, o, y0), P(dB, o, y2), P(dA, o, y3), col, [0.8, 1, 1], [...uv(dA, y0), ...uv(dB, y2), ...uv(dA, y3)], [0, 0, 0])
    }
    const n = Math.max(4, Math.ceil(L / 0.8)), ds = L / n, hw = w / 2
    // ходьба: настил кусками (поверхность Climb линейна), ширина — между парапетами
    const m = Math.max(4, Math.ceil(L / 2.5))
    for (let i = 0; i < m; i++) {
      const dA = (L * i) / m, dB = (L * (i + 1)) / m
      climbs.push({ ax: a[0] + ux * dA, az: a[1] + uz * dA, bx: a[0] + ux * dB, bz: a[1] + uz * dB, w: w - 0.9, ya: deckY(B, dA), yb: deckY(B, dB) })
    }
    if (!woodBridge) {
      const stone = st.stone, dark = mixHex(st.stone, '#000', 0.25), pave = st.pave, par = 0.45, parH = 0.85
      // пролёты: арки над водой, между ними быки с волнорезами
      // пролётов нечётное число, средний шире; каждый свод вписан под настил целиком, поэтому не прорывает его у берегов
      const A = Math.max(0, B.d0 - 0.6), Z = Math.min(L, B.d1 + 0.6), pt = 1.7
      let na = Math.max(1, Math.round((Z - A) / 11)); if (na % 2 === 0) na += (Z - A) / (na + 1) > 7 ? 1 : -1
      const mids = (na - 1) / 2, part = Array.from({ length: na }, (_, k) => 1 + 0.28 * (1 - Math.abs(k - mids) / Math.max(1, mids))), unit = (Z - A - pt * (na - 1)) / part.reduce((q, v) => q + v, 0)
      const arches: { s0: number; s1: number; foot: number; crown: number }[] = []
      for (let k = 0, from = A; k < na; k++) {
        const s0 = from, s1 = k === na - 1 ? Z : from + part[k] * unit, half = (s1 - s0) / 2, mid = (s0 + s1) / 2
        const foot = Math.min(0.35, deckY(B, s0) - 0.9, deckY(B, s1) - 0.9)
        let up = half * 0.95
        for (let f = -0.96; f <= 0.961; f += 0.06) up = Math.min(up, (deckY(B, mid + f * half) - 0.55 - foot) / Math.sqrt(1 - f * f))
        arches.push({ s0, s1, foot, crown: Math.max(0.25, up) })
        from = s1 + pt
      }
      // стыки идут ровно по краям сводов и быков
      const cuts: { d: number; e: number; b0: number; b1: number; arch: boolean }[] = []
      const solidPart = (from: number, to: number, low: (d: number) => number): void => { const c = Math.max(1, Math.ceil((to - from) / 0.85)); if (to - from > 0.02) for (let i = 0; i < c; i++) { const d = from + ((to - from) * i) / c, e = from + ((to - from) * (i + 1)) / c; cuts.push({ d, e, b0: low(d), b1: low(e), arch: false }) } }
      const land = (d: number): number => Math.min(heightAt(a[0] + ux * d, a[1] + uz * d) - 0.8, deckY(B, d) - 0.4)
      solidPart(0, A, land)
      arches.forEach((q, k) => {
        const half = (q.s1 - q.s0) / 2, mid = (q.s0 + q.s1) / 2, c = Math.max(8, Math.ceil((half * 2) / 0.8)), y = (t: number): number => q.foot + q.crown * Math.sin(Math.PI * t), at = (t: number): number => mid - Math.cos(Math.PI * t) * half
        for (let i = 0; i < c; i++) cuts.push({ d: at(i / c), e: at((i + 1) / c), b0: y(i / c), b1: y((i + 1) / c), arch: true })
        if (k < na - 1) solidPart(q.s1, q.s1 + pt, () => Math.min(q.foot, arches[k + 1].foot))
      })
      solidPart(Z, L, land)
      for (let i = 0; i < cuts.length; i++) {
        const { d: dA, e: dB, b0: bA, b1: bB, arch } = cuts[i], ch = chunkAt(a[0] + ux * dA, a[1] + uz * dA)
        const yA = deckY(B, dA), yB = deckY(B, dB)
        // настил-мостовая и свод снизу
        q2(ch, P(dA, -hw + par, yA), P(dA, hw - par, yA), P(dB, hw - par, yB), P(dB, -hw + par, yB), mixHex(pave, '#3a342b', 0.5))
        // мостовая из тёсаных камней: ряды вразбежку, у каждого свой тон
        const row = Math.max(3, Math.round((w - par * 2) / 0.62)), wide = (w - par * 2) / row, shift = i % 2 ? wide / 2 : 0
        for (let j = 0; j <= row; j++) {
          const o0 = Math.max(-hw + par, -hw + par + j * wide - shift + 0.03), o1 = Math.min(hw - par, -hw + par + (j + 1) * wide - shift - 0.03)
          if (o1 - o0 < 0.12) continue
          const v = Math.abs(Math.sin(i * 12.9 + j * 78.2) * 43758.5) % 1
          q2(ch, P(dA + 0.03, o0, yA + 0.025), P(dA + 0.03, o1, yA + 0.025), P(dB - 0.03, o1, yB + 0.025), P(dB - 0.03, o0, yB + 0.025), mixHex(pave, v < 0.5 ? '#77705f' : '#e2d7be', v < 0.5 ? 0.35 - v * 0.6 : (v - 0.5) * 0.6))
        }
        q2(ch, P(dA, -hw, bA), P(dA, hw, bA), P(dB, hw, bB), P(dB, -hw, bB), dark)
        for (const sg of [-1, 1]) {
          // наружная стена от свода до верха парапета, внутренняя сторона парапета и его верх
          wallQ(ch, dA, dB, sg * hw, bA, bB, yB + parH, yA + parH, stone)
          // Камни свода выступают из кладки, в замке арки камень выше.
          if (arch) {
            const offset = sg * (hw + .045)
            // камень свода смотрит наружу по радиусу, у пят не торчит вбок
            const q = arches.find((v) => dA >= v.s0 - .01 && dB <= v.s1 + .01)!, mid = (q.s0 + q.s1) / 2, half = (q.s1 - q.s0) / 2, key = Math.abs((dA + dB) / 2 - mid) < half * .09
            const lift = (d: number, y: number): V3 => { const nx = (d - mid) / (half * half), ny = (y - q.foot) / (q.crown * q.crown), l = Math.hypot(nx, ny) || 1, t = key ? .62 : .46; return P(d + (nx / l) * t, offset, Math.min(deckY(B, d) + .1, y + (ny / l) * t)) }
            q2(ch, P(dA, offset, bA), P(dB, offset, bB), lift(dB, bB), lift(dA, bA), mixHex(stone, '#39281b', i % 2 ? .18 : .28))
          }
          wallQ(ch, dA, dB, sg * (hw - par), yA, yB, yB + parH, yA + parH, stone)
          q2(ch, P(dA, sg * (hw - par), yA + parH), P(dB, sg * (hw - par), yB + parH), P(dB, sg * hw, yB + parH + 0.06), P(dA, sg * hw, yA + parH + 0.06), mixHex(stone, '#fff', 0.12))
        }
      }
      // торцы парапетов и быки с волнорезами
      for (const d of [0.35, L - 0.35]) for (const sg of [-1, 1]) { const [x, , z] = P(d, sg * (hw - par / 2), 0); chunkAt(x, z).solid.box(x, deckY(B, d), z, 0.7, parH + 0.35, 0.7, stone, rot) }
      for (let k = 1; k < na; k++) {
        const d = arches[k].s0 - pt / 2, [x, , z] = P(d, 0, 0), foot = Math.min(arches[k - 1].foot, arches[k].foot), ch = chunkAt(x, z), deck = deckY(B, d)
        ch.solid.box(x, -3, z, pt, foot + 3.02, w - 0.04, stone, rot)
        for (const sg of [-1, 1]) {
          // волнорез клином, над ним полукруглая площадка для пеших до самого парапета
          const [cx, , cz] = P(d, sg * hw, 0), top = Math.min(deck - 0.5, foot + 1.1)
          ch.solid.box(cx, -3, cz, pt * 0.72, top + 3, pt * 0.72, stone, rot + Math.PI / 4)
          ch.solid.cyl(cx, top, cz, pt * 0.51, 0.5, 4, dark, 0.02, false, rot)
          ch.solid.box(cx, top, cz, pt * 0.66, Math.max(0.1, deck + parH - top), 0.34, stone, rot)
          ch.solid.box(cx, deck + parH, cz, pt * 0.8, 0.2, 0.62, mixHex(stone, '#fff', 0.12), rot)
        }
      }
    } else {
      const plank = '#6b4f33', dark = '#4a3522'
      for (let i = 0; i < n; i++) {
        const dA = i * ds, dB = (i + 1) * ds, ch = chunkAt(a[0] + ux * dA, a[1] + uz * dA), yA = deckY(B, dA), yB = deckY(B, dB)
        q2(ch, P(dA, -hw, yA), P(dA, hw, yA), P(dB, hw, yB), P(dB, -hw, yB), i % 2 ? plank : mixHex(plank, '#000', 0.1))
        for (const sg of [-1, 1]) {
          q2(ch, P(dA, sg * hw, yA - 0.35), P(dB, sg * hw, yB - 0.35), P(dB, sg * hw, yB), P(dA, sg * hw, yA), dark)
          q2(ch, P(dA, sg * (hw - 0.1), yA + 0.95), P(dB, sg * (hw - 0.1), yB + 0.95), P(dB, sg * (hw - 0.1), yB + 1.05), P(dA, sg * (hw - 0.1), yA + 1.05), dark)
        }
      }
      for (let d = 0.2; d < L; d += 2) for (const sg of [-1, 1]) {
        const [x, , z] = P(d, sg * (hw - 0.1), 0), y = deckY(B, d)
        chunkAt(x, z).solid.box(x, y, z, 0.14, 1.05, 0.14, dark, rot)
      }
      // сваи: ряды поперёк реки через 4 м
      for (let d = B.d0; d <= B.d1; d += 4) for (const o of [-hw + 0.3, 0, hw - 0.3]) {
        const [x, , z] = P(d, o, 0)
        chunkAt(x, z).solid.box(x, -3, z, 0.34, deckY(B, d) + 2.7, 0.34, dark, rot)
      }
    }
  })

  // ---------- площади: колодец, прилавки ----------
  const vendors: { x: number; z: number; a: number }[] = []
  const stalls3d: StallSite[] = [], stock = marketStock(opts.good, opts.economy)
  const AWN = orcCamp ? [st.tower, '#7a6650', '#5a4634', '#8a7a62'] : S.style === 'styria' ? ['#2a2230', '#3a2c3a', '#40303a'] : S.style === 'viking' ? ['#6a5440', '#7a6650', '#5a4634', '#8a7a62'] : ['#b03a2e', '#d9b44a', '#3f6a8a', '#5d8a4a']
  // Гарефорд: Светочная башня всегда встаёт на самую большую площадь
  const garefSq = (S.style === 'garef' || S.style === 'temer' || S.style === 'lyria' || S.style === 'kogal' || S.style === 'kulag' || S.style === 'elf' || S.style === 'silva' || S.style === 'harn' || S.style === 'kagia' || S.style === 'redan' || S.style === 'pavil' || S.style === 'tavar' || S.style === 'momit' || S.style === 'olek' || S.style === 'uuna' || S.style === 'gren' || S.style === 'ntow' || S.style === 'bezd' || S.style === 'bolet' || S.style === 'mgn' || S.style === 'krec' || S.style === 'reich' || S.style === 'oblv' || S.style === 'kaya' || S.style === 'lrsv') && squares.length ? squares.reduce((bi, r, i) => (Math.abs(areaOf(r)) > Math.abs(areaOf(squares[bi])) ? i : bi), 0) : -1
  squares.forEach((r, si) => {
    if (abandoned) return
    const [cx, cz] = centerOf(r), area = Math.abs(areaOf(r)), y = heightAt(cx, cz), ch = chunkAt(cx, cz)
    if (si === 0 && S.style === 'riflerder' && /^(?:map-city-)?riflerder$/.test(seedName)) {
      modHumanSouth.buildOathSquare(customCtx, cx, cz)
      return
    }
    if (!orcCamp && (area > 500 || si === garefSq)) {
      // большая площадь: фонтан или памятник на постаменте; в гарде Креита — жертвенный камень, кострище и резные столбы богов
      if (S.style === 'viking') {
        ch.solid.box(cx, y, cz, 2.4, 1.2, 1.6, st.stone, si)
        ch.solid.cyl(cx + 3.2, y, cz + 0.6, 1.2, 0.25, 9, '#3a3430')
        ch.solid.cyl(cx + 3.2, y + 0.25, cz + 0.6, 0.7, 0.5, 6, '#c8642a', 0.1)
        for (let i = 0; i < 3; i++) {
          const a = si + (i / 3) * 6.283, px = cx + Math.cos(a) * 5.2, pz = cz + Math.sin(a) * 5.2
          ch.solid.cyl(px, y, pz, 0.38, 4.2, 6, st.timber)
          ch.solid.box(px, y + 3.3, pz, 0.9, 0.8, 0.9, '#6a2a1a', a)
        }
      } else if (si === garefSq && S.style === 'silva') {
        // Великая Мать Сильвленда: плетёное каменное кольцо, массивный ствол в корнях, ярусная крона и красные плоды
        ch.solid.cyl(cx, y, cz, 9.8, 0.3, 32, st.stone)
        ch.solid.cyl(cx, y + 0.3, cz, 8.2, 0.1, 32, '#7a9a4a')
        ch.solid.cyl(cx, y + 0.4, cz, 3.4, 0.7, 14, '#6a4a2a')
        for (let k = 0; k < 8; k++) {
          const a = si + (k / 8) * 6.283
          ch.solid.box(cx + Math.cos(a) * 3.0, y + 0.4, cz + Math.sin(a) * 3.0, 3.0, 0.9, 0.7, '#5a3e22', a)
        }
        ch.solid.cyl(cx, y + 1.0, cz, 2.1, 6.4, 12, '#6a4a2a', 0.9)
        ch.solid.cyl(cx, y + 7.2, cz, 1.5, 2.2, 10, '#5a3e22', 0.7)
        ch.solid.cyl(cx, y + 7.0, cz, 7.6, 2.0, 20, '#4f8a3a', 5.4)
        ch.solid.cyl(cx, y + 8.8, cz, 6.2, 2.2, 18, '#5c9a3e', 3.6)
        ch.solid.cyl(cx, y + 10.8, cz, 3.8, 1.8, 14, '#6aa846', 0.6)
        for (let k = 0; k < 16; k++) {
          const a = si * 0.4 + (k / 16) * 6.283, rr = 3.6 + (k % 3) * 1.6, bx = cx + Math.cos(a) * rr, bz = cz + Math.sin(a) * rr
          ch.glow.box(bx, y + 7.0 + (k % 4) * 0.9, bz, 0.34, 0.34, 0.34, '#d84a3a', a)
        }
        for (let k = 0; k < 4; k++) {
          const a = si + 0.4 + (k / 4) * 6.283
          ch.solid.box(cx + Math.cos(a) * 9.2, y + 0.3, cz + Math.sin(a) * 9.2, 3.2, 0.45, 0.7, '#8a6a3a', a + Math.PI / 2)
        }
        // Шнуровой столб у корней: белый ствол без коры, перекладина и пять шнуров Опекунов с узлами-запретами
        {
          const px = cx + Math.cos(si + 2.2) * 8.4, pz = cz + Math.sin(si + 2.2) * 8.4
          ch.solid.cyl(px, y, pz, 0.45, 7.4, 8, '#e4e0d0')
          ch.solid.box(px, y + 7.0, pz, 5.2, 0.3, 0.3, '#d8d4c4', si + 2.2 + Math.PI / 2)
          const cords = ['#2f6b3a', '#e8d9a0', '#c0392b', '#d9c9a0', '#9fb28a'], knots = [7, 10, 4, 5, 8]
          for (let k = 0; k < 5; k++) {
            const off = (k - 2) * 1.1, qx = px + Math.cos(si + 2.2 + Math.PI / 2) * off, qz = pz + Math.sin(si + 2.2 + Math.PI / 2) * off
            ch.solid.box(qx, y + 2.6, qz, 0.06, 4.4, 0.06, cords[k])
            for (let j = 0; j < (opts.mobile ? Math.min(knots[k], 4) : knots[k]); j++) ch.glow.box(qx, y + 6.7 - j * 0.42, qz, 0.2, 0.2, 0.2, cords[k], si)
          }
        }
        fillLine([[cx - 9, cz], [cx + 9, cz]], 10, N + 2 + si)
      } else if (si === garefSq && S.style === 'elf') {
        // Серебряная Ива Эльфборна: белое каменное кольцо с водой, серебристый ствол с корнями, широкая крона
        // и двенадцать ниспадающих ветвей Домов — на конце каждой светится лист
        ch.solid.cyl(cx, y, cz, 9.6, 0.3, 32, st.stone)
        ch.solid.cyl(cx, y + 0.3, cz, 8.4, 0.1, 32, '#4a7a78')
        ch.solid.cyl(cx, y + 0.3, cz, 3.2, 0.5, 16, '#8a9a7a')
        for (let k = 0; k < 6; k++) {
          const a = si + (k / 6) * 6.283
          ch.solid.box(cx + Math.cos(a) * 2.2, y + 0.3, cz + Math.sin(a) * 2.2, 2.6, 0.7, 0.6, '#a9ada4', a)
        }
        ch.solid.cyl(cx, y + 0.8, cz, 1.35, 4.6, 12, '#c4c8c0', 0.95)
        ch.solid.cyl(cx, y + 5.4, cz, 0.95, 1.4, 10, '#b8bcb4', 0.6)
        ch.solid.cyl(cx, y + 5.2, cz, 6.4, 1.6, 20, '#9fb8a4', 5.6)
        ch.solid.cyl(cx, y + 6.8, cz, 5.6, 1.8, 18, '#b4c8b8', 3.4)
        ch.solid.cyl(cx, y + 8.6, cz, 3.4, 1.4, 14, '#c8d8cc', 0.6)
        for (let k = 0; k < 12; k++) {
          const a = si * 0.3 + (k / 12) * 6.283, ca = Math.cos(a), sa = Math.sin(a)
          for (const [rr, hh] of [[5.6, 3.6], [4.4, 2.6]] as const) {
            const bx = cx + ca * rr, bz = cz + sa * rr
            ch.solid.box(bx, y + 5.4 - hh, bz, 0.22, hh, 0.22, '#d4e2d6', a)
            if (rr > 5) ch.glow.box(bx, y + 5.2 - hh, bz, 0.34, 0.34, 0.34, '#ffffff', a)
          }
        }
        for (let k = 0; k < 4; k++) {
          const a = si + 0.4 + (k / 4) * 6.283
          ch.solid.box(cx + Math.cos(a) * 9.0, y + 0.3, cz + Math.sin(a) * 9.0, 3.2, 0.45, 0.7, '#b59a6a', a + Math.PI / 2)
        }
        fillLine([[cx - 9, cz], [cx + 9, cz]], 10, N + 2 + si)
      } else if (si === garefSq && S.style === 'kulag') {
        // Дом Колец Кулагона: круг из семи каменных арок над водой, у каждой — свой цвет Дома, в центре светящийся камень-черепок
        ch.solid.cyl(cx, y, cz, 9.5, 0.35, 28, st.stone)
        ch.solid.cyl(cx, y + 0.35, cz, 7.6, 0.15, 28, '#3a5a6a')
        const hc = ['#c9a24a', '#6a9ac8', '#c8584a', '#7ab070', '#a878c0', '#d89a4a', '#8ab0b0']
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * 6.283, bx = cx + Math.cos(a) * 7.6, bz = cz + Math.sin(a) * 7.6, ra = a + Math.PI / 2
          for (const sd of [-1.6, 1.6]) ch.solid.box(bx + Math.cos(ra) * sd, y + 0.35, bz + Math.sin(ra) * sd, 0.9, 5.2, 0.9, st.stone, a)
          ch.solid.box(bx, y + 5.55, bz, 4.4, 0.8, 1.0, st.stone, ra)
          ch.solid.box(bx, y + 6.35, bz, 3.0, 0.5, 0.8, hc[k], ra)
          ch.glow.box(bx, y + 4.2, bz, 0.7, 0.7, 0.7, '#ffffff', ra)
        }
        ch.solid.cyl(cx, y + 0.35, cz, 1.6, 1.4, 10, st.stone)
        ch.glow.box(cx, y + 1.75, cz, 1.1, 1.1, 1.1, '#ffffff', si)
        fillLine([[cx - 9, cz], [cx + 9, cz]], 8, N + 2 + si)
      } else if (si === garefSq && S.style === 'kogal') {
        // Сходный круг Когалыма: камень и столб с зарубками посередине, кольцо брёвен-скамей, Сходная изба с открытыми стенами, Первый Воз
        ch.solid.cyl(cx, y, cz, 1.7, 0.9, 12, st.stone)
        ch.solid.box(cx, y + 0.9, cz, 0.55, 8, 0.55, st.timber, si)
        for (let k = 0; k < 11; k++) ch.solid.box(cx + (k % 2 ? 0.3 : -0.3), y + 1.5 + k * 0.6, cz, 0.28, 0.12, 0.7, '#e8dcc0', si)
        ch.glow.box(cx, y + 8.9, cz, 0.7, 0.7, 0.7, '#ffffff', si)
        for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283, bx = cx + Math.cos(a) * 6, bz = cz + Math.sin(a) * 6; ch.solid.box(bx, y, bz, 3.2, 0.55, 0.8, st.timber, a + Math.PI / 2) }
        const hx = cx + Math.min(14, Math.sqrt(area) * 0.38), hz = cz
        ch.solid.box(hx, y, hz, 19, 0.5, 8, st.stone, si)
        for (let k = 0; k <= 6; k++) for (const sz of [-3.6, 3.6]) ch.solid.box(hx - 8.4 + k * 2.8, y + 0.5, hz + sz, 0.5, 4.2, 0.5, st.timber, si)
        ch.solid.box(hx, y + 4.7, hz, 19.4, 0.4, 8.4, st.timber, si)
        ch.roof.cyl(hx, y + 5.1, hz, 11.4, 4, 4, st.roof[0], 0, false, si + Math.PI / 4)
        ch.glow.box(hx, y + 0.5, hz, 1.2, 1.4, 1.2, '#ffffff', si)
        const wx = cx - 11, wz = cz + 4
        ch.solid.box(wx, y + 0.6, wz, 4.2, 0.45, 2.2, '#6a4a2a', si)
        for (const sx2 of [-1.4, 1.4]) ch.solid.box(wx + sx2, y, wz - 1.2, 0.3, 1.9, 1.9, '#3a2a14', si)
        for (const sx2 of [-1.4, 1.4]) ch.solid.box(wx + sx2, y, wz + 1.2, 0.3, 1.9, 1.9, '#3a2a14', si)
        fillLine([[cx - 8, cz], [cx + 8, cz]], 9, N + 2 + si)
        fillLine([[hx - 9, hz], [hx + 9, hz]], 8, N + 2 + si)
      } else if (si === garefSq && S.style === 'momit') {
        // Гряда Великанов Фейноко: ступенчатая скала с девятью нишами, в каждой — высокий камень цвета племени (семь стоят, две ниши пусты),
        // каменная рыба-венец над средней нишей, ряд бумажных фонарей и широкие ступени перед Грядой
        const cols = ['#5a8ac8', '#6a6a8a', '#5a9a5a', '#d8884a', '#a8b868', '#7a9a8a', '#9a6a4a', '#e0e0d0', '#4a6ac8']
        const w = 22, h = 7
        ch.solid.box(cx, y, cz, w + 2, 0.7, 5, mixHex(st.stone, '#000', 0.15), si)
        ch.solid.box(cx, y + 0.7, cz - 0.6, w, h, 2.6, st.stone, si)
        ch.solid.box(cx, y + 0.7 + h, cz - 0.6, w + 1, 0.5, 3.2, st.wall, si)
        for (let k = 0; k < 9; k++) {
          const x = cx - w / 2 + 1.2 + k * ((w - 2.4) / 8)
          ch.solid.box(x, y + 1.6, cz + 0.8, 1.7, 4.4, 0.5, mixHex(st.stone, '#000', 0.4), si)
          if (k !== 6 && k !== 8) { ch.solid.cyl(x, y + 1.6, cz + 1.0, 0.55, 3.8, 8, cols[k], 0.4); ch.glow.box(x, y + 4.8, cz + 1.0, 0.2, 0.3, 0.2, '#ffffff', k) }
        }
        ch.solid.cyl(cx, y + 8.6, cz - 0.6, 1.6, 0.4, 14, '#e0ecf4', 1.6)
        ch.solid.box(cx, y + 9.0, cz - 0.6, 2.4, 0.9, 0.6, '#e0ecf4', si)
        ch.glow.box(cx + 1.4, y + 9.1, cz - 0.6, 0.35, 0.35, 0.35, '#ffffff', si)
        for (let k = 0; k < 8; k++) { const lx = cx - 9 + k * 2.6; ch.solid.cyl(lx, y, cz + 3.6, 0.12, 2.8, 5, st.timber); ch.glow.box(lx, y + 2.4, cz + 3.6, 0.5, 0.5, 0.5, '#ffffff', k) }
        for (let k = 0; k < 4; k++) ch.solid.box(cx, y + k * 0.18, cz + 4.4 + k * 0.7, 8 - k * 0.4, 0.2, 0.7, st.stone, si)
        fillLine([[cx - w / 2, cz], [cx + w / 2, cz]], 7, N + 2 + si)
      } else if (si === garefSq && S.style === 'tavar') {
        // Палата Паёв Таварвайта: огромный живой тис с резным стволом и сто насечек-паёв; кольцо из четырёх столбов заклада
        // (знак короля — белое дерево, кредиторов — три цветных пояса), ступени из брёвен и светящиеся фонари на ветвях
        ch.solid.cyl(cx, y, cz, 8.6, 0.3, 24, mixHex(st.stone, '#000', 0.2))
        ch.solid.cyl(cx, y + 0.3, cz, 2.4, 9.5, 12, '#5a3a1e', 1.7)
        ch.solid.cyl(cx, y + 6.8, cz, 7.0, 2.6, 18, '#2e5a2a', 4.6)
        ch.solid.cyl(cx, y + 9.0, cz, 5.4, 2.4, 16, '#3a6a32', 2.8)
        ch.solid.cyl(cx, y + 11.0, cz, 3.2, 2.0, 12, '#4a7a3c', 0.5)
        const pc = ['#d8e8c0', '#d8a84a', '#c8786a', '#5a8ad0']
        for (let k = 0; k < 4; k++) {
          const a = si + (k / 4) * 6.283 + 0.4, px = cx + Math.cos(a) * 6.4, pz = cz + Math.sin(a) * 6.4
          ch.solid.cyl(px, y + 0.3, pz, 0.38, 3.6, 8, st.timber)
          ch.solid.box(px, y + 2.6, pz, 0.9, 0.5, 0.9, pc[k], a)
          ch.solid.box(px, y + 3.4, pz, 0.7, 0.35, 0.7, pc[k], a)
          ch.glow.box(px, y + 3.9, pz, 0.3, 0.4, 0.3, '#ffffff', a)
        }
        for (let k = 0; k < 10; k++) { const a = si * 0.3 + (k / 10) * 6.283; ch.glow.box(cx + Math.cos(a) * 3.4, y + 5.0 + (k % 3) * 0.9, cz + Math.sin(a) * 3.4, 0.24, 0.24, 0.24, '#ffffff', a) }
        for (let k = 0; k < 6; k++) { const a = si + (k / 6) * 6.283; ch.solid.box(cx + Math.cos(a) * 4.2, y + 0.3, cz + Math.sin(a) * 4.2, 2.4, 0.3, 0.9, st.timber, a + Math.PI / 2) }
        fillLine([[cx - 8, cz], [cx + 8, cz]], 9, N + 2 + si)
      } else if (si === garefSq && S.style === 'pavil') {
        // Сонное Хранилище Павильона: низкое каменное здание под золотой кровлей, два замка-круга на двери (золотой и серебряный),
        // семь окон-фонарей на крыше, ряд свечей у двери и музыкальная беседка рядом
        const hw = 11, hd = 7
        ch.solid.box(cx, y, cz, hw + 1.6, 0.6, hd + 1.6, mixHex(st.stone, '#000', 0.15), si)
        ch.solid.box(cx, y + 0.6, cz, hw, 4.2, hd, st.stone, si)
        ch.solid.box(cx, y + 4.8, cz, hw + 0.8, 0.4, hd + 0.8, st.wall, si)
        ch.roof.cyl(cx, y + 5.2, cz, 8.4, 2.4, 4, st.roof[0], 0, false, si + Math.PI / 4)
        ch.solid.box(cx + hw / 2 + 0.05, y + 0.6, cz, 0.2, 3.0, 1.9, st.timber, si)
        ch.solid.cyl(cx + hw / 2 + 0.2, y + 2.6, cz - 0.55, 0.28, 0.12, 10, '#e0b84a')
        ch.solid.cyl(cx + hw / 2 + 0.2, y + 2.6, cz + 0.55, 0.28, 0.12, 10, '#a8b0c0')
        for (let k = 0; k < 7; k++) {
          const wx = cx - 4.5 + k * 1.5
          ch.solid.box(wx, y + 7.6, cz - 1.1, 0.7, 1.6, 0.7, st.timber, si)
          ch.glow.box(wx, y + 7.8, cz - 1.1, 0.46, 1.2, 0.46, '#ffffff', si)
          ch.glow.box(cx + hw / 2 + 1.0, y + 0.6, cz - 3 + k, 0.16, 0.5, 0.16, '#ffffff', si)
        }
        const bx = cx - hw / 2 - 5.5, bz = cz + 1
        ch.solid.cyl(bx, y, bz, 2.4, 0.3, 10, st.stone)
        for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; ch.solid.box(bx + Math.cos(a) * 2.0, y + 0.3, bz + Math.sin(a) * 2.0, 0.18, 2.6, 0.18, st.timber, a) }
        ch.roof.cyl(bx, y + 2.9, bz, 2.8, 1.5, 6, st.tower, 0, false, si)
        fillLine([[cx - hw / 2, cz], [cx + hw / 2, cz]], hd + 1, N + 2 + si)
        fillLine([[bx - 2.4, bz], [bx + 2.4, bz]], 5, N + 2 + si)
      } else if (si === garefSq && S.style === 'redan') {
        // Звёздная вышка Редании: каменная башня, с которой Мостовые смотрят в небо в Звёздную ночь; открытая площадка на четырёх столбах,
        // медная сфера с кольцами и светящимися звёздами, пять колоколов переправ у подножия
        const tw = 4.6, th = 13
        ch.solid.box(cx, y, cz, tw + 1.6, 0.8, tw + 1.6, mixHex(st.stone, '#000', 0.15), si)
        ch.solid.box(cx, y + 0.8, cz, tw, th, tw, st.stone, si)
        for (let k = 0; k < 4; k++) ch.glow.box(cx + tw / 2 + 0.02, y + 3 + k * 2.6, cz, 0.06, 1.1, 0.6, '#ffffff', si)
        ch.solid.box(cx, y + 0.8 + th, cz, tw + 1.2, 0.45, tw + 1.2, st.wall, si)
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ch.solid.box(cx + dx * (tw / 2), y + 1.25 + th, cz + dz * (tw / 2), 0.45, 3.0, 0.45, st.stone, si)
        ch.roof.cyl(cx, y + 4.25 + th, cz, 3.9, 2.6, 4, st.tower, 0, false, si + Math.PI / 4)
        const sy = y + 2.7 + th
        ch.solid.cyl(cx, sy - 0.2, cz, 0.12, 0.4, 6, '#b8733a')
        ch.solid.cyl(cx, sy, cz, 1.15, 0.12, 18, '#c8863a', 1.15)
        ch.solid.cyl(cx, sy - 0.55, cz, 0.85, 1.1, 14, '#b8733a', 0.85)
        ch.glow.box(cx, sy - 0.1, cz, 0.5, 0.5, 0.5, '#ffffff', si)
        for (let k = 0; k < 7; k++) { const a = si + (k / 7) * 6.283; ch.glow.box(cx + Math.cos(a) * 1.2, sy - 0.35 + (k % 3) * 0.3, cz + Math.sin(a) * 1.2, 0.16, 0.16, 0.16, '#ffffff', a) }
        for (let k = 0; k < 5; k++) {
          const a = si * 0.7 + (k / 5) * 6.283, px = cx + Math.cos(a) * (tw / 2 + 3.4), pz = cz + Math.sin(a) * (tw / 2 + 3.4)
          ch.solid.box(px, y, pz, 0.3, 2.6, 0.3, st.timber, a)
          ch.solid.box(px, y + 2.6, pz, 1.1, 0.2, 0.3, st.timber, a)
          ch.solid.cyl(px, y + 1.9, pz, 0.32, 0.6, 8, '#b8733a', 0.18)
        }
        fillLine([[cx - tw / 2 - 1, cz], [cx + tw / 2 + 1, cz]], tw + 2, N + 2 + si)
      } else if (si === garefSq && S.style === 'kagia') {
        // Ворота Торга Кагии: триумфальная арка не по росту города — два пилона, пролёт с приоткрытыми багряными створками,
        // аттик с семью монетами взносов (седьмая не уплачена), балкон Глашатая, знамёна гвардии, медная доска и золочёный венец наверху
        const gw = 13, gd = 4.2, gh = 9.5, pw = 3.2, gold = '#d8b04a', crim = '#8e1e24'
        ch.solid.box(cx, y, cz, gw + 3, 0.6, gd + 3, mixHex(st.stone, '#000', 0.12), si)
        for (const sx2 of [-1, 1]) {
          const px = cx + sx2 * (gw / 2 - pw / 2)
          ch.solid.box(px, y + 0.6, cz, pw + 0.4, 0.7, gd + 0.4, mixHex(st.stone, '#000', 0.22), si)
          ch.solid.box(px, y + 0.6, cz, pw, gh, gd, st.stone, si)
          for (const fz of [-1, 1]) ch.solid.box(px, y + 3.0, cz + fz * (gd / 2 + 0.04), 1.5, 4.6, 0.08, crim, si)
          ch.solid.box(cx + sx2 * (gw / 2 - pw - 0.55), y + gh - 2.9, cz, 1.1, 1.1, gd, st.stone, si)
          // створка приоткрыта: петля у пилона, поворот внутрь пролёта
          const a = 0.75, hx = cx + sx2 * (gw / 2 - pw), lw = (gw - 2 * pw) / 2
          ch.solid.box(hx - sx2 * Math.cos(a) * lw / 2, y + 0.6, cz - Math.sin(a) * lw / 2, lw, gh - 3.6, 0.32, '#6a2418', -sx2 * a)
        }
        ch.solid.box(cx, y + gh - 1.8, cz, gw - 2 * pw, 2.4, gd, st.stone, si)
        ch.solid.box(cx, y + 0.6 + gh, cz, gw + 0.7, 0.5, gd + 0.7, st.wall, si)
        ch.solid.box(cx, y + 1.1 + gh, cz, gw - 1, 2.6, gd - 0.6, st.plaster[0], si)
        ch.solid.box(cx, y + 3.7 + gh, cz, gw - 0.6, 0.35, gd - 0.2, st.wall, si)
        for (let k = 0; k < 7; k++) ch.solid.box(cx - 4.5 + k * 1.5, y + gh + 1.95, cz + gd / 2 - 0.27, 0.9, 0.9, 0.1, k < 6 ? gold : '#5a3a26', si)
        // балкон Глашатая над пролётом
        ch.solid.box(cx, y + gh - 1.85, cz + gd / 2 + 0.7, 4.4, 0.3, 1.4, st.timber, si)
        ch.solid.box(cx, y + gh - 1.55, cz + gd / 2 + 1.35, 4.4, 0.8, 0.1, st.timber, si)
        // венец наверху
        ch.solid.cyl(cx, y + gh + 4.05, cz, 1.35, 0.8, 12, gold, 1.5)
        for (let k = 0; k < 5; k++) { const a = si + (k / 5) * 6.283; ch.solid.cyl(cx + Math.cos(a) * 1.3, y + gh + 4.85, cz + Math.sin(a) * 1.3, 0.24, 0.7, 5, gold, 0) }
        ch.glow.box(cx, y + gh + 4.4, cz, 0.6, 0.6, 0.6, '#ffffff', si)
        // медная доска Глашатая на столбе
        ch.solid.box(cx + gw / 2 + 2.4, y, cz + gd / 2 + 1.2, 0.3, 2.6, 0.3, st.timber, si)
        ch.solid.box(cx + gw / 2 + 2.4, y + 2.1, cz + gd / 2 + 1.2, 1.7, 1.1, 0.14, '#b8733a', si)
        for (const sx2 of [-1, 1]) ch.glow.box(cx + sx2 * (gw / 2 + 0.6), y + 2.6, cz + gd / 2 + 0.4, 0.35, 0.5, 0.35, '#ffffff', si)
        fillLine([[cx - gw / 2, cz], [cx - gw / 2 + pw, cz]], gd + 1, N + 2 + si)
        fillLine([[cx + gw / 2 - pw, cz], [cx + gw / 2, cz]], gd + 1, N + 2 + si)
      } else if (si === garefSq && S.style === 'lyria') {
        // Стена Трёх Тысяч (только в столице с ней) или компактная мраморная стела памяти в городах с Домом Имён
        const hasWall3k = [...marks.values()].some((nm) => /Стена Трёх Тысяч/i.test(nm))
        if (!hasWall3k) {
          ch.solid.cyl(cx, y, cz, 2.4, 0.55, 8, mixHex(st.stone, '#000', 0.12))
          ch.solid.box(cx, y + 0.55, cz, 1.4, 4.6, 1.4, '#f0eadb', si)
          ch.solid.box(cx, y + 5.15, cz, 1.7, 0.4, 1.7, '#d8d0bc', si)
          ch.glow.box(cx, y + 2.8, cz, 1.46, 1.8, 0.9, '#ffffff', si)
          fillLine([[cx - 2.4, cz], [cx + 2.4, cz]], 4.8, N + 2 + si)
        } else {
          const ob = obbOf(r), rotW = Math.atan2(ob.uz, ob.ux)
          const len = Math.max(10, Math.min(ob.L * 0.65, 24)), cols = Math.floor(len / 0.95)
          const ca = Math.cos(rotW), sa = Math.sin(rotW)
          const pt = (u: number, v: number): [number, number] => [cx + u * ca - v * sa, cz + u * sa + v * ca]
          ch.solid.box(cx, y, cz, len + 2, 0.5, 4.4, mixHex(st.stone, '#000', 0.12), rotW)
          ch.solid.box(cx, y + 0.5, cz, len, 5.2, 1.5, '#f0eadb', rotW)
          ch.solid.box(cx, y + 5.7, cz, len + 0.6, 0.5, 2.1, '#d8d0bc', rotW)
          { const [bx, bz] = pt(0, -1.05); ch.solid.box(bx, y + 0.5, bz, len, 4.6, 0.5, '#8a4a38', rotW) }
          for (let k = 0; k <= cols; k++) { const [px, pz] = pt(-len / 2 + (k / cols) * len, 0.78); ch.solid.box(px, y + 0.5, pz, 0.18, 5.2, 0.14, '#cfc6b4', rotW) }
          const rr = rng(hashOf(seedName) + si + 7)
          for (let row = 0; row < 3; row++) for (let k = 0; k < cols; k++) {
            const [tx, tz] = pt(-len / 2 + (k + 0.5) * (len / cols), 0.8), ty = y + 1.2 + row * 1.5
            if (rr() < 0.17) ch.solid.box(tx, ty, tz, 0.5, 0.7, 0.08, '#4a4234', rotW)
            else ch.glow.box(tx, ty, tz, 0.5, 0.7, 0.08, '#ffffff', rotW)
          }
          for (const sx2 of [-1, 1]) { const [bx, bz] = pt(sx2 * (len / 2 + 1.3), 1.4); ch.solid.cyl(bx, y, bz, 0.55, 1.1, 8, st.stone); ch.glow.box(bx, y + 1.1, bz, 0.7, 0.5, 0.7, '#ffffff', rotW) }
          fillLine([pt(-len / 2, 0), pt(len / 2, 0)], 5, N + 2 + si)
        }
      } else if (si === garefSq && S.style === 'temer') {
        // Очаг Крова Темерии: зал с вечно открытым порталом, фонарь над дверью, печная башня с огнём и скамьи приюта
        ch.solid.box(cx, y, cz, 13, 1.0, 13, mixHex(st.stone, '#000', 0.1), si)
        ch.solid.box(cx, y + 1.0, cz, 12, 5.2, 12, st.plaster[0], si)
        ch.solid.box(cx, y + 4.1, cz, 12.3, 0.45, 12.3, st.timber, si)
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ch.solid.box(cx + dx * 6, y + 1.0, cz + dz * 6, 0.55, 5.2, 0.55, st.timber, si)
        for (let k = -1; k <= 1; k++) { ch.solid.box(cx + k * 3.2, y + 1.0, cz - 6.02, 0.3, 5.2, 0.12, st.timber, si); ch.solid.box(cx - 6.02, y + 1.0, cz + k * 3.2, 0.12, 5.2, 0.3, st.timber, si) }
        ch.roof.cyl(cx, y + 6.2, cz, 9.4, 5.6, 4, st.roof[0], 0, false, si + Math.PI / 4)
        // портал: вечно открытая дверь, свет изнутри, лента-притолока и фонарь над дверью
        ch.glow.box(cx + 6.03, y + 1.0, cz, 0.12, 3.6, 3.0, '#ffffff', si)
        ch.solid.box(cx + 6.05, y + 4.6, cz, 0.5, 0.5, 4.4, st.timber, si)
        for (const sz of [-1, 1]) ch.solid.box(cx + 6.05, y + 1.0, cz + sz * 2.0, 0.5, 3.6, 0.5, st.timber, si)
        ch.solid.box(cx + 6.7, y + 3.6, cz, 0.4, 0.7, 0.4, '#2a2a30', si)
        ch.glow.box(cx + 6.75, y + 3.75, cz, 0.28, 0.4, 0.28, '#ffffff', si)
        // печная башня: камень, венец и огонь наверху
        ch.solid.box(cx - 4.6, y + 1.0, cz - 4.6, 3, 14, 3, st.stone, si)
        ch.solid.box(cx - 4.6, y + 14.6, cz - 4.6, 3.7, 0.6, 3.7, mixHex(st.stone, '#fff', 0.15), si)
        ch.glow.box(cx - 4.6, y + 15.2, cz - 4.6, 1.6, 1.3, 1.6, '#ffffff', si)
        // скамьи приюта вокруг
        for (let k = 0; k < 6; k++) { const a = si + (k / 6) * 6.283, bx = cx + Math.cos(a) * 11, bz = cz + Math.sin(a) * 11; ch.solid.box(bx, y, bz, 3, 0.55, 0.8, st.timber, a + Math.PI / 2) }
        fillLine([[cx, cz], [cx + 0.1, cz]], 9, N + 2 + si)
      } else if (si === garefSq && S.style === 'bezd') {
        // Колодец Дальберга: круглая каменная шахта с чёрной водой, чёрные ворота с цепью, ворот с канатами и клетью, вокруг — шесть ступеней-платформ по наборам
        ch.solid.cyl(cx, y, cz, 8.4, 0.7, 20, mixHex(st.stone, '#000', 0.25))
        ch.solid.cyl(cx, y + 0.7, cz, 5.4, 0.2, 20, '#07070c')
        for (let k = 0; k < 6; k++) {
          const a = si + (k / 6) * 6.283, rr = 6.4 + k * 0.25
          ch.solid.box(cx + Math.cos(a) * rr, y + 0.7, cz + Math.sin(a) * rr, 2.4, 0.3 + k * 0.28, 1.6, ['#8a8a96', '#c8785a', '#c8a85a', '#7aa87a', '#6a98c8', '#a878c8'][k], a + Math.PI / 2)
        }
        for (const sd of [-3.6, 3.6]) ch.solid.box(cx + sd, y + 0.7, cz, 0.6, 7, 0.6, st.timber, si)
        ch.solid.box(cx, y + 7.7, cz, 8.2, 0.5, 0.7, st.timber, si)
        ch.solid.cyl(cx, y + 7.0, cz, 0.6, 1.2, 8, '#2a2a30')
        ch.solid.box(cx, y + 3.2, cz, 0.12, 4, 0.12, '#1a1a1e')
        ch.glow.box(cx, y + 2.6, cz, 0.7, 0.7, 0.7, '#ffffff', si)
        for (let k = 0; k < 4; k++) { const a = si + (k * Math.PI) / 2 + 0.4; ch.glow.box(cx + Math.cos(a) * 8.9, y + 0.7, cz + Math.sin(a) * 8.9, 0.35, 0.9, 0.35, '#ffffff', a) }
        fillLine([[cx - 8.4, cz], [cx + 8.4, cz]], 16.8, N + 2 + si)
      } else if (si === garefSq && S.style === 'ntow') {
        // Северная Башня: огромная, широкая, ярусная; двенадцать ярусов сужаются кверху, на каждом пояс окон, у вершины — купол и звёздный шпиль
        const tiers = 12, th = 5.2
        ch.solid.cyl(cx, y, cz, 11.5, 1.4, 20, mixHex(st.stone, '#000', 0.12))
        for (let k = 0; k < tiers; k++) {
          const r0 = 10 - k * 0.55, y0 = y + 1.4 + k * th
          ch.solid.cyl(cx, y0, cz, r0, th, 20, k % 2 ? st.wall : st.plaster[0], r0 - 0.5)
          ch.solid.cyl(cx, y0 + th - 0.35, cz, r0 + 0.2, 0.35, 20, st.stone)
          const wn = opts.mobile ? 8 : 14
          for (let w = 0; w < wn; w++) {
            const a = si + (w / wn) * 6.283 + k * 0.2
            ch.glow.box(cx + Math.cos(a) * (r0 - 0.2), y0 + 1.5, cz + Math.sin(a) * (r0 - 0.2), 0.7, 1.5, 0.35, '#ffffff', a + Math.PI / 2)
          }
        }
        const ty = y + 1.4 + tiers * th
        ch.roof.cyl(cx, ty, cz, 4.4, 3.6, 16, st.roof[0], 0.6)
        ch.solid.cyl(cx, ty + 3.4, cz, 0.18, 6.2, 6, '#c8c8d0')
        ch.glow.box(cx, ty + 9.4, cz, 0.9, 0.9, 0.9, '#ffffff', si)
        for (let k = 0; k < 4; k++) { const a = si + (k * Math.PI) / 2; ch.solid.box(cx + Math.cos(a) * 11.8, y, cz + Math.sin(a) * 11.8, 1.8, 6, 1.8, st.stone, a) }
        fillLine([[cx - 11.5, cz], [cx + 11.5, cz]], 23, N + 2 + si)
      } else if (si === garefSq && S.style === 'gren' && seedName === 'map-city-drogenmau') {
        // Маяк Иссикара Дрогенмау: круглая белая башня в полосах, галерея, фонарь с огнём, бронзовый трезубец; у подножия — Стяг Саренто
        const th = 22
        ch.solid.cyl(cx, y, cz, 4.2, 1.2, 16, mixHex(st.stone, '#000', 0.12))
        for (let k = 0; k < 4; k++) ch.solid.cyl(cx, y + 1.2 + k * (th / 4), cz, 3.0 - k * 0.3, th / 4, 14, k % 2 ? '#c83a3a' : '#f0ece4', 2.7 - k * 0.3)
        ch.solid.cyl(cx, y + 1.2 + th, cz, 2.8, 0.4, 14, st.timber)
        ch.glow.box(cx, y + 1.6 + th, cz, 2.0, 2.2, 2.0, '#ffffff', si)
        ch.roof.cyl(cx, y + 3.8 + th, cz, 2.0, 2.0, 10, '#4a6a7a', 0)
        ch.solid.cyl(cx, y + 5.8 + th, cz, 0.12, 2.4, 6, '#b08a3a')
        ch.solid.box(cx, y + 7.6 + th, cz, 1.4, 0.18, 0.14, '#b08a3a', si)
        for (const sd of [-0.65, 0, 0.65]) ch.solid.box(cx + sd * Math.cos(si), y + 7.6 + th, cz + sd * Math.sin(si), 0.12, 0.8, 0.12, '#b08a3a', si)
        ch.solid.cyl(cx + 6, y, cz + 2, 0.12, 7, 6, st.timber)
        ch.solid.box(cx + 6.9, y + 5.6, cz + 2, 1.8, 1.1, 0.06, '#e8c860', si)
        fillLine([[cx - 4.2, cz], [cx + 4.2, cz]], 8.4, N + 2 + si)
      } else if (si === garefSq && S.style === 'gren') {
        // колокол Набата на площади полиса: деревянная рама с колоколом и шест со Стягом
        ch.solid.box(cx, y, cz, 3.6, 0.3, 2.2, st.stone, si)
        for (const sd of [-1.4, 1.4]) ch.solid.box(cx + sd * Math.cos(si), y + 0.3, cz + sd * Math.sin(si), 0.35, 4.2, 0.35, st.timber, si)
        ch.solid.box(cx, y + 4.5, cz, 3.4, 0.35, 0.45, st.timber, si)
        ch.solid.cyl(cx, y + 3.0, cz, 0.75, 1.4, 12, '#a8803a', 0.35)
        ch.solid.cyl(cx + 3, y, cz + 1.6, 0.1, 6, 6, st.timber)
        ch.solid.box(cx + 3.7, y + 4.9, cz + 1.6, 1.4, 0.9, 0.05, '#e8c860', si)
        fillLine([[cx - 1.8, cz], [cx + 1.8, cz]], 3.6, N + 2 + si)
      } else if (si === garefSq && S.style === 'uuna' && seedName === 'map-city-avel') {
        // Стена Ключей Авеля: длинная каменная стена с воротной аркой, на ней ряды ключей (светятся ночью),
        // перед ней шесть очагов владетелей — каменные горшки с углями и столбами дыма; посередине стол Книги Дымов
        const len = Math.max(14, Math.min(24, Math.sqrt(area) * 0.7))
        ch.solid.box(cx, y, cz, len + 2, 0.4, 5, mixHex(st.stone, '#000', 0.12), si)
        for (const sd of [-1, 1]) ch.solid.box(cx + sd * (len / 4 + 1.6), y + 0.4, cz - 1.2, len / 2 - 3.2, 4.4, 1.2, st.wall, si)
        for (const sd of [-1, 1]) ch.solid.box(cx + sd * 1.8, y + 0.4, cz - 1.2, 0.9, 6.2, 1.4, st.stone, si)
        ch.solid.box(cx, y + 6.2, cz - 1.2, 4.6, 1.0, 1.6, st.stone, si)
        ch.solid.box(cx, y + 7.2, cz - 1.2, 2.6, 0.6, 1.0, st.tower, si)
        const rk = rng(hashOf(seedName) + si + 31), keys = opts.mobile ? 40 : 110
        for (let k = 0; k < keys; k++) {
          const kx = cx + (rk() - 0.5) * (len - 1), ky = y + 1.2 + rk() * 3.0
          if (Math.abs(kx - cx) < 2.6) continue
          if (rk() < 0.35) ch.glow.box(kx, ky, cz - 0.55, 0.12, 0.34, 0.06, '#ffffff', si)
          else ch.solid.box(kx, ky, cz - 0.55, 0.12, 0.34, 0.06, '#c9a24a', si)
        }
        for (let k = 0; k < 6; k++) {
          const hx = cx - len / 2 + 1.6 + (k * (len - 3.2)) / 5, hz = cz + 2.6
          ch.solid.cyl(hx, y + 0.4, hz, 0.75, 0.9, 10, st.stone, 0.95)
          ch.glow.box(hx, y + 1.25, hz, 0.8, 0.15, 0.8, '#ffffff', si)
          if (!opts.mobile) for (let j = 0; j < 3; j++) ch.solid.cyl(hx + Math.sin(j + k) * 0.25, y + 2.0 + j * 1.1, hz, 0.45 + j * 0.12, 0.7, 7, '#d8d4cc', 0.3 + j * 0.1)
        }
        ch.solid.box(cx, y + 0.4, cz + 4.4, 2.2, 1.0, 1.2, st.timber, si)
        ch.solid.box(cx, y + 1.4, cz + 4.4, 1.6, 0.25, 1.0, '#e8dcc0', si)
        fillLine([[cx - len / 2, cz], [cx + len / 2, cz]], 6, N + 2 + si)
      } else if (si === garefSq && S.style === 'uuna') {
        // очаг владетеля на площади: каменный горшок с углями под навесом, куда в День Ворот несут дым
        ch.solid.box(cx, y, cz, 4.4, 0.35, 4.4, st.stone, si)
        ch.solid.cyl(cx, y + 0.35, cz, 1.0, 1.1, 10, mixHex(st.stone, '#000', 0.15), 0.9)
        ch.glow.box(cx, y + 1.45, cz, 1.0, 0.18, 1.0, '#ffffff', si)
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ch.solid.box(cx + dx * 1.9, y + 0.35, cz + dz * 1.9, 0.3, 3.4, 0.3, st.timber, si)
        ch.roof.cyl(cx, y + 3.75, cz, 3.0, 1.6, 4, st.roof[0], 0, false, si + Math.PI / 4)
        fillLine([[cx - 2.2, cz], [cx + 2.2, cz]], 4.4, N + 2 + si)
      } else if (si === garefSq && S.style === 'olek' && seedName === 'map-city-antsla') {
        // Арена Ясного дня Антслы: деревянный амфитеатр (ряды поднимаются наружу), песок, три шатра трупп
        // (белый Валгус, рыжий Кая, лиловый Тули), посередине — Тулакрол с красной кроной, жаровни по кругу
        const R = Math.max(8, Math.min(12, Math.sqrt(area) * 0.36)), segs = opts.mobile ? 18 : 28
        ch.solid.cyl(cx, y, cz, R + 1.4, 0.25, 32, st.stone)
        ch.solid.cyl(cx, y + 0.25, cz, R - 3.2, 0.08, 32, '#d8c8a0')
        for (let t = 0; t < 4; t++) {
          const rr = R - 2.6 + t * 1.0, hh = 0.6 + t * 0.7
          for (let k = 0; k < segs; k++) {
            const a = si + (k / segs) * 6.283
            if (k % Math.floor(segs / 3) === 0 && t < 3) continue // три прохода
            ch.solid.box(cx + Math.cos(a) * rr, y + 0.25, cz + Math.sin(a) * rr, (6.283 * rr) / segs + 0.15, hh, 1.0, t % 2 ? st.timber : mixHex(st.timber, '#fff', 0.18), a + Math.PI / 2)
          }
        }
        for (let k = 0; k < segs; k += 2) {
          const a = si + (k / segs) * 6.283
          ch.solid.box(cx + Math.cos(a) * (R + 0.9), y + 0.25, cz + Math.sin(a) * (R + 0.9), 0.3, 4.2, 0.3, st.timber, a)
        }
        const TENT = ['#f0ece0', '#d8883a', '#8a50b8']
        for (let k = 0; k < 3; k++) {
          const a = si + 0.5 + (k / 3) * 6.283, tx = cx + Math.cos(a) * (R + 2.4), tz = cz + Math.sin(a) * (R + 2.4)
          ch.solid.cyl(tx, y, tz, 1.9, 1.5, 10, TENT[k])
          ch.roof.cyl(tx, y + 1.5, tz, 2.2, 2.4, 10, TENT[k], 0)
          ch.solid.cyl(tx, y + 4.2, tz, 0.06, 1.2, 4, st.timber)
          ch.solid.box(tx, y + 4.9, tz, 0.05, 0.5, 0.8, TENT[k], a)
        }
        ch.solid.cyl(cx, y + 0.3, cz, 0.55, 3.6, 8, '#3a2418', 0.4)
        ch.solid.cyl(cx, y + 3.4, cz, 3.0, 1.6, 12, '#b8202c', 2.2)
        ch.solid.cyl(cx, y + 5.0, cz, 2.2, 1.4, 10, '#c8303a', 0.9)
        ch.solid.cyl(cx, y + 6.4, cz, 0.9, 0.8, 8, '#d84048', 0.1)
        for (let k = 0; k < 6; k++) {
          const a = si + (k / 6) * 6.283
          ch.solid.cyl(cx + Math.cos(a) * (R - 3.6), y + 0.25, cz + Math.sin(a) * (R - 3.6), 0.35, 0.9, 6, '#2a2a30')
          ch.glow.box(cx + Math.cos(a) * (R - 3.6), y + 1.15, cz + Math.sin(a) * (R - 3.6), 0.45, 0.35, 0.45, '#ffffff', a)
        }
        fillLine([[cx - R, cz], [cx + R, cz]], R * 2, N + 2 + si)
      } else if (si === garefSq && S.style === 'olek') {
        // Тулакрол на площади: каменное кольцо-скамья и дерево с вечнокрасной кроной
        ch.solid.cyl(cx, y, cz, 3.6, 0.5, 18, st.stone)
        ch.solid.cyl(cx, y + 0.5, cz, 2.9, 0.08, 18, '#5a6a3a')
        ch.solid.cyl(cx, y + 0.5, cz, 0.4, 2.8, 8, '#3a2418', 0.3)
        ch.solid.cyl(cx, y + 2.8, cz, 2.4, 1.3, 10, '#b8202c', 1.6)
        ch.solid.cyl(cx, y + 4.1, cz, 1.5, 1.1, 8, '#c8303a', 0.2)
        fillLine([[cx - 3.6, cz], [cx + 3.6, cz]], 7.2, N + 2 + si)
      } else if (si === garefSq && S.style === 'oblv') {
        // Звёздная башня Обливиума: круглая белая башня-обсерватория с раскрытым куполом и серебряной звездой, у подножия — немая звонница
        // (колокол без языка) и кольцо надгробий
        ch.solid.cyl(cx, y, cz, 4.2, 1.0, 16, mixHex(st.stone, '#000', 0.1), 4.2)
        ch.solid.cyl(cx, y + 1.0, cz, 3.4, 15, 16, st.plaster[0], 3.1)
        for (const hy of [5, 10]) ch.solid.cyl(cx, y + 1 + hy, cz, 3.45, 0.3, 16, st.stone, 3.4)
        ch.roof.cyl(cx, y + 16, cz, 3.3, 2.6, 16, st.roof[0], 1.2, false)
        ch.solid.box(cx, y + 17.2, cz, 0.9, 1.6, 3.2, st.roof[0], si)
        ch.solid.cyl(cx + 0.3, y + 18.6, cz, 0.12, 2.4, 6, '#c8c8e8')
        ch.glow.box(cx + 0.3, y + 21.2, cz, 0.9, 0.9, 0.15, '#ffffff', si + Math.PI / 4)
        for (let k = 0; k < 6; k++) { const a = si + k * 1.05; ch.glow.box(cx + Math.cos(a) * 3.15, y + 12.5, cz + Math.sin(a) * 3.15, 0.08, 0.9, 0.5, '#ffffff', a) }
        const bx = cx + 7 * Math.cos(si), bz = cz + 7 * Math.sin(si)
        for (const sd of [-1, 1]) ch.solid.box(bx + sd * 1.2 * Math.sin(si), y, bz - sd * 1.2 * Math.cos(si), 0.4, 4.4, 0.4, st.stone, si)
        ch.solid.box(bx, y + 4.4, bz, 0.6, 0.4, 3.0, st.stone, si)
        ch.solid.cyl(bx, y + 2.8, bz, 0.7, 1.4, 10, '#8a6a3a', 0.4)
        const ring = opts.mobile ? 6 : 12
        for (let k = 0; k < ring; k++) { const a = si + (k / ring) * 6.283 + 0.3, px = cx + Math.cos(a) * 10.5, pz = cz + Math.sin(a) * 10.5; ch.solid.box(px, y, pz, 0.9, 1.2, 0.25, mixHex(st.stone, '#fff', 0.2), a + Math.PI / 2) }
        fillLine([[cx, cz], [cx + 0.1, cz]], 12, N + 2 + si)
      } else if (si === garefSq && S.style === 'kaya') {
        // Большой банк Каяя: широкий мраморный зал на ступенях, колоннада по фасаду, барабан с окнами и огромный золотой купол с фонарём
        const w = 22, d = 16, h = 8
        ch.solid.box(cx, y, cz, w + 4, 0.5, d + 4, mixHex(st.stone, '#fff', 0.15), si)
        ch.solid.box(cx, y + 0.5, cz, w + 2, 0.5, d + 2, mixHex(st.stone, '#fff', 0.1), si)
        ch.solid.box(cx, y + 1.0, cz, w, h, d, st.plaster[0], si)
        ch.solid.box(cx, y + 1.0 + h, cz, w + 0.8, 0.8, d + 0.8, st.stone, si)
        const nx = Math.cos(si), nz = Math.sin(si)
        for (let k = -4; k <= 4; k++) ch.solid.cyl(cx + nx * (d / 2 + 1.2) - nz * k * 2.4, y + 1.0, cz + nz * (d / 2 + 1.2) + nx * k * 2.4, 0.45, h, 10, '#f6f0e4')
        ch.solid.box(cx + nx * (d / 2 + 1.2), y + 1.0 + h, cz + nz * (d / 2 + 1.2), 2.2, 0.8, w + 0.6, st.stone, si + Math.PI / 2)
        ch.solid.cyl(cx, y + 1.8 + h, cz, 6.0, 3.2, 20, st.plaster[1])
        for (let k = 0; k < 10; k++) { const a = si + (k / 10) * 6.283; ch.glow.box(cx + Math.cos(a) * 6.02, y + 2.8 + h, cz + Math.sin(a) * 6.02, 0.06, 1.5, 0.9, '#ffffff', a + Math.PI / 2) }
        ch.solid.cyl(cx, y + 5.0 + h, cz, 6.2, 5.8, 20, '#d8b050', 0.8)
        ch.glow.cyl(cx, y + 10.6 + h, cz, 0.9, 1.4, 8, '#ffffff', 0.9)
        ch.solid.cyl(cx, y + 12.0 + h, cz, 0.3, 1.2, 6, '#d8b050', 0.05)
        fillLine([[cx - nz * w / 2, cz + nx * w / 2], [cx + nz * w / 2, cz - nx * w / 2]], d + 4, N + 2 + si)
      } else if (si === garefSq && S.style === 'lrsv') {
        // Дом Лозы Ла Роше: белая часовня Аматерасу с колоколенкой-аркой, виноградная пергола на столбах и два бронзовых ключа на постаментах
        ch.solid.box(cx, y, cz, 6, 4.6, 9, '#f4efe4', si)
        ch.roof.cyl(cx, y + 4.6, cz, 5.6, 1.6, 4, st.roof[0], 0, false, si + Math.PI / 4)
        const nx = Math.cos(si), nz = Math.sin(si)
        const bx = cx - nz * 4.8, bz = cz + nx * 4.8
        for (const sd of [-1, 1]) ch.solid.box(bx + nx * sd * 1.2, y + 4.6, bz + nz * sd * 1.2, 0.5, 3.2, 0.5, '#f4efe4', si)
        ch.solid.box(bx, y + 7.8, bz, 3.0, 0.5, 0.8, '#f4efe4', si)
        ch.solid.cyl(bx, y + 6.4, bz, 0.5, 1.0, 8, '#8a6a3a', 0.3)
        ch.glow.box(cx + nx * 3.02, y + 1.2, cz + nz * 3.02, 0.06, 2.2, 1.4, '#ffffff', si)
        const pg = opts.mobile ? 3 : 5
        for (let k = 0; k < pg; k++) {
          const off = (k - (pg - 1) / 2) * 2.6, px = cx + nx * 7, pz = cz + nz * 7
          for (const sd of [-1, 1]) ch.solid.box(px + nx * sd * 1.6 - nz * off, y, pz + nz * sd * 1.6 + nx * off, 0.25, 2.8, 0.25, st.timber, si)
          ch.solid.box(px - nz * off, y + 2.8, pz + nx * off, 3.6, 0.35, 2.4, '#5a8a3a', si)
          ch.solid.box(px - nz * off + nx * 1.4, y + 2.3, pz + nx * off + nz * 1.4, 0.4, 0.6, 0.4, '#6a2a5a', si)
        }
        for (const sd of [-1, 1]) {
          const kx = cx - nz * sd * 6.5 + nx * 3, kz = cz + nx * sd * 6.5 + nz * 3
          ch.solid.box(kx, y, kz, 1.2, 1.2, 1.2, mixHex(st.stone, '#000', 0.1), si)
          ch.solid.cyl(kx, y + 1.2, kz, 0.15, 2.2, 6, sd < 0 ? '#c8503a' : '#c9a45c')
          ch.solid.cyl(kx, y + 3.8, kz, 0.6, 0.25, 10, sd < 0 ? '#c8503a' : '#c9a45c', 0.6)
        }
        fillLine([[cx, cz], [cx + nx * 7, cz + nz * 7]], 10, N + 2 + si)
      } else if (si === garefSq && S.style === 'reich') {
        // Пустой трон Рейха: каменный трон коменданта на ступенчатом помосте под открытым небом, вокруг — общий котёл на треноге,
        // кольцо кольев с черепами и шкурами и обломки сожжённой комендатуры; на сиденье — добыча
        ch.solid.box(cx, y, cz, 9, 0.6, 9, mixHex(st.stone, '#000', 0.2), si)
        ch.solid.box(cx, y + 0.6, cz, 6.5, 0.6, 6.5, mixHex(st.stone, '#000', 0.1), si)
        ch.solid.box(cx, y + 1.2, cz, 3.2, 1.2, 2.6, st.stone, si)
        ch.solid.box(cx - 1.2 * Math.sin(si), y + 2.4, cz + 1.2 * Math.cos(si), 3.2, 4.2, 0.7, st.stone, si)
        for (const sd of [-1, 1]) ch.solid.box(cx + sd * 1.5 * Math.cos(si), y + 2.4, cz + sd * 1.5 * Math.sin(si), 0.5, 1.4, 2.6, st.stone, si)
        ch.solid.box(cx, y + 2.4, cz, 1.2, 0.5, 0.9, '#6a3a24', si)
        const pot = [cx + 6 * Math.cos(si + 1.2), cz + 6 * Math.sin(si + 1.2)]
        ch.solid.cyl(pot[0], y + 0.4, pot[1], 1.5, 1.3, 10, '#2a2420', 1.2)
        ch.glow.cyl(pot[0], y, pot[1], 0.9, 0.4, 6, '#ffffff', 0.2)
        for (let k = 0; k < 3; k++) { const a = si + k * 2.09; ch.solid.box(pot[0] + Math.cos(a) * 1.4, y, pot[1] + Math.sin(a) * 1.4, 0.15, 2.8, 0.15, '#2a2018', a) }
        const ring = opts.mobile ? 6 : 12
        for (let k = 0; k < ring; k++) {
          const a = si + (k / ring) * 6.283, px = cx + Math.cos(a) * 10, pz = cz + Math.sin(a) * 10
          ch.solid.cyl(px, y, pz, 0.14, 3.2, 5, '#3a2a1e', 0.08)
          ch.solid.box(px, y + 3.2, pz, 0.5, 0.45, 0.5, '#d8ccb0', a)
          if (k % 3 === 0) ch.solid.box(px + 0.3, y + 1.6, pz, 0.05, 1.2, 0.9, '#7a5a3a', a)
        }
        for (let k = 0; k < 4; k++) { const a = si + 0.6 + k * 0.4; ch.solid.box(cx - Math.cos(a) * 7, y, cz - Math.sin(a) * 7, 2.2, 0.8 + (k % 2) * 1.4, 0.7, mixHex(st.stone, '#000', 0.35), a) }
        fillLine([[cx, cz], [cx + 0.1, cz]], 12, N + 2 + si)
      } else if (si === garefSq && S.style === 'krec') {
        // Терем Матерей Креццаки: пять деревянных ярусов, каждый уже предыдущего, с галереями на столбах и красной лентой-поясом;
        // наверху — шатёр с охристой маковкой; светятся окна верхнего яруса (покрывало Старшей Матери)
        const lv = 5
        for (let k = 0; k < lv; k++) {
          const w = 11 - k * 1.7, h = 3.4, by = y + k * h
          ch.solid.box(cx, by, cz, w, h - 0.3, w, k % 2 ? st.plaster[1] : st.plaster[0], si)
          ch.solid.box(cx, by + h - 0.4, cz, w + 1.6, 0.25, w + 1.6, st.timber, si)
          for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ch.solid.box(cx + dx * (w / 2 + 0.6), by, cz + dz * (w / 2 + 0.6), 0.22, h - 0.4, 0.22, st.timber, si)
          ch.solid.box(cx, by + h - 1.2, cz, w + 0.06, 0.35, w + 0.06, '#c8302a', si)
          if (k === lv - 1 || !opts.mobile) ch.glow.box(cx + w / 2 + 0.03, by + 1.2, cz, 0.06, 1.0, 1.4, '#ffffff', si)
        }
        const topY = y + lv * 3.4
        ch.roof.cyl(cx, topY, cz, 2.6, 5.2, 4, st.roof[1], 0, false, si + Math.PI / 4)
        ch.solid.cyl(cx, topY + 5.0, cz, 0.5, 0.9, 8, '#d8a040', 0.1)
        fillLine([[cx, cz], [cx + 0.1, cz]], 10, N + 2 + si)
      } else if (si === garefSq && S.style === 'mgn') {
        // Шпиль Наллы Магнолии: чёрный витой шпиль из поворачивающихся ярусов, у подножия обсидиановая чаша на ступенях, наверху лиловый огонь;
        // вокруг — кольцо белых магнолий (стволы и светлые кроны)
        ch.solid.cyl(cx, y, cz, 6.2, 0.6, 12, mixHex(st.stone, '#fff', 0.2), 6.2, true, si)
        ch.solid.cyl(cx, y + 0.6, cz, 5.0, 0.6, 12, mixHex(st.stone, '#fff', 0.1), 5.0, true, si)
        const tiers = 9
        for (let k = 0; k < tiers; k++) {
          const r0 = 2.6 * (1 - k / (tiers + 1)), h = 2.6
          ch.solid.cyl(cx, y + 1.2 + k * h, cz, r0, h, 4, '#1a1420', r0 * 0.82, true, si + k * 0.35)
        }
        const topY = y + 1.2 + tiers * 2.6
        ch.solid.cyl(cx, topY, cz, 0.5, 3.4, 6, '#1a1420', 0.05)
        ch.glow.cyl(cx, topY + 0.6, cz, 0.9, 1.4, 8, '#ffffff', 0.2)
        ch.solid.cyl(cx + 3.6 * Math.cos(si), y + 1.2, cz + 3.6 * Math.sin(si), 1.1, 0.9, 10, '#120e18', 1.4)
        ch.glow.cyl(cx + 3.6 * Math.cos(si), y + 2.05, cz + 3.6 * Math.sin(si), 1.25, 0.06, 10, '#ffffff', 1.25)
        const ring = opts.mobile ? 4 : 8
        for (let k = 0; k < ring; k++) {
          const a = si + (k / ring) * 6.283, tx = cx + Math.cos(a) * 9.5, tz = cz + Math.sin(a) * 9.5
          ch.solid.cyl(tx, y, tz, 0.25, 2.4, 5, '#4a3a30')
          ch.solid.cyl(tx, y + 2.2, tz, 1.5, 1.6, 7, k % 2 ? '#f0e4ee' : '#e0b8d8', 0.6)
        }
        fillLine([[cx, cz], [cx + 0.1, cz]], 12, N + 2 + si)
      } else if (si === garefSq && S.style === 'bolet') {
        // Пламенник Болетарии: восьмигранная башня тёмного камня с контрфорсами, наверху открытая бронзовая чаша с огнём Дагота;
        // вокруг — четыре малые жаровни на столбах (Час Очага), у подножия — плиты с именами королей
        const th = 27
        ch.solid.cyl(cx, y, cz, 5.6, 1.4, 8, mixHex(st.stone, '#000', 0.15), 5.6, true, si)
        ch.solid.cyl(cx, y + 1.2, cz, 3.8, th - 1.2, 8, st.stone, 3.0, true, si)
        for (let k = 0; k < 4; k++) {
          const a = si + k * Math.PI / 2 + Math.PI / 8, ox = Math.cos(a), oz = Math.sin(a)
          ch.solid.box(cx + ox * 3.2, y + 1.2, cz + oz * 3.2, 1.1, th * 0.55, 1.1, mixHex(st.stone, '#000', 0.08), a)
          ch.solid.box(cx + ox * 3.0, y + 1.2 + th * 0.55, cz + oz * 3.0, 0.8, 2.2, 0.8, mixHex(st.stone, '#000', 0.08), a)
          ch.glow.box(cx + ox * 2.62, y + th * 0.62, cz + oz * 2.62, 0.08, 2.4, 0.7, '#ffffff', a)
        }
        for (const hy of [8, 15, 21]) ch.solid.cyl(cx, y + hy, cz, 2.95, 0.35, 8, mixHex(st.stone, '#fff', 0.12), 2.95, true, si)
        ch.solid.cyl(cx, y + th, cz, 3.4, 0.5, 8, mixHex(st.stone, '#fff', 0.1), 3.4, true, si)
        ch.solid.cyl(cx, y + th + 0.5, cz, 2.0, 1.8, 12, '#8a5a24', 4.0)
        ch.glow.cyl(cx, y + th + 1.8, cz, 3.2, 2.6, 10, '#ffffff', 0.6)
        ch.glow.cyl(cx, y + th + 4.2, cz, 1.4, 2.8, 8, '#ffffff', 0)
        const ring = opts.mobile ? 2 : 4
        for (let k = 0; k < ring; k++) {
          const a = si + (k / ring) * 6.283 + 0.4, bx = cx + Math.cos(a) * 9, bz = cz + Math.sin(a) * 9
          ch.solid.cyl(bx, y, bz, 0.22, 3.2, 6, '#2a2420')
          ch.solid.cyl(bx, y + 3.2, bz, 0.35, 0.4, 8, '#8a5a24', 0.8)
          ch.glow.cyl(bx, y + 3.6, bz, 0.5, 0.6, 6, '#ffffff', 0)
        }
        for (let k = 0; k < 8; k++) { const a = si + (k / 8) * 6.283, px = cx + Math.cos(a) * 6.2, pz = cz + Math.sin(a) * 6.2; ch.solid.box(px, y, pz, 1.6, 0.35, 0.9, mixHex(st.stone, '#fff', 0.2), a + Math.PI / 2) }
        fillLine([[cx, cz], [cx + 0.1, cz]], 12, N + 2 + si)
      } else if (si === garefSq && S.style === 'harn') {
        // Разрядная палата Харнмарка: каменный зал со ступенчатыми щипцами, крыльцо со светом и шесть шестов со знамёнами
        // Домов перед фасадом — по ступеням Разрядной книги: чем выше Дом в книге, тем выше шест (Харн, Ройвен, Грисхольм, Зигмарк, Эшенхольм, Эльмин)
        const cols = ['#c03538', '#2a4a7a', '#5a3a2a', '#2f5a3a', '#4a4a52', '#1f5f6e']
        const len = 16, dep = 8, wallH = 5.2
        const ca = Math.cos(si), sa = Math.sin(si)
        const at = (lx: number, lz: number): [number, number] => [cx + lx * ca - lz * sa, cz + lx * sa + lz * ca]
        ch.solid.box(cx, y, cz, len + 1, 0.9, dep + 1, mixHex(st.stone, '#000', 0.1), si)
        ch.solid.box(cx, y + 0.9, cz, len, wallH, dep, st.stone, si)
        for (const k of [-5, 0, 5]) { const [rx, rz] = at(k, 0); ch.roof.cyl(rx, y + 0.9 + wallH, rz, dep * 0.6, 3.6, 4, st.roof[0], 0, false, si + Math.PI / 4) }
        // ступенчатые щипцы на торцах
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
          const [gx, gz] = at(s * (len / 2 + 0.15), 0)
          const w = dep - k * 2
          ch.solid.box(gx, y + 0.9 + wallH + k * 1.0, gz, 0.5, 1.0, w, mixHex(st.stone, '#fff', 0.08), si)
        }
        // окна и крыльцо
        for (let k = -2; k <= 2; k++) { const [wx, wz] = at(k * 3, dep / 2 + 0.05); if (!opts.mobile || k === 0) ch.glow.box(wx, y + 3.2, wz, 0.9, 1.5, 0.08, '#ffffff', si) }
        { const [dx, dz] = at(0, dep / 2 + 1.2); ch.solid.box(dx, y, dz, 4, 0.5, 2.2, mixHex(st.stone, '#000', 0.15), si); const [gx, gz] = at(0, dep / 2 + 0.06); ch.glow.box(gx, y + 0.9, gz, 2.2, 3.0, 0.1, '#ffffff', si) }
        // шесть шестов: высота по ступени книги
        for (let k = 0; k < 6; k++) {
          const [fx, fz] = at(-7.5 + k * 3, dep / 2 + 4.2)
          const hh = 9.5 - k * 1.1
          ch.solid.cyl(fx, y, fz, 0.16, hh, 6, st.timber)
          ch.solid.cyl(fx, y + hh, fz, 0.3, 0.3, 6, '#c9a24a')
          const [bx, bz] = at(-7.5 + k * 3 + 0.75, dep / 2 + 4.2)
          ch.solid.box(bx, y + hh - 1.9, bz, 1.4, 1.6, 0.08, cols[k], si)
        }
        fillLine([[cx - len / 2, cz + dep / 2 + 6], [cx + len / 2, cz + dep / 2 + 6]], 5, N + 2 + si)
      } else if (si === garefSq) {
        // Светочная башня Гарефорда: каменный ствол, дубовая галерея, фонарная клеть с Пламенем, медный шпиль
        const tw = 4.6, th = 20
        ch.solid.box(cx, y, cz, 6.2, 1.1, 6.2, mixHex(st.stone, '#000', 0.12), si)
        ch.solid.box(cx, y + 1.1, cz, tw, th - 1.1, tw, st.stone, si)
        for (const hy of [4.6, 9.2, 14.2]) ch.solid.box(cx, y + hy, cz, tw + 0.35, 0.3, tw + 0.35, mixHex(st.stone, '#fff', 0.15), si)
        for (let k = 0; k < 4; k++) {
          const a = si + k * Math.PI / 2, ox = Math.cos(a) * (tw / 2 + 0.03), oz = Math.sin(a) * (tw / 2 + 0.03)
          for (const hy of [3, 7.4, 11.8, 16.4]) ch.glow.box(cx + ox, y + hy, cz + oz, 0.7, 1.3, 0.06, '#ffffff', a + Math.PI / 2)
        }
        ch.solid.box(cx, y + th, cz, tw + 1.8, 0.35, tw + 1.8, st.timber, si)
        for (let k = 0; k < 4; k++) for (let j = -2; j <= 2; j++) {
          const a = si + k * Math.PI / 2, nx = Math.cos(a), nz = Math.sin(a), off = (tw + 1.6) / 2
          ch.solid.box(cx + nx * off - nz * j * 1.2, y + th + 0.35, cz + nz * off + nx * j * 1.2, 0.14, 1.0, 0.14, st.timber)
        }
        ch.glow.box(cx, y + th + 0.4, cz, 2.5, 2.9, 2.5, '#ffffff', si)
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ch.solid.box(cx + dx * 1.32 * Math.cos(si) - dz * 1.32 * Math.sin(si), y + th + 0.35, cz + dx * 1.32 * Math.sin(si) + dz * 1.32 * Math.cos(si), 0.22, 3.0, 0.22, '#2a2a30')
        ch.solid.box(cx, y + th + 3.3, cz, 3.3, 0.3, 3.3, '#2a2a30', si)
        ch.roof.cyl(cx, y + th + 3.6, cz, 2.6, 6.2, 4, st.tower, 0, false, si + Math.PI / 4)
        ch.solid.cyl(cx, y + th + 9.7, cz, 0.12, 1.4, 6, '#c9a24a')
        ch.solid.cyl(cx, y + th + 11.1, cz, 0.34, 0.5, 8, '#c9a24a', 0.1)
        fillLine([[cx, cz], [cx + 0.1, cz]], 8.4, N + 2 + si)
      } else if (si % 2 === 0) {
        ch.solid.cyl(cx, y, cz, 3.4, 0.8, 16, st.stone)
        ch.solid.cyl(cx, y + 0.8, cz, 3, 0.02, 16, '#3f7f96')
        ch.solid.cyl(cx, y, cz, 0.7, 2.8, 8, st.stone)
        ch.solid.cyl(cx, y + 2.8, cz, 1.5, 0.3, 10, st.stone, 1.2)
      } else {
        ch.solid.box(cx, y, cz, 3, 2.6, 3, st.stone)
        ch.solid.box(cx, y + 2.6, cz, 1, 2.4, 0.7, '#6d7a70')
        ch.solid.cyl(cx, y + 5, cz, 0.42, 0.75, 8, '#6d7a70', 0.3)
      }
      fillLine([[cx, cz], [cx + 0.1, cz]], 8.4, N + 2 + si)
    } else if (S.style === 'viking' || orcCamp) {
      // малая площадь гарда: колодец-сруб
      ch.solid.box(cx, y, cz, 2.2, 0.9, 2.2, mixHex(st.plaster[0], '#000', 0.15))
      fillLine([[cx, cz], [cx + 0.1, cz]], 3.4, N + 2 + si)
      for (const s of [-1, 1]) ch.solid.box(cx + s * 1.0, y + 0.8, cz, 0.18, 2.1, 0.18, st.timber)
      ch.solid.box(cx, y + 2.85, cz, 2.4, 0.18, 0.18, st.timber)
    } else {
      ch.solid.cyl(cx, y, cz, 1.3, 0.9, 10, st.stone)
      fillLine([[cx, cz], [cx + 0.1, cz]], 3.4, N + 2 + si)
      ch.solid.cyl(cx, y + 0.9, cz, 0.95, 0.02, 10, '#26404d')
      for (const s of [-1, 1]) ch.solid.box(cx + s * 1.1, y + 0.8, cz, 0.15, 2.1, 0.15, st.timber)
      ch.solid.cyl(cx, y + 2.9, cz, 1.8, 1, 4, mixHex(st.roof[0], '#000', 0.1), 0, false, Math.PI / 4)
    }
    const stalls = opts.battle ? 0 : Math.min(opts.mobile ? 9 : 14, Math.floor(Math.sqrt(area) / 3.2))
    if (area > 500 && detail >= 1) {
      for (let i = 0; i < 4; i++) {
        const a = si + i * Math.PI * 0.5 + 0.35, bx = cx + Math.cos(a) * 5.8, bz = cz + Math.sin(a) * 5.8
        if (pointIn([bx, bz], r) && gridAt(bx, bz) === 0) {
          // скамья: сиденье на двух ножках, сквозь неё не ходят
          const ux = -Math.sin(a), uz = Math.cos(a)
          ch.solid.box(bx, y + 0.42, bz, 2.2, 0.07, 0.42, mixHex(st.timber, '#b98a58', 0.5), a + Math.PI / 2)
          for (const e of [-0.85, 0.85]) ch.solid.box(bx + ux * e, y, bz + uz * e, 0.12, 0.42, 0.36, st.timber, a + Math.PI / 2)
          for (const e of [-0.8, 0, 0.8]) blockProp(bx + ux * e, bz + uz * e, 1.1)
        }
      }
    }
    const start = stalls3d.length
    for (const [sx,sz,dx,dz] of stallRows(r, areaOf(r))) {
      if (stalls3d.length - start >= stalls) break
      if (!pointIn([sx,sz],r) || !pointIn([sx-dx*2.35,sz-dz*2.35],r)) continue
      const ground = heightAt(sx, sz)
      if (ground < .2 || stalls3d.some(s => (s.x-sx)**2+(s.z-sz)**2 < 11)) continue
      const clear = [-1.32, 0, 1.32].every(u => [-.65, .65, 1.27].every(v => {
        const x = sx - dz*u + dx*v, z = sz + dx*u + dz*v
        return gridAt(x,z) === 0 && Math.abs(heightAt(x,z)-ground) < .36
      }))
      if (!clear || gridAt(sx-dx*2.35,sz-dz*2.35) !== 0) continue
      const facing = Math.atan2(-dx,-dz)
      stalls3d.push({ x: sx, z: sz, a: facing, y: ground, color: AWN[vendors.length % AWN.length], stock: stock[vendors.length % stock.length] })
      // Блокируем сам стол, оставляя проход по обе стороны.
      for (let u = -1.3; u <= 1.31; u += .26) for (const v of [-.42,0,.42])
        blockProp(sx-dz*u+dx*v,sz+dx*u+dz*v,.2)
      vendors.push({ x: sx+dx*1.15, z: sz+dz*1.15, a: facing })
    }
  })

  // ---------- земля у домов, посевы ----------
  const lush = !deep && !kranz && !abandoned && !orcCamp && !ugluk
  const footTufts = lush ? plots(blds.flatMap((b, i) => (removed[i] || monAt.has(i) || b.r.length < 4 ? [] : [{ r: b.r, door: doorEdges.get(i) ?? -1 }])), {
    heightAt, road: roadAt, free: (x, z) => gridAt(x, z) === 0 && roadAt(x, z) < 0.05 && heightAt(x, z) > 0.6 && !squares.some((r) => pointIn([x, z], r)), block: blockProp, solid: (x, z) => chunkAt(x, z).solid, mix: mixHex, dirt: mixHex(st.dirt, st.grass, 0.5), stone: st.pave, seed: hashOf(seedName), plain: !!opts.mobile
  }) : []
  const groundEnv = { scene, disposable, heightAt, seed: hashOf(seedName), mobile: !!opts.mobile }
  if (lush && S.style !== 'styria' && S.style !== 'ondr') crops(fields, groundEnv, (x, z) => gridAt(x, z) === 0 && roadAt(x, z) < 0.05 && heightAt(x, z) > 0.6)
  // ---------- деревья, кусты, скалы ----------
  const treeSpots: { x: number; z: number; y: number; h: number; t: number; far?: number; wide?: number }[] = []
  const cap = opts.mobile ? 600 : 2800
  const forest = env ? 0 : Math.min(1, forestCover * 2.6), orchard = Math.min(1, forestCover * 2.6)
  const paved = sampler(canvasMask((c) => {
    dists.forEach((r) => { trace(c, r); c.fill() })
    packed.forEach((r) => { trace(c, r); c.fill() })
    fields.forEach((r) => { trace(c, r); c.fill() })
    squares.forEach((r) => { trace(c, r); c.fill() })
    roads.forEach((q) => { trace(c, q.r, false); c.lineWidth = q.w + 4; c.stroke() })
    rivers.forEach((q) => { trace(c, q.r, false); c.lineWidth = q.w + 6; c.stroke() })
  }, 1, 0))
  for (const q of quayside.trees) { treeSpots.push({ x: q.x, z: q.z, y: q.y, h: 5.2 + (Math.abs(q.x * 7.3 + q.z) % 1.8), t: 0 }); blockProp(q.x, q.z, 0.5) }
  const byRoad = (x: number, z: number): boolean => country.paths.some(q => polyDist2([x, z], q.r, false) < 4)
    || country.sites.some(q => Math.hypot(x - q.x, z - q.z) < 7)
  const coniferP = S.rocky ? .72 : st.conifer
  // Ряды плодовых деревьев на каждом четвёртом поле, с просветом вдоль дороги.
  if (!deep && !kranz && (orchard > .04 || ofir || S.style === 'jaka')) for (let i = 0; i < fields.length && treeSpots.length < cap * .18; i += 4) {
    const field = fields[i]
    if (field.length < 3) continue
    const [x, z] = centerOf(field), a = Math.atan2(field[1][1] - field[0][1], field[1][0] - field[0][0])
    for (let u = -16; u <= 16; u += 8) for (let v = -8; v <= 8; v += 8) {
      const px = x + u * Math.cos(a) - v * Math.sin(a), pz = z + u * Math.sin(a) + v * Math.cos(a)
      if (!pointIn([px, pz], field) || gridAt(px, pz) !== 0 || byRoad(px, pz) || roadAt(px, pz) > .1) continue
      const y = heightAt(px, pz)
      if (y > .4) treeSpots.push({ x: px, z: pz, y, h: 4.5 + n1(px, pz) * 2, t: 0 })
    }
  }
  const treeR = R
  for (let i = 0; i < cap * 8 && treeSpots.length < cap; i++) {
    // в генераторе у каждой попытки свой жребий: передвинутый дом не пересаживает весь лес
    const R = S.pattern ? rng((hashOf(seedName) + i * 7919) >>> 0) : treeR
    const far = R() < 0.7
    const x = far ? center[0] + (R() - 0.5) * Math.min(EW, radius * 7) : R() * W
    const z = far ? center[1] + (R() - 0.5) * Math.min(EH, radius * 7) : R() * H
    if (x < x0 || z < z0 || x > x0 + EW || z > z0 + EH) continue
    const y = heightAt(x, z)
    // город на вершине: ели только на склонах под платформой
    if (kranz && kz ? (y > 42 || gridAt(x, z) !== 0 || (y > -55 && R() > 0.28)) : kranz ? Math.hypot(x - center[0], z - center[1]) < RP + 8 || y > -DROP * 0.5 || y < -DROP * 1.1 : y < 0.5 || y > (mountain ? 79 : 34) || gridAt(x, z) !== 0) continue
    const inPlan = x >= 0 && z >= 0 && x <= W && z <= H
    if (inPlan && paved(x, z) > 0.25) continue
    const d = Math.hypot(x - center[0], z - center[1]) / radius
    const clump = n1(x * .009 + 7, z * .009 + 3)
    if (!kranz && (clump < .43 || byRoad(x, z))) continue
    if (R() > forest * (0.25 + clump * 1.6) * Math.min(1.4, 0.35 + d * 0.5)) continue
    const fringe = smooth(.43, .69, clump)
    treeSpots.push({ x, z, y, h: 3 + R() * 5 + 6 * fringe, t: R() < coniferP * (.55 + .55 * fringe) ? 1 : 0 })
    // Часть того же лимита экземпляров отдаём небольшим рощам на опушке.
    if (!mtnOn || fringe < .24 || d < .85 || forest < .14) continue
    for (let j = 0; j < 9 && treeSpots.length < cap; j++) {
      const a = j * 2.4 + clump * 7, offset = 6 + 1.65 * j
      const u = x + Math.sin(a) * offset, v = z + Math.cos(a) * offset
      if (u < x0 || v < z0 || u > W + margin || v > H + margin || gridAt(u, v) !== 0 || byRoad(u, v)) continue
      if (u >= 0 && u <= W && v >= 0 && v <= H && paved(u, v) > .15) continue
      const g = heightAt(u, v)
      if (g > .55 && g < 34) treeSpots.push({ x: u, z: v, y: g, h: 6 + R() * 8 - j * .36, t: R() < coniferP ? 1 : 0 })
    }
  }
  if (mtnOn && forest > 0.02) {
    // лес не обрывается по краю земли города: редеющие рощи на предгорьях (свой генератор — город не меняется)
    let sd = (hashOf(seedName) ^ 0x51ed27) >>> 0
    const R2 = (): number => ((sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0) / 4294967296)
    const reach = SKIRT * 0.75, capS = Math.round(cap * 0.7)
    for (let i = 0, n = 0; i < capS * 10 && n < capS; i++) {
      const x = x0 - reach + R2() * (EW + reach * 2), z = z0 - reach + R2() * (EH + reach * 2)
      const dOut = Math.max(x0 - x, x - x0 - EW, z0 - z, z - z0 - EH)
      if (dOut <= 0) continue
      const clump = n1(x * 0.009 + 7, z * 0.009 + 3)
      if (R2() > forest * (0.3 + clump * 1.7) * (1 - smooth(reach * 0.15, reach, dOut))) continue
      const y = rawHeight(x, z)
      if (y < 0.6 || y > 14 + mtnW(x, z) * mAmp * 0.45) continue
      treeSpots.push({ x, z, y: y - 0.5, h: 7 + R2() * 8, t: R2() < Math.max(coniferP, mtnW(x, z) * 0.8) ? 1 : 0 })
      n++
    }
  }
  if (env) {
    // Настоящий лес: деревья стоят почти вплотную и подходят к самым домам, если на карте мира город в лесу.
    // Ближние — подробные, дальние — простые кроны, иначе видеокарта не потянет.
    const seed = hashOf(seedName) ^ 0x2f6e2b, reach = SKIRT * 0.8, need: { x: number; z: number; y: number; h: number; t: number; d: number; wide: number }[] = []
    const rock = (x: number, z: number): number => 1 - 0.75 * smooth(0.35, 0.95, peakAt(x, z))
    const dens = (x: number, z: number): number => { const f = woodAt(x, z), clump = n1(x * 0.012 + 7, z * 0.012 + 3); return (f > 0.75 ? f : Math.max(0.018, f * smooth(0.62 - f * 0.62, 0.8 - f * 0.55, clump) * 1.15)) * rock(x, z) }
    // к горизонту лес редеет, а землю под ним уже красит paintLand
    const fade = (x: number, z: number): number => { const d = Math.max(0, -x, x - W, -z, z - H) / (margin + reach); return Math.max(0.3, 1 - 1.1 * d) }
    const sow = (ax: number, az: number, bx: number, bz: number, most: number, out: boolean): void => {
      let sum = 0
      for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) { const x = ax + ((i + 0.5) / 40) * (bx - ax), z = az + ((j + 0.5) / 40) * (bz - az); if (out ? x < 0 || z < 0 || x > W || z > H : paved(x, z) < 0.25 && townAt(x, z) < 0.5) if (waterAt(x, z) < 0.3) sum += dens(x, z) * (out ? fade(x, z) : 1) }
      const step = Math.max(5.6, Math.sqrt((sum / 1600) * (bx - ax) * (bz - az) / most)), tall = Math.min(1.25, Math.max(1, step / 9))
      for (let j = 0, v0 = az; v0 < bz; v0 += step, j++) for (let i = 0, u0 = ax; u0 < bx; u0 += step, i++) {
        const R = rng(Math.imul((Math.imul(i + 911, 374761393) ^ Math.imul(j + 577, 668265263) ^ seed ^ (out ? 77 : 0)) >>> 0, 2246822519) >>> 0); R(); R()
        const x = u0 + (R() * 1.5 - 0.25) * step, z = v0 + (R() * 1.5 - 0.25) * step, inPlan = x >= 0 && z >= 0 && x <= W && z <= H
        if (inPlan === out || R() > dens(x, z) * (out ? fade(x, z) : 1)) continue
        if (inPlan && (gridAt(x, z) !== 0 || paved(x, z) > 0.2 || roadAt(x, z) > 0.04)) continue
        if (byRoad(x, z) || (out && passAt(x, z) > 0.9)) continue
        const y = x > x0 && z > z0 && x < x0 + EW && z < z0 + EH ? heightAt(x, z) : rawHeight(x, z) - 0.5
        if (y < 0.55 || y > 26 + mAmp * 0.5) continue
        const deepWood = woodAt(x, z)
        need.push({ x, z, y, h: (5.5 + R() * 5 + deepWood * 3) * tall, t: R() < Math.max(S.snow ? 0.92 : coniferP, S.rocky ? 0.3 + 0.6 * peakAt(x, z) : 0) ? 1 : 0, d: Math.hypot(x - center[0], z - center[1]), wide: step > 8.5 ? step * 1.2 : 0 })
      }
    }
    sow(0, 0, W, H, opts.mobile ? 900 : 4200, false)
    sow(x0 - reach, z0 - reach, x0 + EW + reach, z0 + EH + reach, opts.mobile ? 1500 : 8500, true)
    need.sort((a, b) => a.d - b.d)
    // где шаг велик, одно место занимает целая роща; у стен большого города — и роща, и отдельные деревья перед ней
    need.forEach(({ d: _, wide, ...q }, i) => { if (i < cap * 0.75) treeSpots.push(q); if (wide ? woodAt(q.x, q.z) > 0.3 || i >= cap * 0.75 : i >= cap * 0.75) treeSpots.push({ ...q, far: 1, wide: wide && woodAt(q.x, q.z) > 0.3 ? wide : 0 }) })
  }
  greens.forEach((r) => {
    const [cx, cz] = centerOf(r)
    const n = Math.min(14, Math.floor(Math.abs(areaOf(r)) / 90))
    for (let i = 0; i < n; i++) {
      const x = cx + (R() - 0.5) * Math.sqrt(Math.abs(areaOf(r))), z = cz + (R() - 0.5) * Math.sqrt(Math.abs(areaOf(r)))
      if (pointIn([x, z], r) && gridAt(x, z) === 0) treeSpots.push({ x, z, y: heightAt(x, z), h: 3.5 + R() * 3, t: 0 })
    }
  })
  if (ofir || S.style === 'jaka') for (const q of rivers) {
    for (let i = 1; i < q.r.length && treeSpots.length < cap; i += 2) {
      const [x, z] = q.r[i], [u, v] = q.r[i - 1]
      const a = Math.atan2(z - v, x - u)
      const off = (i % 4 === 1 ? 1 : -1) * (q.w / 2 + 5)
      const px = x - Math.sin(a) * off, pz = z + Math.cos(a) * off
      if (px < 0 || pz < 0 || px > W || pz > H || gridAt(px, pz) !== 0 || paved(px, pz) > .12) continue
      const y = heightAt(px, pz)
      if (y > .5) treeSpots.push({ x: px, z: pz, y, h: 6 + 3 * n1(px, pz), t: 0 })
    }
  }
  if (opts.battle) {
    const { path, clear } = opts.battle
    for (let i = treeSpots.length - 1; i >= 0; i--) if (path.some(([x, z]) => Math.hypot(treeSpots[i].x - x, treeSpots[i].z - z) < clear)) treeSpots.splice(i, 1)
  }
  const instanced: THREE.InstancedMesh[] = []
  const addTrees = (t: number): void => {
    const list = treeSpots.filter((q) => q.t === t && !q.far)
    if (!list.length) return
    const b = new Bucket()
    if (t === 0 && (ofir || S.style === 'jaka')) {
      // Финиковая пальма: изогнутый ствол в рубцах от старых листьев, перистые листья дугой, внизу сухая юбка и гроздья
      const bend = (y: number): number => 0.05 * y * y, rings = opts.mobile ? 5 : 10
      for (let i = 0; i < rings; i++) { const y = (0.83 * i) / rings, r = 0.034 - 0.012 * (i / rings) + (i ? 0 : 0.012); b.cyl(bend(y), y, 0, r * 0.86, 0.83 / rings, 7, i % 2 ? '#8d7253' : '#7c6246', r * 1.14, false) }
      const leaf = (a: number, len: number, rise: number, drop: number, col: string, tip: string): void => {
        const dx = Math.cos(a), dz = Math.sin(a), n = opts.mobile ? 5 : 9, bx = bend(0.83)
        const P = (k: number): V3 => [bx + dx * len * k * (1 - 0.18 * k), 0.83 + rise * Math.sin(k * 1.9) - drop * k * k, dz * len * k * (1 - 0.18 * k)]
        for (let i = 0; i < n; i++) {
          const k0 = i / n, k1 = (i + 1) / n, A = P(k0), B = P(k1), w = 0.006 * (1 - k0) + 0.0015
          b.quad([A[0] - dz * w, A[1], A[2] + dx * w], [A[0] + dz * w, A[1], A[2] - dx * w], [B[0] + dz * w * 0.8, B[1], B[2] - dx * w * 0.8], [B[0] - dz * w * 0.8, B[1], B[2] + dx * w * 0.8], '#a8a160')
          if (!i) continue
          // перья по обе стороны жилы, к концу короче, свисают
          const s = 0.135 * Math.sin(Math.min(1, k0 * 1.5 + 0.18) * 1.571) * (1 - 0.62 * k0 * k0), m: V3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]
          for (const q of [-1, 1]) for (const [o, t] of [[A, m], [m, B]] as [V3, V3][]) b.tri(o, t, [t[0] + dx * s * 0.62 - dz * q * s, t[1] - s * 0.42, t[2] + dz * s * 0.62 + dx * q * s], k0 > 0.55 ? tip : col)
        }
      }
      const crown = opts.mobile ? 9 : 17
      for (let i = 0; i < crown; i++) { const u = i / crown, a = i * 2.39996; leaf(a, 0.4 + 0.06 * Math.sin(i * 3.1), 0.27 * (1 - u) + 0.05, 0.12 + 0.3 * u, i % 3 ? '#6c8a3c' : '#7c9a46', i % 2 ? '#93a856' : '#86a04c') }
      for (let i = 0; i < 5; i++) leaf(i * 1.31 + 0.4, 0.22, 0.01, 0.34, '#a58a55', '#b89c64')
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.7; b.cyl(bend(0.8) + Math.cos(a) * 0.055, 0.72, Math.sin(a) * 0.055, 0.008, 0.07, 6, '#b8742c', 0.022) }
    }
    const geo = b.geometry()!
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
    const m = new THREE.InstancedMesh(geo, mat, list.length)
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), col = new THREE.Color()
    const greensOf = S.style === 'styria' || S.style === 'ondr' ? ['#30442a', '#3d5232', '#263a24'] : S.style === 'dctm' || S.style === 'nall' || S.style === 'orda' ? ['#7a7a42', '#6e7238', '#8a8648'] : S.style === 'etow' || S.style === 'pirt' || S.style === 'noks' ? ['#427e38', '#528e40', '#366c32'] : S.style === 'south' || S.style === 'she' || S.style === 'vuf' || S.style === 'tos' || S.style === 'jaka' ? ['#6a8440', '#7c8f45', '#5d7a3a'] : ['#4f8038', '#5f9040', '#3f7234', '#6f9a44']
    list.forEach((q, i) => {
      const w = q.h * (t ? 0.8 + R() * 0.3 : 0.85 + R() * 0.45)
      Q.setFromAxisAngle(UP, R() * 6.28)
      M.compose(new THREE.Vector3(q.x, q.y - 0.1, q.z), Q, new THREE.Vector3(w, q.h, w))
      m.setMatrixAt(i, M)
      m.setColorAt(i, col.set(t ? mixHex(greensOf[i % greensOf.length], '#1f3a2a', 0.4) : mixHex(['#ffffff', '#f3edd2', '#e6f0d8'][i % 3], greensOf[i % greensOf.length], 0.12)))
    })
    m.castShadow = true
    m.receiveShadow = true
    scene.add(m)
    instanced.push(m)
    disposable.push(geo, mat)
  }
  const palms = ofir || S.style === 'jaka'
  if (palms && !S.pattern) addTrees(0)
  const leafy = S.style === 'styria' || S.style === 'ondr' ? ['#4a6238', '#3d5232', '#52663a'] : S.style === 'dctm' || S.style === 'nall' || S.style === 'orda' ? ['#96964c', '#8a8c42', '#a39c50'] : S.style === 'south' || S.style === 'she' || S.style === 'vuf' || S.style === 'tos' ? ['#7f9a48', '#93a64e', '#6f8c42'] : ['#6d9c40', '#82aa48', '#588c42', '#95b04c']
  const reeds: { x: number; z: number; y: number }[] = [], tufts: { x: number; z: number; y: number }[] = [], bushes: { x: number; z: number; y: number; s: number }[] = []
  if (!deep && !kranz && !abandoned) {
    const RB = rng(hashOf(seedName) + 909), open = (x: number, z: number): number => x > 0 && z > 0 && x < W && z < H && gridAt(x, z) === 0 && paved(x, z) < 0.12 && !byRoad(x, z) ? heightAt(x, z) : -1
    // трава гуще там, где по ней ходят глазами: вдоль дорог, у стен и вокруг слободы
    for (let i = 0; i < (opts.mobile ? 0 : 60000) && tufts.length < 15000; i++) {
      const near = i % 2 && roads.length, q = near ? roads[Math.floor(RB() * roads.length)] : null
      let x = RB() * W, z = RB() * H
      if (q) { const p = q.r[Math.floor(RB() * q.r.length)], a = RB() * 6.283, d = q.w / 2 + 2 + RB() * RB() * 34; x = p[0] + Math.cos(a) * d; z = p[1] + Math.sin(a) * d }
      const y = open(x, z)
      if (y > 0.6 && y < 60 && n1(x * 0.03 + 11, z * 0.03) > 0.36) tufts.push({ x, z, y })
    }
    for (let i = 0; i < 5000 && bushes.length < (S.snow ? 0 : opts.mobile ? 120 : 620); i++) {
      const x = RB() * W, z = RB() * H, s = 0.9 + RB() * 1.7, y = open(x, z)
      if (y > 0.6 && y < 70 && n1(x * .009 + 7, z * .009 + 3) > 0.4) bushes.push({ x, z, y, s })
    }
    // внутри стен: трава у заборов, кусты и по дереву на двор
    for (let i = 0; i < (yards ? (opts.mobile ? 1500 : 9000) : 0); i++) {
      const x = RB() * W, z = RB() * H, size = RB()
      if (!isYard(x, z)) continue
      const y = heightAt(x, z)
      if (i % 9 === 0 && [-3, 3].every((e) => gridAt(x + e, z) === 0 && gridAt(x, z + e) === 0)) { treeSpots.push({ x, z, y, h: 3.8 + size * 3.4, t: 0 }); blockProp(x, z, 0.5) }
      else if (i % 5 === 0) bushes.push({ x, z, y, s: 0.6 + size * 0.8 })
      else tufts.push({ x, z, y })
    }
    for (const q of footTufts) if (tufts.length < 26000) tufts.push(q)
    // берег: валуны кучками, камыш в заводях; у дорог мелкий камень
    const stones: { x: number; y: number; z: number; s: number; wet: boolean }[] = [], far = Math.min(margin * 0.5, 260)
    const shore = (x: number, z: number): void => {
      if (x < -far || z < -far || x > W + far || z > H + far) return
      const y = heightAt(x, z)
      if (y > 0.75 || y < -0.75 || Math.abs(quayAt(x, z)) < 14 || farRoad(x, z) > 0.04) return
      const g = gridAt(x, z), c = n1(x * 0.045 + 4, z * 0.045 + 8)
      if (g !== 0 && g !== -3) return
      if (c > 0.44) { if (stones.length < (opts.mobile ? 500 : 2600) && RB() < (c - 0.36) * 2.6) stones.push({ x, y, z, s: 0.13 + RB() * RB() * RB() * (c > 0.53 ? 2.2 : 0.9), wet: y < 0.12 }) }
      else if (c < 0.4 && y > -0.5 && y < 0.4 && reeds.length < (opts.mobile ? 500 : 3600)) reeds.push({ x, z, y })
    }
    // вдоль кромки: каждый метр русла и озёрного берега несколько проб поперёк
    if (hasWater) for (const [line, half, closed] of [...rivers.map((q) => [q.r, q.w / 2, false] as const), ...waters.map((r) => [r, 0, true] as const)]) for (let i = 0; i < line.length - (closed ? 0 : 1); i++) {
      const p = line[i], q = line[(i + 1) % line.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]
      for (let d = 0; d < l; d += opts.mobile ? 1.5 : 0.55) for (const side of closed ? [1] : [-1, 1]) for (let t = 0; t < 2; t++) {
        const o = side * half + (RB() - 0.5) * 7, a = d + RB()
        shore(p[0] + u[0] * a - u[1] * o, p[1] + u[1] * a + u[0] * o)
      }
    }
    for (let i = 0; i < (opts.mobile ? 300 : 2200) && roads.length; i++) {
      const q = roads[Math.floor(RB() * roads.length)], p = q.r[Math.floor(RB() * q.r.length)], a = RB() * 6.283, d = q.w / 2 + RB() * 5, x = p[0] + Math.cos(a) * d, z = p[1] + Math.sin(a) * d, y = open(x, z)
      if (y > 0.65 && roadAt(x, z) < 0.05) stones.push({ x, y, z, s: 0.07 + RB() * RB() * 0.42, wet: false })
    }
    boulders(stones, groundEnv, st.stone)
    // кусты и яблони за домами: во дворах тоже зелено
    greens.forEach((r) => { const [cx, cz] = centerOf(r); for (let i = 0; i < 3; i++) { const x = cx + (RB() - 0.5) * 7, z = cz + (RB() - 0.5) * 7; if (pointIn([x, z], r) && gridAt(x, z) === 0) bushes.push({ x, z, y: heightAt(x, z), s: 0.7 + RB() * 0.7 }) } })
  }
  const fieldAt = sampler(canvasMask((c) => fields.forEach((r) => { trace(c, r); c.fill() }), 0, 0))
  treeSpots.push(...wonderOut.trees)
  if (palms && S.pattern) addTrees(0) // вместе с дворовыми: их добавляют последними
  bushes.push(...wonderOut.bushes)
  const plants = greenery({ scene, giants: wonderOut.giants, trees: treeSpots.filter((q) => !q.far && (!palms || q.t)), far: treeSpots.filter((q) => q.far), greens: leafy, mobile: !!opts.mobile, seed: hashOf(seedName) + 4, disposable, tufts: lush ? [] : tufts, bushes, reeds, grass: st.grass })
  const turfAt = (x: number, z: number): number => {
    const inside = x > 1 && z > 1 && x < W - 1 && z < H - 1
    if (inside ? gridAt(x, z) !== 0 || fieldAt(x, z) > 0.3 || (packed.length > 0 && !isYard(x, z) && packed.some((r) => pointIn([x, z], r))) : farRoad(x, z) > 0.3) return -1
    const y = heightAt(x, z)
    return y > 0.62 && y < 70 ? y : -1
  }
  const lawn = lush && !S.snow ? meadow({ scene, disposable, mobile: !!opts.mobile, wind: plants.wind, soil: groundTex, origin: [-margin, -margin], extent: [EW, EH], grain, at: turfAt, height: heightAt }) : null
  if (S.rocky || S.hills) {
    const b = chunkAt(center[0], center[1]).solid
    for (let i = 0; i < (S.snow ? 14 : S.rocky ? 160 : 50); i++) {
      const x = R() * W, z = R() * H
      if (gridAt(x, z) !== 0 || paved(x, z) > 0.2) continue
      const s = (S.snow ? 1.6 : 0.6) + R() * 2.2
      b.cyl(x, heightAt(x, z) - 0.2, z, s, s * 1.1, 5, '#8a8678', s * 0.35, true, R() * 3)
    }
  }

  // Россыпи у подножия обрывов. Камни сидят в скале даже на крутом склоне.
  if (mountain) {
    const random = rng(hashOf(seedName) + 171)
    for (let i = 0; i < (S.snow ? 24 : opts.mobile ? 110 : 300); i++) {
      const px = random() * W, pz = random() * H
      const drop = Math.hypot(heightAt(px + 4, pz) - heightAt(px - 4, pz), heightAt(px, pz + 4) - heightAt(px, pz - 4))
      if (drop < 3 || drop > 13) continue
      for (let j = 0; j < 6; j++) {
        const x = px + random() * 12 - 6, z = pz + random() * 12 - 6
        const y = heightAt(x, z), size = .32 + random() ** 2 * 1.8
        if (y < 1 || y > 105 || gridAt(x, z) || paved(x, z) > .05) continue
        solidAt(x, z).cyl(x, y - size, z, size, size * 1.7, 5, j % 2 ? '#847b6d' : '#686560', size * .5, true, random() * 3)
      }
    }
  }

  // фонари вдоль дорог и на площадях: столб и огонёк, ночью — мягкое свечение
  const lamp = (x: number, z: number, y = heightAt(x, z)): void => {
    if (gridAt(x, z) !== 0 || (S.pattern && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => gridAt(x + a * 0.9, z + b * 0.9) > 0))) return
    // за стеной фонарщик не ходит
    if (packed.length && !packed.some((r) => pointIn([x, z], r))) return
    const ch = chunkAt(x, z)
    ch.solid.box(x, y, z, 0.13, 3.1, 0.13, '#2a2420')
    ch.solid.box(x, y + 3.1, z, 0.34, 0.08, 0.34, '#2a2420')
    ch.glow.box(x, y + 2.7, z, 0.26, 0.4, 0.26, '#ffffff')
    lamps.push({ x, y, z, a: 0 })
    glows.push(x, y + 2.9, z)
    blockProp(x, z, 0.4)
  }
  const LAMP_STEP = S.style === 'styria' || orcCamp ? 68 : 34
  const noStreetLamps = abandoned || S.style === 'veka' && /^(?:map-city-)?(?:holtsshtein|vedenberg)$/.test(seedName)
  if (!noStreetLamps) {
    if (detail >= 1) for (const q of roads) {
      let run = 0
      for (let s = 1; s < q.r.length; s++) {
        const a = q.r[s - 1], b = q.r[s], l = Math.hypot(b[0] - a[0], b[1] - a[1])
        for (let t = LAMP_STEP - run; t < l; t += LAMP_STEP) {
          const x = a[0] + ((b[0] - a[0]) * t) / l, z = a[1] + ((b[1] - a[1]) * t) / l
          if (Math.hypot(x - center[0], z - center[1]) > radius * 1.25 || glows.length > 540) continue
          const off = q.w / 2 + 1.2
          lamp(x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off)
        }
        run = (run + l) % LAMP_STEP
      }
    }
    quayside.lamps.forEach((q, i) => { if (detail || i % 2) lamp(q.x, q.z, q.y) })
    // вдоль главных улиц города
    if (detail >= 1 && streets && N >= 40) {
      const T = streets, stepCells = Math.max(6, Math.round(LAMP_STEP / T.cell))
      let count = 0
      for (let q = 0; q < T.traffic.length && glows.length < 900; q++) {
        if (!T.main[q] || !T.traffic[q] || T.parent[q] < 0) continue
        if (((q % T.gw) + ((q / T.gw) | 0)) % stepCells !== 0 || count++ % 2) continue
        const w = T.parent[q], dx = T.sp[w * 2] - T.sp[q * 2], dz = T.sp[w * 2 + 1] - T.sp[q * 2 + 1], l = Math.hypot(dx, dz) || 1
        const sd = q % 2 ? 1 : -1
        lamp(T.sp[q * 2] - (dz / l) * 3 * sd, T.sp[q * 2 + 1] + (dx / l) * 3 * sd)
      }
    }
    squares.forEach((r) => r.forEach((p, i) => { if (i % 2 === 0) lamp(p[0] + (centerOf(r)[0] - p[0]) * 0.08, p[1] + (centerOf(r)[1] - p[1]) * 0.08) }))
  }
  mod?.buildCountryFeatures(customCtx)
  climbs.push(...extraClimbs)
  const dot = softDot()
  const glowGeo = new THREE.BufferGeometry()
  glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glows, 3))
  const glowPts = new THREE.PointsMaterial({ map: dot, color: '#ffb864', size: 5.5, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false })
  scene.add(new THREE.Points(glowGeo, glowPts))
  disposable.push(dot, glowGeo, glowPts)
  // Отражённое солнце видно издалека, но оно не зажигается ночью вместе с фонарями.
  let glintMat: THREE.PointsMaterial | undefined
  if (sunGlints.length) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(sunGlints, 3))
    glintMat = new THREE.PointsMaterial({ map: dot, color: '#ffac62', size: 14, sizeAttenuation: false, transparent: true,
      opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    scene.add(new THREE.Points(geo, glintMat))
    disposable.push(geo, glintMat)
  }

  // сборка кусков в меши
  for (const ch of chunks.values()) {
    for (const m of makeMeshes(ch)) disposable.push(m.geometry)
    ch.solid.p = ch.solid.c = ch.solid.f = ch.solid.t = ch.roof.p = ch.roof.c = ch.roof.uv = ch.roof.f = ch.roof.t = ch.glow.p = ch.glow.c = []
  }

  // ---------- вода ----------
  const weather = climate(S.style, S.country || opts.state)
  const weatherRandom = rng(hashOf(seedName) + 744)
  const cloudsTex = cloudMap(weatherRandom)
  disposable.push(cloudsTex)
  const atmosphere = { uClouds: { value: cloudsTex }, uTime: { value: 0 }, uCover: { value: 0 }, uCloudTint: { value: new THREE.Color() } }
  const rain = precipitation(scene, opts.mobile, weatherRandom, disposable)
  let currentWeather: Weather = 'clear'
  const waterUni = { ...atmosphere, uT: { value: 0 }, uDeep: { value: new THREE.Color('#235872') }, uSky: { value: new THREE.Color('#9fc8d8') }, uFog: { value: new THREE.Color() }, uNear: { value: 1 }, uFar: { value: 2 }, uDay: { value: 1 }, uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() } }
  if (hasWater) {
    // Глубина у берега из той же сетки, по которой ходит игрок. По одному байту на узел.
    const shore = new THREE.DataTexture(Uint8Array.from(hgrid, y => Math.round(Math.max(0, Math.min(255, 96 - 32 * y)))), GN + 1, GM + 1, THREE.RedFormat)
    shore.minFilter = shore.magFilter = THREE.LinearFilter
    shore.needsUpdate = true
    disposable.push(shore)
    const geo = new THREE.PlaneGeometry(Math.max(EW * 1.5, EW + SKIRT * 2.1), Math.max(EH * 1.5, EH + SKIRT * 2.1))
    geo.rotateX(-Math.PI / 2)
    geo.translate(W / 2, 0, H / 2)
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...waterUni, uDepth: { value: shore }, uFine: { value: fine }, uDomain: { value: new THREE.Vector4(x0, z0, EW, EH) } },
      transparent: true,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uT,uNear,uFar,uDay; uniform vec3 uDeep,uSky,uFog,uSunDir; varying vec3 vW;
        uniform sampler2D uDepth; uniform bool uFine;
        uniform vec4 uDomain;
        ${cloudShader}
        void main(){
          vec3 v = normalize(cameraPosition - vW); float d = length(cameraPosition - vW);
          float w1 = sin(vW.x*0.32+uT*1.05)*cos(vW.z*0.28-uT*0.75);
          float w2 = sin((vW.x+vW.z)*0.75+uT*1.45)+0.55*cos((vW.x*0.9-vW.z*1.2)-uT*1.85);
          float w3 = sin(vW.x*2.4+uT*2.2)*sin(vW.z*2.1-uT*1.9);
          float a = w1*0.9 + w2*0.65 + w3*0.35;
          vec3 n = normalize(vec3(cos(vW.x*0.32+uT*1.05)*0.055 + cos((vW.x+vW.z)*0.75+uT*1.45)*0.035, 1.0, sin(vW.z*0.28-uT*0.75)*0.055 + sin((vW.x*0.9-vW.z*1.2)-uT*1.85)*0.035));
          float fres = pow(1.0-max(dot(v,n),0.0),3.2);
          float near = exp(-d/340.0);
          vec3 shallow = mix(uDeep, vec3(0.24, 0.56, 0.62), 0.32);
          vec3 base = mix(uDeep, shallow, 0.35 + 0.25*sin(vW.x*0.04+vW.z*0.03));
          vec3 ray = reflect(-v,n);
          vec3 skyLight = cloudLayer(ray,mix(uFog,uSky,smoothstep(0.,0.6,ray.y)));
          vec3 c = mix(base, skyLight, clamp(0.12 + fres*0.84 + a*0.04*near, 0.0, 1.0));
          vec2 uv = (vW.xz - uDomain.xy) / uDomain.zw;
          vec2 sz = vec2(textureSize(uDepth,0));
          if (uFine) {
            vec2 size = uDomain.zw + 2. * uDomain.xy;
            vec2 p = clamp(vW.xz,vec2(0.),size);
            vec2 e = (p-vW.xz)/uDomain.xy;
            uv = (${PAD}. + p/size*(sz-${PAD * 2 + 1}.) + ${PAD}.*sign(e)*pow(abs(e),vec2(${(1 / EASE).toFixed(5)})))/(sz-1.);
          }
          float depth = (texture2D(uDepth,(uv*(sz-1.)+.5)/sz).r * 255. - 96.) / 32.;
          float edge = 1. - smoothstep(.02, .86, depth + .19*a);
          float froth = smoothstep(.35, .9, edge + .22*w3 + .11*w2);
          c = mix(c, vec3(.78,.93,.91), froth * (.11+.57*uDay) * (1.-smoothstep(220.,730.,d)));
          vec3 h = normalize(uSunDir + v);
          float spec = pow(max(dot(n, h), 0.0), 72.0) * uDay * 0.85 * near;
          c += vec3(1.0, 0.96, 0.88) * (spec + smoothstep(1.35, 1.85, a)*0.12*uDay*near);
          float fg = clamp((d-uNear)/(uFar-uNear),0.0,1.0);
          gl_FragColor = vec4(mix(c,uFog,fg), mix(0.91,1.0,fg));
          #include <colorspace_fragment>
        }`
    })
    const m = new THREE.Mesh(geo, mat)
    m.renderOrder = 2
    scene.add(m)
    disposable.push(geo, mat)
    // лодки у берега
    const b = new Bucket()
    if (!(ofir && port) && S.style !== 'cray' && S.lots !== 'piles') moorBoats(b, planks, heightAt, gridAt)
    // Доу швартуются к внешним концам молов: положение берём из плана гавани.
    if (ofir && port) for (const { r, w } of planks) {
      if (r.length !== 2 || w > 6) continue
      const [a, end] = r
      const dx = end[0] - a[0], dz = end[1] - a[1]
      const length = Math.hypot(dx, dz)
      if (length < 16) continue
      const ux = dx / length, uz = dz / length
      const x = end[0] - ux * 6 - uz * (w / 2 + 2.8)
      const z = end[1] - uz * 6 + ux * (w / 2 + 2.8)
      if ([0, -4, 4].some(d => heightAt(x + ux * d, z + uz * d) >= -0.5)) continue
      const at = (d: number, y: number): V3 => [x + ux * d, y, z + uz * d]
      const rot = Math.atan2(uz, ux)
      b.box(x, 0.03, z, 7.6, 0.8, 2.45, '#62422c', rot)
      b.box(x, 0.79, z, 6.7, 0.15, 2.12, '#a27950', rot)
      b.box(x, 0.82, z, 0.16, 5.2, 0.16, '#64442e')
      const lead = at(-3.2, 2.2), top = at(0.7, 6.25), trail = at(2.85, 1.75)
      b.tri(lead, top, trail, '#f4e3ba')
      b.tri(trail, top, lead, '#ead7ab')
    }
    const bg = b.geometry()
    if (bg) { const bm = new THREE.Mesh(bg, solidMat); bm.castShadow = true; scene.add(bm); disposable.push(bg) }

    // ---------- Крайдонианская Лига: флот у причалов, свайные кварталы над водой, маяк на молу ----------
    if (S.style === 'cray' || S.lots === 'piles') {
      const nr = rng(hashOf(seedName) + 4242)
      const hull = new Bucket(), sails = new Bucket(), pile = new Bucket(), stilt = new Bucket(), roofs = new Bucket(), lit = new Bucket()
      const isW = (x: number, z: number): boolean => heightAt(x, z) < -0.9
      // ближайшая суша: расстояние и направление к ней
      const toLand = (x: number, z: number): { d: number; a: number } | null => {
        let best: { d: number; a: number } | null = null
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2
          for (let d = 4; d <= 70; d += 4) if (heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d) > 0.3) { if (!best || d < best.d) best = { d, a }; break }
        }
        return best
      }
      const spots: { x: number; z: number; d: number; a: number }[] = []
      // обход сеткой: вода, рядом с которой (до 56 м) есть суша
      const step = opts.mobile ? 12 : 8
      scan: for (let x = -30; x < W + 30; x += step) for (let z = -30; z < H + 30; z += step) {
        if (!isW(x, z)) continue
        let near = false
        for (let k = 0; k < 8 && !near; k++) for (const dd of [10, 24, 40, 56]) if (heightAt(x + Math.cos(k * 0.785) * dd, z + Math.sin(k * 0.785) * dd) > 0.3) { near = true; break }
        if (!near) continue
        const l = toLand(x + (nr() - 0.5) * step, z + (nr() - 0.5) * step)
        if (l) spots.push({ x, z, ...l })
        if (spots.length > 4000) break scan
      }
      // корабль: корпус с полубаком и ютом, золотой планширь, орудийные порты, мачты с парусами и флагом Лиги
      const mk = (x: number, z: number, rot: number, len: number): void => {
        const wd = len * 0.24, hc = ['#4a3220', '#32281f', '#5a3e28'][Math.floor(nr() * 3)]
        const fx = Math.cos(rot), fz = Math.sin(rot)
        const P = (u: number): [number, number] => [x + fx * u, z + fz * u]
        hull.box(x, -0.7, z, len * 0.76, 2.4, wd, hc, rot)
        const [bx, bz] = P(len * 0.4)
        hull.box(bx, -0.4, bz, len * 0.26, 2.0, wd * 0.55, hc, rot)
        const [sx, sz] = P(-len * 0.36)
        hull.box(sx, 1.6, sz, len * 0.26, 1.8, wd * 0.95, mixHex(hc, '#7a5a38', 0.35), rot)
        hull.box(x, 1.6, z, len * 0.76, 0.18, wd * 1.02, '#c9a24a', rot)
        for (let k = -2; k <= 2; k++) {
          const [gx, gz] = P(k * len * 0.12)
          hull.box(gx - fz * (wd / 2 + 0.05), 0.4, gz + fx * (wd / 2 + 0.05), 0.9, 0.7, 0.12, '#17120e', rot)
          hull.box(gx + fz * (wd / 2 + 0.05), 0.4, gz - fx * (wd / 2 + 0.05), 0.9, 0.7, 0.12, '#17120e', rot)
        }
        const masts = len > 26 ? 3 : 2
        for (let m = 0; m < masts; m++) {
          const [mx, mz] = P((m - (masts - 1) / 2) * len * 0.26)
          const mh = len * (m === 1 && masts === 3 ? 0.62 : 0.5)
          pile.box(mx, 1.8, mz, 0.45, mh, 0.45, '#3a2a1e')
          for (let yv = 0; yv < 2; yv++) sails.box(mx, 3.4 + yv * mh * 0.42, mz, 0.16, mh * 0.36, wd * 1.5 - yv * 1.2, '#efe6d0', rot)
          if (m === 0) sails.box(mx + fx * 0.2, 1.8 + mh, mz + fz * 0.2, 0.08, 0.9, 1.7, '#2a3f8a', rot)
        }
      }
      // корабли стоят вдоль берега
      const placed: { x: number; z: number }[] = []
      const nShips = S.style === 'cray' ? Math.min(24, 5 + Math.floor(radius / 18)) : 0
      const shipSpots = spots.filter((p) => p.d >= 16 && p.d <= 56).sort(() => nr() - 0.5)
      for (const p of shipSpots) {
        if (placed.length >= nShips) break
        if (placed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 28)) continue
        placed.push(p)
        mk(p.x, p.z, p.a + Math.PI / 2, 18 + nr() * 14)
      }
      // свайные кварталы: дома на помосте над самой водой, мостки к берегу
      const stiltSpots = spots.filter((p) => p.d >= 5 && p.d <= 14).sort(() => nr() - 0.5)
      const used: { x: number; z: number }[] = []
      const nStilt = Math.min(48, 8 + Math.floor(radius / 8))
      for (const p of stiltSpots) {
        if (used.length >= nStilt) break
        if (used.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 11)) continue
        if (gridAt(p.x, p.z) > 0) continue
        used.push(p)
        const w = 6 + nr() * 3, d = 5 + nr() * 2.5, rot = p.a
        stilt.box(p.x, DECK - 0.25, p.z, w + 2, 0.3, d + 2, '#6b4f33', rot)
        for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const lxp = p.x + Math.cos(rot) * ox * (w / 2 + 0.6) - Math.sin(rot) * oz * (d / 2 + 0.6)
          const lzp = p.z + Math.sin(rot) * ox * (w / 2 + 0.6) + Math.cos(rot) * oz * (d / 2 + 0.6)
          pile.box(lxp, -3, lzp, 0.4, DECK + 3.2, 0.4, '#4a3522')
        }
        stilt.box(p.x, DECK + 0.05, p.z, w, 2.8, d, ['#efe9d8', '#e4ddc8', '#d8d2bc', '#c8d6e0'][Math.floor(nr() * 4)], rot)
        roofs.cyl(p.x, DECK + 2.85, p.z, Math.max(w, d) * 0.72, 2.0, 4, ['#2f4a78', '#3a5a8a', '#27405f'][Math.floor(nr() * 3)], 0, false, rot + Math.PI / 4)
        lit.box(p.x + Math.cos(rot) * (w / 2 + 0.05), DECK + 1.3, p.z + Math.sin(rot) * (w / 2 + 0.05), 0.12, 0.8, 0.9, '#ffffff', rot)
        stilt.box(p.x + Math.cos(p.a) * p.d * 0.5, DECK - 0.2, p.z + Math.sin(p.a) * p.d * 0.5, p.d + 1.5, 0.2, 1.6, '#6b4f33', p.a)
      }
      // маяк на молу — на самой дальней от города кромке воды
      const lh = spots.filter((p) => p.d >= 12 && p.d <= 30).sort((a, b) => Math.hypot(b.x - center[0], b.z - center[1]) - Math.hypot(a.x - center[0], a.z - center[1]))[0]
      if (lh && S.style === 'cray') {
        stilt.box(lh.x + Math.cos(lh.a) * (lh.d / 2), 0.1, lh.z + Math.sin(lh.a) * (lh.d / 2), lh.d + 4, 1.4, 4.2, '#9a968a', lh.a)
        stilt.box(lh.x, -2, lh.z, 8, 3.4, 8, '#8a867a')
        roofs.cyl(lh.x, 1.3, lh.z, 3.4, 9, 8, '#f0eada', 2.6, true)
        roofs.cyl(lh.x, 10.3, lh.z, 2.7, 4, 8, '#2f4a78', 2.7, true)
        roofs.cyl(lh.x, 14.3, lh.z, 2.9, 0.6, 8, '#3a3a42', 2.9, true)
        lit.cyl(lh.x, 14.9, lh.z, 1.5, 2.4, 8, '#ffffff', 1.5, true)
        roofs.cyl(lh.x, 17.3, lh.z, 2.1, 2.6, 8, '#27405f', 0, false)
      }
      for (const [bk, m] of [[hull, solidMat], [sails, solidMat], [pile, solidMat], [stilt, solidMat], [roofs, roofMat], [lit, glowMat]] as [Bucket, THREE.Material][]) {
        const g = bk.geometry()
        if (!g) continue
        const mesh = new THREE.Mesh(g, m)
        mesh.castShadow = m !== glowMat
        mesh.receiveShadow = m !== glowMat
        scene.add(mesh)
        disposable.push(g)
      }
    }
  }

  // ---------- небо, солнце, звёзды, облака ----------
  const skyUni = { ...atmosphere, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSunK: { value: 1 } }
  const skyGeo = new THREE.SphereGeometry(1, 24, 16)
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUni,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position*10.0,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uTop,uHor,uSun,uSunCol; uniform float uSunK; varying vec3 vD; ${cloudShader}
      void main(){
        vec3 d = normalize(vD);
        vec3 c = mix(uHor, uTop, pow(clamp(d.y*1.35,0.0,1.0),0.62));
        float s = max(dot(d,uSun),0.0);
        c += uSunCol*(pow(s,420.0)*1.4 + pow(s,9.0)*0.2)*uSunK;
        if (uCover >= 0.) c = cloudLayer(d,c);
        gl_FragColor = vec4(c,1.0);
        #include <colorspace_fragment>
      }`
  })
  const sky = new THREE.Mesh(skyGeo, skyMat)
  sky.renderOrder = -10
  sky.frustumCulled = false
  scene.add(sky)
  disposable.push(skyGeo, skyMat)

  const starPos: number[] = []
  for (let i = 0; i < 700; i++) {
    const a = R() * 6.283, y = 0.05 + R() * 0.95, q = Math.sqrt(1 - y * y)
    starPos.push(Math.cos(a) * q, y, Math.sin(a) * q)
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3))
  const starMat = new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false })
  const stars = new THREE.Points(starGeo, starMat)
  stars.scale.setScalar(4000)
  stars.renderOrder = -9
  stars.frustumCulled = false
  scene.add(stars)
  disposable.push(starGeo, starMat)

  // Только низкие облака горных платформ требуют объёма. Остальные рисует небо.
  const clouds = new THREE.Group()
  if (kranz) scene.add(clouds)

  // ---------- люди ----------
  const market = bazaar(scene, opts.mobile, stalls3d, signs, laundry, barrels)
  const skyLife = skyline(scene, opts.mobile, abandoned ? [] : flagSites, opts.heraldry, center, radius, deep || abandoned)
  const life = createLife({ scene, streets, lamps, hub: hub0, heightAt: (x: number, z: number) => bridgeAt(x, z) ?? heightAt(x, z), gridAt, doors, pois, gates: gatePts, beats: [...citadelOut.beats, ...beats], rank, vendors, center, radius, size: [W, H], style: S.style, buildings: N, mobile: opts.mobile, rnd: R, dot, population, state: opts.state, culture: opts.culture, gov: opts.gov, abandoned: abandoned || !!opts.battle, news: opts.news })
  let marksOn = false

  // ---------- дым из труб ----------
  // крылья мельниц и водяные колёса крутятся
  if (monOut.herd?.length) {
    const geo = pennedMesh(monOut.herd, (f) => { const b = new Bucket(); f(b); return b.geometry()! }, THREE.BufferGeometry, THREE.BufferAttribute as never), mat = new THREE.MeshLambertMaterial({ vertexColors: true })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.name = 'Скот'; mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh); disposable.push(geo, mat)
  }
  const spinners = (monOut.spin ?? []).map((q) => {
    const b = new Bucket(), n = q.wheel ? 10 : 4
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, tip = (d: number, u: number, w = 0): V3 => [Math.cos(a) * d - Math.sin(a) * u, Math.sin(a) * d + Math.cos(a) * u, w], R = q.r
      for (const w of q.wheel ? [-0.7, 0.7] : [0]) { b.quad(tip(0, -.16, w), tip(R, -.16, w), tip(R, .16, w), tip(0, .16, w), '#6b4a2e'); b.quad(tip(0, .16, w), tip(R, .16, w), tip(R, -.16, w), tip(0, -.16, w), '#6b4a2e') }
      if (q.wheel) { const p: V3[] = [tip(R - .5, 0, -.7), tip(R + .25, 0, -.7), tip(R + .25, 0, .7), tip(R - .5, 0, .7)]; b.quad(p[0], p[1], p[2], p[3], '#8a6340'); b.quad(p[3], p[2], p[1], p[0], '#8a6340'); const e = ((i + 1) / n) * 6.283; for (const w of [-.7, .7]) { const A: V3 = [Math.cos(a) * R, Math.sin(a) * R, w], B: V3 = [Math.cos(e) * R, Math.sin(e) * R, w], D: V3 = [Math.cos(e) * (R - .4), Math.sin(e) * (R - .4), w], E: V3 = [Math.cos(a) * (R - .4), Math.sin(a) * (R - .4), w]; b.quad(A, B, D, E, '#5a3e28'); b.quad(E, D, B, A, '#5a3e28') } } else for (const [A, B, D, E] of [[tip(R * .2, .2), tip(R * .97, .2), tip(R * .97, 1.7), tip(R * .2, 1.25)], [tip(R * .2, 1.25), tip(R * .97, 1.7), tip(R * .97, .2), tip(R * .2, .2)]]) b.quad(A, B, D, E, '#efe2c4')
    }
    const geo = b.geometry()!, mat = new THREE.MeshLambertMaterial({ vertexColors: true }), hub = new THREE.Group(), mesh = new THREE.Mesh(geo, mat)
    mesh.castShadow = true
    hub.position.set(q.x, q.y, q.z); hub.rotation.y = -q.rot; hub.add(mesh); scene.add(hub); disposable.push(geo, mat)
    return { mesh, speed: q.wheel ? -0.55 : 0.5 }
  })
  const smokeSrc = [...monOut.smoke, ...monOut.smoke, ...extraSmoke, ...extraSmoke, ...chimneys.filter((_, i) => i % (opts.mobile ? 8 : 3) === 0).slice(0, opts.mobile ? 20 : 70)]
  const PUFFS = 3
  const smokePos = new Float32Array(smokeSrc.length * PUFFS * 3)
  const smokeGeo = new THREE.BufferGeometry()
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3))
  const smokeMat = new THREE.PointsMaterial({ map: dot, color: '#cfcfcf', size: 3.6, transparent: true, opacity: 0.34, depthWrite: false })
  const smokePts = new THREE.Points(smokeGeo, smokeMat)
  smokePts.frustumCulled = false
  scene.add(smokePts)
  disposable.push(smokeGeo, smokeMat)

  // ---------- подписи особых зданий ----------
  const labels = new THREE.Group()
  labels.visible = false
  const labelCache = new Map<string, { sp: THREE.Sprite; name: string; tex: THREE.Texture; mat: THREE.SpriteMaterial }>()
  const setPlaces = (list: CityPlace[]): void => {
    const merged: CityPlace[] = hasPlanMarks
      ? [
          ...list.filter((q) => !q.id.startsWith('city-') || (plan.landmarks ?? []).some((l) => l.b === q.building && l.name === q.name)),
          ...(plan.landmarks ?? [])
            .filter((l) => !(S.world && monAt.has(l.b) && isOutskirt(monAt.get(l.b)!.kind)))
            .filter((l) => !list.some((q) => q.id.startsWith('city-') && q.building === l.b && q.name === l.name))
            .map((l, idx) => {
              const at = monAt.get(l.b)
              const ctr: P2 = at ? [at.x, at.z] : blds[l.b] ? centerOf(blds[l.b].r) : center
              return { id: `plan-lm-${idx}`, name: l.name, x: ctr[0] * k, y: ctr[1] * k, building: l.b }
            })
        ]
      : list
    const seen = new Set<string>()
    for (const q of merged) {
      seen.add(q.id)
      const old = labelCache.get(q.id)
      if (old && old.name === q.name) continue
      if (old) { labels.remove(old.sp); old.tex.dispose(); old.mat.dispose() }
      const c = document.createElement('canvas')
      const ctx = c.getContext('2d')!
      const font = '600 30px Georgia, serif'
      ctx.font = font
      c.width = Math.ceil(ctx.measureText(q.name).width) + 28
      c.height = 48
      ctx.font = font
      ctx.fillStyle = 'rgba(20,23,29,.82)'
      ctx.beginPath()
      ctx.roundRect(0, 0, c.width, c.height, 10)
      ctx.fill()
      ctx.fillStyle = '#f3ead6'
      ctx.textBaseline = 'middle'
      ctx.fillText(q.name, 14, 25)
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false, fog: false })
      const sp = new THREE.Sprite(mat)
      const b = q.building
      const at = b != null ? monAt.get(b) : undefined
      const ctr: P2 = at ? [at.x, at.z] : b != null && blds[b] ? centerOf(blds[b].r) : [q.x / k, q.y / k]
      const top = b != null && tops[b] ? tops[b] : heightAt(ctr[0], ctr[1]) + 2
      sp.position.set(ctr[0], top + 3, ctr[1])
      sp.scale.set((c.width / c.height) * 0.026, 0.026, 1)
      sp.renderOrder = 20
      labels.add(sp)
      labelCache.set(q.id, { sp, name: q.name, tex, mat })
    }
    for (const [id, v] of labelCache) if (!seen.has(id)) { labels.remove(v.sp); v.tex.dispose(); v.mat.dispose(); labelCache.delete(id) }
  }
  setPlaces(opts.places)
  scene.add(labels)
  // подписи не налезают друг на друга: ближняя к камере остаётся, задетая ею прячется
  let labelCheck = 0
  const tmpLbl = new THREE.Vector3()
  const declutter = (cam: THREE.Camera): void => {
    const pc = cam as THREE.PerspectiveCamera
    const tf = pc.isPerspectiveCamera ? Math.tan((pc.fov * Math.PI) / 360) : 1, asp = pc.isPerspectiveCamera ? pc.aspect : 1
    const list = [...labelCache.values()].map((v) => ({ sp: v.sp, d: v.sp.position.distanceToSquared(cam.position) })).sort((m, n) => m.d - n.d)
    const shown: [number, number, number, number][] = []
    for (const { sp } of list) {
      tmpLbl.copy(sp.position).project(cam)
      if (tmpLbl.z > 1) { sp.visible = false; continue }
      const hw = (0.5 * sp.scale.x) / tf / asp + 0.01, hh = (0.5 * sp.scale.y) / tf + 0.008
      const box: [number, number, number, number] = [tmpLbl.x - hw, tmpLbl.y - hh, tmpLbl.x + hw, tmpLbl.y + hh]
      sp.visible = !shown.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])
      if (sp.visible) shown.push(box)
    }
  }
  let nightNow = 0

  // подсветка здания: полупрозрачная оболочка по контуру, как рамка на плане
  const shellMat = (color: string, op: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false })
  const hoverMat = shellMat('#fff3c4', 0.32), selMat = shellMat('#ffd76a', 0.5)
  const shell = (mat: THREE.Material): THREE.Mesh => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 6; scene.add(m); disposable.push(m.geometry, mat as THREE.Material); return m }
  const hoverShell = shell(hoverMat), selShell = shell(selMat)
  const shellFor = (mesh: THREE.Mesh, i: number | null): void => {
    if (i === null || (!blds[i] && !monAt.has(i)) || removed[i]) { mesh.visible = false; return }
    const m = monAt.get(i)
    let r: P2[] = blds[i].r
    if (m) {
      const c = Math.cos(m.rot), n = Math.sin(m.rot)
      r = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, d]) => { const u = (a * m.L) / 2 + a * 0.6, v = (d * m.W) / 2 + d * 0.6; return [m.x + u * c - v * n, m.z + u * n + v * c] as P2 })
    } else r = grow(r, 0.25)
    const ce = centerOf(r), y0 = heightAt(ce[0], ce[1]) - 0.2, y1 = Math.max(tops[i], y0 + 3) + 0.4
    const pos: number[] = []
    r.forEach((a, e) => {
      const b = r[(e + 1) % r.length]
      pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1])
    })
    mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    mesh.visible = true
  }
  let lastHover: number | null = null, lastSel: number | null = null

  // ---------- свет и время суток ----------
  const hemi = new THREE.HemisphereLight('#ffffff', '#7a8a5a', 1)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight('#ffffff', 3)
  sun.castShadow = !(opts.mobile && N > 500)
  sun.shadow.mapSize.setScalar(opts.mobile ? 1024 : 2048)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.25
  scene.add(sun, sun.target)
  // ночью у ближайших к камере фонарей горят настоящие огни: тёплые пятна света на стенах и мостовой
  const lampLights: THREE.PointLight[] = []
  for (let i = 0; i < (opts.mobile ? 0 : 6); i++) {
    const l = new THREE.PointLight(hs.front === 'gallery' ? '#ff8e4c' : hs.front === 'leaf' ? '#c1f2c0' : '#ffb866', 0, 30, 2)
    scene.add(l)
    lampLights.push(l)
  }
  let lampCheck = 0
  scene.fog = new THREE.Fog('#ffffff', 300, 1500)
  const fog = scene.fog as THREE.Fog
  ;[fog.near, fog.far] = hazeRange(radius)
  waterUni.uNear.value = fog.near
  waterUni.uFar.value = fog.far

  // ---------- подгорный город (Фарвольская лига): свод пещеры, сталактиты, столбы, кристаллы и фонари на цепях ----------
  // свод рисуется только изнутри: сверху (в обзоре) видна дальняя стена пещеры, как в разрезе, а на прогулке — потолок
  if (deep) {
    const RX = radius * 1.12 + 40, RY = Math.max(60, Math.min(150, radius * 0.55 + 34))
    const y0 = heightAt(center[0], center[1]) - 4
    const cr = rng(hashOf(seedName) + 991)
    const geo = new THREE.SphereGeometry(1, 72, 30, 0, Math.PI * 2, 0, Math.PI * 0.62)
    const pos = geo.attributes.position
    const cols: number[] = []
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const k = 1 + Math.sin(x * 9 + z * 5) * 0.035 + Math.sin(z * 13 - y * 7) * 0.03 + Math.sin(x * 23 + y * 17) * 0.015
      pos.setXYZ(i, center[0] + x * RX * k, y0 + y * RY * k, center[1] + z * RX * k)
      const c = C(mixHex(grotta ? '#554e61' : '#55493e', grotta ? '#302b3b' : '#2c2520', (Math.sin(x * 31 + z * 27) + 1) / 2))
      cols.push(c.r, c.g, c.b)
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    geo.computeVertexNormals()
    const caveMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.BackSide })
    const cave = new THREE.Mesh(geo, caveMat)
    scene.add(cave)
    disposable.push(geo, caveMat)
    const domeY = (x: number, z: number): number => { const d = Math.hypot(x - center[0], z - center[1]) / RX; return y0 + RY * Math.sqrt(Math.max(0, 1 - d * d)) }
    const rock = new Bucket(), crys = new Bucket(), lant = new Bucket()
    const rockCol = (): string => mixHex('#4a4038', '#6e6252', cr())
    // сталактиты, на концах некоторых — светящиеся кристаллы
    for (let i = 0; i < (grotta ? 72 : 170); i++) {
      const a = cr() * Math.PI * 2, d = Math.sqrt(cr()) * RX * 0.93
      const x = center[0] + Math.cos(a) * d, z = center[1] + Math.sin(a) * d
      const top = domeY(x, z) + 2, len = 5 + cr() * RY * (grotta ? 0.12 : 0.24), rr = 1.2 + cr() * (grotta ? 2 : 3.6)
      rock.cyl(x, top - len, z, 0, len, 6, rockCol(), rr, false)
      if (!grotta && i % 3 === 0) crys.cyl(x, top - len - 1.6, z, 0, 2.2, 5, '#ffffff', 0.7, false)
    }
    // кристаллы на полу у стен пещеры
    for (let i = 0; !grotta && i < 90; i++) {
      const a = cr() * Math.PI * 2, d = RX * (0.75 + cr() * 0.2)
      const x = center[0] + Math.cos(a) * d, z = center[1] + Math.sin(a) * d
      if (gridAt(x, z) !== 0) continue
      const g = heightAt(x, z), h = 1.5 + cr() * 4
      crys.cyl(x, g - 0.3, z, 0.6 + cr() * 0.6, h, 5, '#ffffff', 0, false, cr() * 3)
    }
    // каменные столбы, что держат свод: только там, где нет домов и улиц
    let made = 0
    for (let i = 0; i < 160 && made < 10; i++) {
      const a = cr() * Math.PI * 2, d = RX * (0.35 + cr() * 0.5)
      const x = center[0] + Math.cos(a) * d, z = center[1] + Math.sin(a) * d, rr = 4 + cr() * 4
      let ok = true
      for (let k = 0; k < 8 && ok; k++) { const b = (k / 8) * Math.PI * 2; if (gridAt(x + Math.cos(b) * rr * 1.5, z + Math.sin(b) * rr * 1.5) !== 0 || roadAt(x + Math.cos(b) * rr, z + Math.sin(b) * rr) > 0.2) ok = false }
      if (!ok || gridAt(x, z) !== 0) continue
      const g = heightAt(x, z), top = domeY(x, z), col = rockCol()
      rock.cyl(x, g - 2, z, rr * 1.5, 6, 9, col, rr, false)
      rock.cyl(x, g + 4, z, rr, top - g - 12, 9, col, rr * 0.9, false)
      rock.cyl(x, top - 8, z, rr * 0.9, 10, 9, col, rr * 2.2, false)
      for (let k = 0; k < 4; k++) lant.box(x + Math.cos(k * 1.571) * (rr + 0.05), g + 6, z + Math.sin(k * 1.571) * (rr + 0.05), 0.8, 1.1, 0.2, '#ffffff', k * 1.571 + 1.571)
      made++
    }
    // фонари на цепях над улицами
    for (let i = 0; i < 40; i++) {
      const a = cr() * Math.PI * 2, d = Math.sqrt(cr()) * radius * 0.85
      const x = center[0] + Math.cos(a) * d, z = center[1] + Math.sin(a) * d
      if (roadAt(x, z) < 0.3) continue
      const g = heightAt(x, z), top = domeY(x, z), low = g + 16 + cr() * 10
      if (top - low < 4) continue
      rock.box(x, low + 1.2, z, 0.12, top - low - 1.2, 0.12, '#2a2420')
      lant.box(x, low, z, 1.1, 1.3, 1.1, '#ffffff')
      rock.box(x, low + 1.3, z, 1.4, 0.2, 1.4, '#3a3028')
    }
    const crysMat = new THREE.MeshBasicMaterial({ color: '#6fcfe8', toneMapped: false, fog: true })
    for (const [b, m, sh] of [[rock, solidMat, true], [crys, crysMat, false], [lant, glowMat, false]] as [Bucket, THREE.Material, boolean][]) {
      const g = b.geometry()
      if (!g) continue
      const mesh = new THREE.Mesh(g, m)
      mesh.receiveShadow = sh
      scene.add(mesh)
      disposable.push(g)
    }
    disposable.push(crysMat)
    fog.near = Math.max(60, radius * 0.45)
    fog.far = RX * 2.4
    waterUni.uNear.value = fog.near
    waterUni.uFar.value = fog.far
  }

  // ---------- город на вершине (Высокогорное Княжество): стена платформы, скала с дворцом, подъёмники, Подошва, облака ----------
  const gondolas: { mesh: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; sag: number; ph: number; sp: number }[] = []
  if (kranz) {
    const kr = rng(hashOf(seedName) + 1337)
    const wallB = new Bucket(), roofB = new Bucket(), lit = new Bucket(), huts = new Bucket(), cableB = new Bucket()
    const stone = mixHex(st.stone, '#7a766c', 0.3), stone2 = mixHex(st.stone, '#ffffff', 0.18)
    const at = (a: number, r: number): [number, number] => [center[0] + Math.cos(a) * r, center[1] + Math.sin(a) * r]
    if (kz && kzPeak && kzTerraces.length) {
      // многоярусные подпорные стены террас (Венец, Карниз, Террасы) с контрфорсами и зубцами
      for (let ti = 0; ti < kzTerraces.length; ti++) {
        const tr = kzTerraces[ti]
        const n = tr.r.length
        const isOuter = ti === kzTerraces.length - 1
        for (let i = 0; i < n; i++) {
          const p0 = tr.r[i], p1 = tr.r[(i + 1) % n]
          const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz) || 1
          const nx = dz / L, nz = -dx / L // наружу
          const top = tr.h + (isOuter ? 2.2 : 1.2)
          const bot0 = heightAt(p0[0] + nx * 6, p0[1] + nz * 6) - (isOuter ? 14 : 4)
          const bot1 = heightAt(p1[0] + nx * 6, p1[1] + nz * 6) - (isOuter ? 14 : 4)
          wallB.quad([p0[0], bot0, p0[1]], [p1[0], bot1, p1[1]], [p1[0], top, p1[1]], [p0[0], top, p0[1]], i % 2 ? stone : stone2, 0.9)
          // парапет сверху
          const xi0 = p0[0] - nx * 1.4, zi0 = p0[1] - nz * 1.4
          const xi1 = p1[0] - nx * 1.4, zi1 = p1[1] - nz * 1.4
          wallB.quad([p0[0], top, p0[1]], [p1[0], top, p1[1]], [xi1, top, zi1], [xi0, top, zi0], stone2, 1.05)
          if (isOuter && i % 2 === 0) wallB.box((p0[0] + p1[0]) / 2, top + 0.4, (p0[1] + p1[1]) / 2, 1.5, 1.0, 2.2, stone2, -Math.atan2(dz, dx))
          if (i % 4 === 0) {
            const bx = p0[0] + nx * 2.5, bz = p0[1] + nz * 2.5
            const bh = Math.max(4, top - bot0 - 1)
            wallB.box(bx, bot0, bz, 3.6, bh, 5.2, stone, -Math.atan2(dz, dx))
          }
        }
      }
      // скальный пик Химмельсхорна в центре и Дворец Адлерхорнов на вершине
      const pkC: P2 = [kzPeak.cx, kzPeak.cy]
      for (let i = 0; i < 28; i++) {
        const a = kr() * Math.PI * 2, d = kzPeak.r * (0.2 + kr() * 0.72)
        const x = pkC[0] + Math.cos(a) * d, z = pkC[1] + Math.sin(a) * d, g = heightAt(x, z)
        wallB.cyl(x, g - 5, z, 3.5 + kr() * 5.5, 8 + kr() * 14, 5, mixHex('#7d7a70', '#9a968a', kr()), 0, false, kr() * 3)
      }
      const topY = heightAt(pkC[0], pkC[1])
      const keep = (x: number, z: number, w: number, h: number, roofH: number, col: string, rot = 0): void => {
        wallB.box(x, topY - 8, z, w, h + 8, w, col, rot)
        roofB.cyl(x, topY + h, z, w * 0.78, roofH, 4, st.roof[0], 0, false, rot + Math.PI / 4)
        for (let k = 0; k < 4; k++) lit.box(x + Math.cos(rot + k * 1.571) * (w / 2 + 0.05), topY + h * 0.62, z + Math.sin(rot + k * 1.571) * (w / 2 + 0.05), 0.9, 1.5, 0.15, '#ffffff', rot + k * 1.571 + 1.571)
      }
      wallB.box(pkC[0], topY - 2, pkC[1], 32, 7, 32, stone2)
      keep(pkC[0], pkC[1], 14, 20, 15, '#efeae0')
      for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * 1.571; keep(pkC[0] + Math.cos(a) * 12, pkC[1] + Math.sin(a) * 12, 6, 24, 12, '#e8e2d4', a) }
      keep(pkC[0] + 3.5, pkC[1] - 3.5, 5, 38, 14, '#f4f0e8')
      // Ступени и 7 ворот-застав на серпантине к Подошве (каменные марши, парапеты, арочные заставы с фонарями)
      if (kzStairs && kzStairs.pts.length > 1) {
        for (let s = 1; s < kzStairs.pts.length; s++) {
          const a = kzStairs.pts[s - 1], b = kzStairs.pts[s]
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
          const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ang = -Math.atan2(uz, ux)
          const steps = Math.max(5, Math.floor(L / 2.2))
          for (let q = 0; q < steps; q++) {
            const t = (q + 0.5) / steps, sx = a[0] + (b[0] - a[0]) * t, sz = a[1] + (b[1] - a[1]) * t
            const sy = heightAt(sx, sz)
            wallB.box(sx, sy - 1.2, sz, 2.5, 1.6, 6.4, stone, ang)
            // боковые каменные парапеты
            wallB.box(sx - uz * 3.1, sy + 0.3, sz + ux * 3.1, 2.4, 1.1, 0.7, stone2, ang)
            wallB.box(sx + uz * 3.1, sy + 0.3, sz - ux * 3.1, 2.4, 1.1, 0.7, stone2, ang)
          }
        }
        for (const [gx, gz, ga] of kzStairs.gates) {
          const gy = heightAt(gx, gz)
          const px = -Math.sin(ga), pz = Math.cos(ga)
          wallB.box(gx + px * 4.2, gy - 1.5, gz + pz * 4.2, 4.0, 9.5, 3.6, stone2, -ga)
          wallB.box(gx - px * 4.2, gy - 1.5, gz - pz * 4.2, 4.0, 9.5, 3.6, stone2, -ga)
          roofB.cyl(gx + px * 4.2, gy + 8.0, gz + pz * 4.2, 2.7, 3.6, 4, st.roof[0], 0, false, -ga + Math.PI / 4)
          roofB.cyl(gx - px * 4.2, gy + 8.0, gz - pz * 4.2, 2.7, 3.6, 4, st.roof[0], 0, false, -ga + Math.PI / 4)
          wallB.box(gx, gy + 5.2, gz, 3.8, 3.0, 10.6, stone, -ga)
          lit.box(gx + px * 2.8, gy + 3.2, gz + pz * 2.8, 0.6, 0.9, 0.6, '#ffffff', -ga)
          lit.box(gx - px * 2.8, gy + 3.2, gz - pz * 2.8, 0.6, 0.9, 0.6, '#ffffff', -ga)
        }
      }
      // Канатные подъёмники (Великий Ворот, Белый Ворот, Рудный Ворот) точно по координатам плана
      const cableMat = new THREE.MeshBasicMaterial({ color: '#2a2622', fog: true, side: THREE.DoubleSide })
      const gondGeo = new THREE.BoxGeometry(4.2, 3.6, 5.4)
      const gondMat = new THREE.MeshLambertMaterial({ color: '#6a4a30' })
      disposable.push(cableMat, gondGeo, gondMat)
      for (const lf of kzLifts) {
        const [tx, tz] = lf.top, [bx, bz] = lf.bot
        const ty = heightAt(tx, tz), by = heightAt(bx, bz)
        const a = Math.atan2(bz - tz, bx - tx)
        for (const [x, z, y, big] of [[tx, tz, ty, true], [bx, bz, by, false]] as [number, number, number, boolean][]) {
          huts.box(x, y - 3, z, 10, 8, 8, stone, -a)
          huts.box(x, y + 5, z, 10.4, 4.5, 8.4, st.timber, -a)
          roofB.cyl(x, y + 9.5, z, 8.0, 4.2, 4, st.roof[1], 0, false, -a + Math.PI / 4)
          huts.cyl(x - Math.sin(a) * 4.2, y + 3.2, z + Math.cos(a) * 4.2, 3.6, 0.6, 14, '#3a2a1e', 3.6, true)
          if (big) lit.box(x, y + 2.2, z, 1.1, 1.5, 8.6, '#ffffff', -a)
        }
        for (const off of [-1.5, 1.5]) {
          const ox = -Math.sin(a) * off, oz = Math.cos(a) * off
          const A = new THREE.Vector3(tx + ox, ty + 7.5, tz + oz), B = new THREE.Vector3(bx + ox, by + 7.5, bz + oz)
          const sag = A.distanceTo(B) * 0.055
          const STEPS = 32
          const P = (t: number): THREE.Vector3 => new THREE.Vector3().lerpVectors(A, B, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))
          for (let k = 0; k < STEPS; k++) {
            const p = P(k / STEPS), q = P((k + 1) / STEPS)
            cableB.quad([p.x, p.y, p.z], [q.x, q.y, q.z], [q.x, q.y + 0.6, q.z], [p.x, p.y + 0.6, p.z], '#2a2622')
          }
          for (let k = 0; k < 4; k++) {
            const m = new THREE.Mesh(gondGeo, gondMat)
            m.castShadow = true; m.rotation.y = -a; scene.add(m)
            gondolas.push({ mesh: m, a: A, b: B, sag, ph: k / 4 + (off > 0 ? 0.125 : 0), sp: (off > 0 ? 1 : -1) * 0.012 })
          }
        }
        // Штольни и рудные отвалы у нижних станций в Подошве
        huts.box(bx + 14, by - 2, bz - 10, 6, 7, 3, '#4a4038', -a)
        huts.box(bx + 14, by - 2, bz - 10, 3.6, 5, 3.4, '#0e0c0a', -a)
        huts.cyl(bx - 16, by - 2, bz + 12, 11, 7, 7, '#6e6a62', 0, false, kr() * 3)
      }
      for (const [b, m, sh] of [[wallB, solidMat, true], [roofB, roofMat, true], [huts, solidMat, true], [lit, glowMat, false], [cableB, cableMat, false]] as [Bucket, THREE.Material, boolean][]) {
        const g = b.geometry(); if (!g) continue
        const mesh = new THREE.Mesh(g, m); mesh.castShadow = sh; mesh.receiveShadow = sh; scene.add(mesh); disposable.push(g)
      }
      const lowMat = new THREE.SpriteMaterial({ map: dot, color: '#ffffff', transparent: true, opacity: 0.65, depthWrite: false, fog: false })
      disposable.push(lowMat)
      for (let i = 0; i < (opts.mobile ? 20 : 45); i++) {
        const a = kr() * Math.PI * 2, d = 580 + kr() * 520
        const sp = new THREE.Sprite(lowMat)
        const [x, z] = at(a, d)
        sp.position.set(x, -95 - kr() * 65, z)
        const w = 80 + kr() * 130
        sp.scale.set(w, w * 0.3, 1); clouds.add(sp)
      }
      fog.near = Math.max(fog.near, 420); fog.far = Math.max(fog.far, 1800)
      waterUni.uNear.value = fog.near; waterUni.uFar.value = fog.far
    } else {
    // старая стена платформы (для прочих kranz без kz)
    const SEG = 180
    for (let i = 0; i < SEG; i++) {
      const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2
      const [x0w, z0w] = at(a0, RP + 1), [x1w, z1w] = at(a1, RP + 1)
      const [xi0, zi0] = at(a0, RP - 1.4), [xi1, zi1] = at(a1, RP - 1.4)
      const top = Math.max(heightAt(...at(a0, RP - 3)), heightAt(...at(a1, RP - 3))) + 1.5
      const bot0 = heightAt(...at(a0, RP + 7)) - 4, bot1 = heightAt(...at(a1, RP + 7)) - 4
      wallB.quad([x0w, bot0, z0w], [x1w, bot1, z1w], [x1w, top, z1w], [x0w, top, z0w], i % 2 ? stone : stone2, 0.9)
      wallB.quad([xi0, top - 1.6, zi0], [xi1, top - 1.6, zi1], [xi1, top, zi1], [xi0, top, zi0], stone, 1)
      wallB.quad([x0w, top, z0w], [x1w, top, z1w], [xi1, top, zi1], [xi0, top, zi0], stone2, 1.05)
      if (i % 3 === 0) { const [cx, cz] = at((a0 + a1) / 2, RP); wallB.box(cx, top, cz, 1.4, 0.9, 2.4, stone2, -(a0 + a1) / 2) }
      if (i % 10 === 0) {
        // контрфорс уходит в склон
        const [bx, bz] = at(a0, RP + 4), b = heightAt(bx, bz) - 6
        wallB.box(bx, b, bz, 6, top - b - 2, 3.4, stone, -a0 + Math.PI / 2)
      }
    }
    // скала вершины: каменные зубья, а на макушке — дворец князя или храм Света
    for (let i = 0; i < 26; i++) {
      const a = kr() * Math.PI * 2, d = R0 * (0.25 + kr() * 0.7)
      const [x, z] = at(a, d), g = heightAt(x, z)
      wallB.cyl(x, g - 4, z, 3 + kr() * 5, 8 + kr() * PEAK * 0.3, 5, mixHex('#7d7a70', '#9a968a', kr()), 0, false, kr() * 3)
    }
    const topY = heightAt(center[0], center[1])
    const capital = N > 220
    const keep = (x: number, z: number, w: number, h: number, roofH: number, col: string, rot = 0): void => {
      wallB.box(x, topY - 6, z, w, h + 6, w, col, rot)
      roofB.cyl(x, topY + h, z, w * 0.78, roofH, 4, st.roof[0], 0, false, rot + Math.PI / 4)
      for (let k = 0; k < 4; k++) lit.box(x + Math.cos(rot + k * 1.571) * (w / 2 + 0.05), topY + h * 0.62, z + Math.sin(rot + k * 1.571) * (w / 2 + 0.05), 0.9, 1.5, 0.15, '#ffffff', rot + k * 1.571 + 1.571)
    }
    if (capital) {
      // дворец Адлерхорнов: главная башня, четыре угловые и выше всех — Орлиная
      wallB.box(center[0], topY - 1, center[1], 30, 6, 30, stone2)
      keep(center[0], center[1], 13, 18, 14, '#efeae0')
      for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * 1.571; const [x, z] = at(a, 11); keep(x, z, 5.5, 22, 11, '#e8e2d4', a) }
      keep(center[0] + 3, center[1] - 3, 4.5, 34, 13, '#f4f0e8')
    } else {
      // храм Света: белая башня, огонь на шпиле
      keep(center[0], center[1], 7, 15, 12, '#f4f0e8')
      lit.cyl(center[0], topY + 27, center[1], 0.6, 2.5, 6, '#ffffff', 0.1)
    }
    // подъёмники: верхняя станция у края платформы, нижняя — в долине; канаты провисают, бадьи ходят вверх и вниз
    const LIFTS = capital ? 4 : 2
    const cableMat = new THREE.MeshBasicMaterial({ color: '#2a2622', fog: true, side: THREE.DoubleSide })
    const gondGeo = new THREE.BoxGeometry(4.2, 3.6, 5.4)
    const gondMat = new THREE.MeshLambertMaterial({ color: '#6a4a30' })
    disposable.push(cableMat, gondGeo, gondMat)
    for (let l = 0; l < LIFTS; l++) {
      const a = (l / LIFTS) * Math.PI * 2 + kr() * 0.6 + 0.3
      const [tx, tz] = at(a, RP - 6), ty = heightAt(tx, tz)
      const far = RP + DROP * (1.15 + kr() * 0.35)
      const [bx, bz] = at(a + (kr() - 0.5) * 0.3, far), by = heightAt(bx, bz)
      // станции: каменный низ, деревянный верх, большое колесо
      for (const [x, z, y, big] of [[tx, tz, ty, true], [bx, bz, by, false]] as [number, number, number, boolean][]) {
        huts.box(x, y - 2, z, 9, 7, 7, stone, -a)
        huts.box(x, y + 5, z, 9.4, 4, 7.4, st.timber, -a)
        roofB.cyl(x, y + 9, z, 7.2, 4, 4, st.roof[1], 0, false, -a + Math.PI / 4)
        huts.cyl(x - Math.sin(a) * 3.8, y + 3, z + Math.cos(a) * 3.8, 3.4, 0.5, 14, '#3a2a1e', 3.4, true)
        if (big) lit.box(x, y + 2, z, 1, 1.4, 7.6, '#ffffff', -a)
      }
      // два каната с провисом
      for (const off of [-1.4, 1.4]) {
        const ox = -Math.sin(a) * off, oz = Math.cos(a) * off
        const A = new THREE.Vector3(tx + ox, ty + 7, tz + oz), B = new THREE.Vector3(bx + ox, by + 7, bz + oz)
        const sag = A.distanceTo(B) * 0.06
        const STEPS = 28
        const P = (t: number): THREE.Vector3 => new THREE.Vector3().lerpVectors(A, B, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))
        for (let k = 0; k < STEPS; k++) {
          const p = P(k / STEPS), q = P((k + 1) / STEPS)
          cableB.quad([p.x, p.y, p.z], [q.x, q.y, q.z], [q.x, q.y + 0.6, q.z], [p.x, p.y + 0.6, p.z], '#2a2622')
        }
        // бадьи: по четыре на канат, по одному канату вверх, по другому вниз
        for (let k = 0; k < 4; k++) {
          const m = new THREE.Mesh(gondGeo, gondMat)
          m.castShadow = true
          m.rotation.y = -a
          scene.add(m)
          gondolas.push({ mesh: m, a: A, b: B, sag, ph: k / 4 + (off > 0 ? 0.125 : 0), sp: (off > 0 ? 1 : -1) * 0.012 })
        }
      }
      // в Подошве у нижней станции — рудник: хижины подгорников, отвалы, вход в штольню
      const hutN = 7 + Math.floor(kr() * 6)
      for (let k = 0; k < hutN; k++) {
        const ha = a + (kr() - 0.5) * 0.5, hr = far + (kr() - 0.3) * 70
        const [hx, hz] = at(ha, hr), hy = heightAt(hx, hz), w = 4 + kr() * 3, d = 3.5 + kr() * 2.5, rot = kr() * 3
        huts.box(hx, hy - 1.5, hz, w, 4.5, d, mixHex('#7d766c', '#958c7e', kr()), rot)
        huts.box(hx, hy + 3, hz, w + 0.6, 0.6, d + 0.6, '#5b5550', rot)
        if (kr() < 0.5) lit.box(hx + Math.cos(rot) * (w / 2 + 0.05), hy + 1.2, hz + Math.sin(rot) * (w / 2 + 0.05), 0.8, 1, 0.1, '#ffffff', rot + 1.571)
      }
      for (let k = 0; k < 3; k++) {
        const [hx, hz] = at(a + (kr() - 0.5) * 0.4, far + 30 + kr() * 50), hy = heightAt(hx, hz)
        huts.cyl(hx, hy - 2, hz, 9 + kr() * 8, 6 + kr() * 7, 7, '#6e6a62', 0, false, kr() * 3)
      }
      const [mx, mz] = at(a + 0.12, far - 18), my = heightAt(mx, mz)
      huts.box(mx, my - 2, mz, 6, 7, 3, '#4a4038', -a)
      huts.box(mx, my - 2, mz, 3.6, 5, 3.4, '#0e0c0a', -a)
      lit.box(mx + 2.6, my + 2.4, mz, 0.6, 0.9, 0.6, '#ffffff')
    }
    for (const [b, m, sh] of [[wallB, solidMat, true], [roofB, roofMat, true], [huts, solidMat, true], [lit, glowMat, false], [cableB, cableMat, false]] as [Bucket, THREE.Material, boolean][]) {
      const g = b.geometry()
      if (!g) continue
      const mesh = new THREE.Mesh(g, m)
      mesh.castShadow = sh
      mesh.receiveShadow = sh
      scene.add(mesh)
      disposable.push(g)
    }
    // облака ниже платформы: город над облаками
    const lowMat = new THREE.SpriteMaterial({ map: dot, color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false, fog: false })
    disposable.push(lowMat)
    for (let i = 0; i < (opts.mobile ? 30 : 70); i++) {
      const a = kr() * Math.PI * 2, d = RP + 40 + kr() * DROP * 1.6
      const sp = new THREE.Sprite(lowMat)
      const [x, z] = at(a, d)
      sp.position.set(x, -DROP * (0.35 + kr() * 0.25), z)
      const w = 70 + kr() * 120
      sp.scale.set(w, w * 0.3, 1)
      clouds.add(sp)
    }
    fog.near = Math.max(fog.near, RP * 1.4)
    fog.far = Math.max(fog.far, (RP + DROP * 2) * 2.2)
    waterUni.uNear.value = fog.near
    waterUni.uFar.value = fog.far
    }
  }

  let exposure = 1
  const baseNear = fog.near, baseFar = fog.far
  const setTime = (hour: number, focus: THREE.Vector3, requested: Weather = 'clear', effects = !opts.mobile): void => {
    currentWeather = weather.includes(requested) ? requested : 'clear'
    effectsOn.value = effects
    const grey = cover[currentWeather]
    atmosphere.uCover.value = deep ? -1 : grey
    // под горой нет ни дня, ни ночи: свет сверху из зеркальных шахт, тени не бегают
    if (deep) hour = 11.5
    const { k, elev, nightK, windows, exposure: bright, dir } = skyAt(hour)
    exposure = deep ? 1.22 : bright * (1 + grey * .08)
    facade.uNight.value = windows
    skyUni.uTop.value.set(k.top)
    skyUni.uHor.value.set(k.hor)
    skyUni.uSunCol.value.set(k.sun)
    skyUni.uSunK.value = 1 - nightK * 0.7
    const overcast = new THREE.Color('#a5b5c5').multiplyScalar(1 - nightK * .9)
    skyUni.uTop.value.lerp(overcast, grey * .65)
    skyUni.uHor.value.lerp(overcast, grey * .92)
    skyUni.uSunK.value *= 1 - grey
    atmosphere.uCloudTint.value.copy(skyUni.uHor.value).lerp(new THREE.Color('#fffbef'), (1 - nightK) * (1 - grey) * .68).multiplyScalar(1 - grey * .36)
    fog.color.copy(skyUni.uHor.value)
    waterUni.uFog.value.copy(fog.color)
    waterUni.uSky.value.set(mixHex(k.hor, k.top, 0.3))
    waterUni.uDeep.value.set(mixHex('#2c6580', k.top, 0.4 + nightK * 0.4)).multiplyScalar(1 - nightK * 0.6)
    waterUni.uSky.value.lerp(overcast, grey)
    waterUni.uDay.value = (1 - nightK) * (1 - grey * .8)
    hemi.color.set(k.sky)
    hemi.groundColor.set(k.gnd)
    hemi.intensity = k.hemiK * (S.style === 'styria' ? 1 + nightK * 0.7 : 1)
    skyUni.uSun.value.copy(dir)
    life.setSun(dir)
    waterUni.uSunDir.value.copy(dir)
    sun.color.set(k.sun)
    sun.intensity = k.sunK * (1 - grey * .88)
    hemi.intensity *= 1 + .21 * grey
    hemi.color.lerp(overcast, grey * .4)
    const span = Math.min(radius * 1.25 + 60, focus.y > 30 ? radius * 1.25 + 60 : 200)
    const cam = sun.shadow.camera
    cam.left = cam.bottom = -span
    cam.right = cam.top = span
    cam.near = 1
    cam.far = span * 4 + 400
    cam.updateProjectionMatrix()
    // смещение тени под размер её клетки, иначе на стенах появляются полосы
    sun.shadow.normalBias = ((span * 2) / sun.shadow.mapSize.x) * 2.2
    sun.shadow.bias = -0.0004
    sun.target.position.set(focus.x, 0, focus.z)
    sun.position.copy(sun.target.position).addScaledVector(dir, span * 1.5 + 200)
    sun.target.updateMatrixWorld()
    // окна и фонари
    const glow = hs.front === 'leaf' ? new THREE.Color(.56,1,.74) : hs.front === 'gallery' ? new THREE.Color(1,.43,.14) : new THREE.Color(1,.72,.36)
    glowMat.color.set('#39464f').lerp(glow.multiplyScalar(1.5), nightK * 0.95 + smooth(0.3, 0.05, elev) * 0.2)
    glowPts.opacity = nightK * 0.8
    if (glintMat) glintMat.opacity = smooth(0, 0.3, elev)
    starMat.opacity = nightK * (1 - grey)
    nightNow = nightK
    for (const l of lampLights) l.intensity = nightK * 45
    smokeMat.color.set(nightK > 0.5 ? '#50566a' : '#cfcfcf')
    if (deep) {
      skyUni.uTop.value.set('#0c0907')
      skyUni.uHor.value.set('#1a120c')
      skyUni.uSunK.value = 0
      fog.color.set(grotta ? '#171322' : '#160f0a')
      waterUni.uFog.value.copy(fog.color)
      waterUni.uSky.value.set('#3a2a1c')
      waterUni.uDeep.value.set('#0e1a20')
      waterUni.uDay.value = 0.3
      hemi.color.set(grotta ? '#bcb1d7' : '#c8a888')
      hemi.groundColor.set('#4a3626')
      hemi.intensity = 1.2
      sun.color.set('#ffc890')
      sun.intensity = 1.2
      glowMat.color.set(new THREE.Color(1.0, 0.72, 0.36).multiplyScalar(1.5))
      glowPts.opacity = 0.8
      facade.uNight.value = 1
      starMat.opacity = 0
      nightNow = 1
      for (const l of lampLights) l.intensity = 45
      smokeMat.color.set('#50566a')
    }
  }

  // ---------- кадр ----------
  const tmpFocus = new THREE.Vector3(), tmpDir = new THREE.Vector3()
  const tick = (dt: number, t: number, cam: THREE.Camera): void => {
    plants.tick(t)
    lawn?.tick(cam.position)
    for (const q of spinners) q.mesh.rotation.z = t * q.speed
    waterUni.uT.value = t
    atmosphere.uTime.value = t
    rain(currentWeather, t, nightNow)
    if (kranz) clouds.position.x = Math.sin(t * 0.01) * 30
    const mist = currentWeather === 'fog'
    const lift = Math.max(0, cam.position.y - heightAt(cam.position.x, cam.position.z))
    fog.near = mist ? 10 + lift * .86 : baseNear
    fog.far = mist ? 165 + lift * 2.7 : Math.max(baseFar * (1 - .34 * cover[currentWeather]), lift * 3)
    waterUni.uNear.value = fog.near
    waterUni.uFar.value = fog.far
    for (const g of gondolas) {
      const u = (((g.ph + t * g.sp) % 1) + 1) % 1
      g.mesh.position.lerpVectors(g.a, g.b, u)
      g.mesh.position.y -= g.sag * 4 * u * (1 - u) + 3.4
    }
    sky.position.copy(cam.position)
    stars.position.copy(cam.position)
    labelCheck -= dt
    if (labels.visible && labelCheck <= 0) { labelCheck = 0.15; declutter(cam) }
    const camH = cam.position.y - heightAt(cam.position.x, cam.position.z)
    // огни переставляем к ближайшим фонарям раз в полсекунды и только ночью
    lampCheck -= dt
    if (lampLights.length && nightNow > 0.2 && lampCheck <= 0 && glows.length) {
      lampCheck = 0.5
      // вокруг точки, куда смотрит камера (с прошлого кадра)
      const fx = tmpFocus.x || cam.position.x, fz = tmpFocus.z || cam.position.z
      const near: [number, number][] = []
      for (let i = 0; i < glows.length; i += 3) {
        const d = (glows[i] - fx) ** 2 + (glows[i + 2] - fz) ** 2
        if (near.length < lampLights.length) near.push([d, i])
        else {
          let w = 0
          for (let k = 1; k < near.length; k++) if (near[k][0] > near[w][0]) w = k
          if (d < near[w][0]) near[w] = [d, i]
        }
      }
      lampLights.forEach((l, k) => {
        const n = near[k]
        l.visible = !!n && camH < 260
        if (n) l.position.set(glows[n[1]], glows[n[1] + 1] + 0.2, glows[n[1] + 2])
      })
    }
    // с высоты людей видно плохо: чем выше камера, тем крупнее они нарисованы (как фишки на макете)
    const boost = Math.max(1, Math.min(6, camH / 22))
    tmpFocus.set(cam.position.x, 0, cam.position.z)
    if (camH > 12) { cam.getWorldDirection(tmpDir); if (tmpDir.y < -0.05) { const f = camH / -tmpDir.y; tmpFocus.set(cam.position.x + tmpDir.x * f, 0, cam.position.z + tmpDir.z * f) } }
    if (market.update(cam.position, nightNow)) dirty = true
    skyLife.tick(t, nightNow, cam.position)
    life.tick(dt, t, nightNow, tmpFocus, boost)
    updateGates(cam.position.x, cam.position.z, camH, nightNow, dt, opts.battle?.gates?.())

    upgradeNear(cam, dt)
    let puff = 0
    const smokeRange = (opts.mobile ? 235 : 465) + camH
    for (let i = 0; i < smokeSrc.length; i++) {
      const [sx, sy, sz] = smokeSrc[i]
      if ((sx-tmpFocus.x)**2 + (sz-tmpFocus.z)**2 > smokeRange**2) continue
      for (let p = 0; p < PUFFS; p++) {
        const f = (t * 0.16 + i * 0.37 + p / PUFFS) % 1
        const q = puff++ * 3
        smokePos[q] = sx + f * f * 5 + Math.sin(t * 0.6 + i + f * 4) * 0.6 * f
        smokePos[q + 1] = sy + f * 8
        smokePos[q + 2] = sz + f * f * 2.4
      }
    }
    smokeGeo.setDrawRange(0, puff)
    smokeGeo.attributes.position.needsUpdate = true
  }

  const pick = (o: THREE.Vector3, d: THREE.Vector3): number | null => {
    const step = cell * 0.7
    const maxD = radius * 8
    for (let s = 1; s < maxD; s += step) {
      const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s
      if (y < heightAt(x, z)) return null
      const v = gridAt(x, z)
      if (v > 0 && v <= N && y <= tops[v - 1]) return v - 1
    }
    return null
  }

  return {
    scene,
    sun,
    center,
    radius,
    size: [W, H],
    k,
    heightAt,
    // на вершине ходить можно только по платформе: ни на скалу в середине, ни за край стены
    walkable: (x, z) => {
      if (kranz && !kz) { const r = Math.hypot(x - center[0], z - center[1]); if (r < R0 * 1.08 || r > RP - 2) return false }
      const v = gridAt(x, z)
      return (v === 0 || v === -3) && !gateShut(x, z)
    },
    deckAt: (x, z) => bridgeAt(x, z) ?? (gridAt(x, z) === -3 ? DECK : null),
    // высота пола под ногами, стоящими на высоте y: лестницы, пандусы и верх стен (шаг вверх ≤ 0.8 м), иначе земля/настил; null — не пройти
    floorAt: (x, z, y) => {
      let best: number | null = null
      for (const s of climbs) {
        const h = surfH(s, x, z)
        if (h !== null && h <= y + 0.8 && (best === null || h > best)) best = h
      }
      if (best !== null) return best
      if (kranz && !kz) { const r = Math.hypot(x - center[0], z - center[1]); if (r < R0 * 1.08 || r > RP - 2) return null }
      const v = gridAt(x, z)
      if ((v !== 0 && v !== -3) || gateShut(x, z)) return null
      return Math.max(heightAt(x, z), v === -3 ? bridgeAt(x, z) ?? DECK : -99)
    },
    pick,
    buildingTop: (i) => { const m = monAt.get(i); if (m) return [m.x, tops[i], m.z]; const b = blds[i]; if (!b) return null; const c = centerOf(b.r); return [c[0], tops[i], c[1]] },
    spawn: () => {
      const s = kz ? (squares[0] ? centerOf(squares[0]) : at0(70, 0)) : kranz ? at0(R0 * 1.5, 0) : squares[0] ? centerOf(squares[0]) : roads[0]?.r.length ? roads[0].r[Math.floor(roads[0].r.length / 2)] : center
      // свободное место с запасом вокруг, чтобы не начать прогулку носом в колодец или прилавок
      const clear = (x: number, z: number): boolean => { for (let i = 0; i < 8; i++) if (gridAt(x + Math.cos(i * 0.785) * 3, z + Math.sin(i * 0.785) * 3) !== 0) return false; return gridAt(x, z) === 0 && heightAt(x, z) > 0.2 && !life.stages.some((q) => Math.hypot(q.x - x, q.z - z) < 7) }
      // В маленьких деревнях вся площадь может быть занята навесами рынка.
      if (rural && N < 30 && !kranz && !deep && squares.length) {
        for (const { r } of roads) for (const p of r) {
          const d = Math.hypot(p[0] - s[0], p[1] - s[1])
          if (d >= 16 && d <= 24 && p[0] > 3 && p[1] > 3 && p[0] < W - 3 && p[1] < H - 3 && clear(...p)) return p
        }
      }
      // город на вершине: начинаем на платформе, на кольце вокруг скалы, а не на самой скале
      if (kranz && !kz) {
        for (let rad = R0 * 1.4; rad < RP - 8; rad += cell * 2) for (let i = 0; i < 24; i++) {
          const x = center[0] + Math.cos((i / 24) * 6.283) * rad, z = center[1] + Math.sin((i / 24) * 6.283) * rad
          if (clear(x, z)) return [x, z]
        }
      }
      for (let rad = 5; rad < radius * 2; rad += cell) for (let i = 0; i < 16; i++) {
        const x = s[0] + (Math.cos((i / 16) * 6.283) * rad), z = s[1] + (Math.sin((i / 16) * 6.283) * rad)
        if (clear(x, z)) return [x, z]
      }
      return s
    },
    weather,
    opening: (cam, aim) => frameCity(cam, aim, center, radius, planks, bridges, summit, heightAt),
    streetView: cam => frameStreet(cam, gridAt, heightAt, squares[0]?.length ? centerOf(squares[0]) : center),
    setTime,
    exposure: () => exposure,
    tick,
    setLabels: (on) => { labels.visible = on },
    setPlaces,
    setMarks: (on) => { marksOn = on; life.setMarks(marksOn) },
    setHighlight: (hover, sel) => {
      if (hover !== lastHover) { lastHover = hover; shellFor(hoverShell, hover === sel ? null : hover) }
      if (sel !== lastSel) { lastSel = sel; shellFor(selShell, sel) }
    },
    pickPerson: (o, d) => {
      // люди за стеной не выбираются: сперва ищем, где луч упирается в здание или землю
      const step = cell * 0.7
      let tMax = radius * 8
      for (let q = 1; q < tMax; q += step) {
        const x = o.x + d.x * q, y = o.y + d.y * q, z = o.z + d.z * q
        const v = gridAt(x, z)
        if (y < heightAt(x, z) - 0.2 || (v > 0 && v <= N && y <= tops[v - 1])) { tMax = q + 3; break }
      }
      return life.pick(o, d, tMax)
    },
    toggleGate,

    speak: life.speak,
    stages: life.stages,
    setNews: life.setNews,
    crying: life.crying,
    census: life.census,
    takeDirty: () => { const d = dirty; dirty = false; return d },
    dispose: () => {
      instanced.forEach((m) => m.dispose())
      market.dispose()
      skyLife.dispose()
      life.dispose()
      for (const h of cells.values()) for (const m of h.meshes) m.geometry.dispose()
      disposable.forEach((d) => d.dispose())
    }
  }
}

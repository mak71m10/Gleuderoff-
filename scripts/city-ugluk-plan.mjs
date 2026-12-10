import { uglukNames } from '../src/renderer/src/city3d/ugluk.ts'

const camps = {
  3497: {
    style: 'ugluk',
    roads: [
      [7, [[-133, -19], [-73, -13], [-34, -22], [-7, -33], [27, -31], [60, -18], [128, -25]]],
      [5, [[-73, -13], [-50, 10], [-31, 26], [-5, 28], [27, 24], [60, -18]]],
      [5, [[27, -31], [29, -70], [22, -96]]],
    ],
    rows: [
      [-31, -52, 4, 15, 13, 11], [-33, -72, 4, 16, 14, 12],
      [49, -52, 4, 17, 13, 12], [73, 2, 4, 16, 13, 10],
      [48, 36, 3, 17, 14, 11], [-76, -35, 3, 14, 10, 9],
    ],
    sites: [
      ['bowl', 0, 0, 38, 38],
      ['caves', -3, 52, 73, 31],
      ['westCaves', -72, 26, 40, 22, -0.19],
    ],
    districts: [
      ['Верхний уступ', '#918470', [-46, 37, 45, 70]],
      ['Поляна', '#a29969', [-73, -78, 20, -35]],
      ['Восточный лагерь', '#b0a074', [41, -59, 115, 49]],
    ],
  },
  3484: {
    style: 'ugluk',
    roads: [
      [5, [[-112, -15], [-47, -11], [-8, -13], [54, -10], [92, -15]]],
      [4, [[-47, -11], [-26, -36], [-17, -63]]],
    ],
    rows: [
      [-31, 4, 7, 16, 13, 10], [-34, 20, 7, 16, 13, 10],
      [2, -33, 5, 15, 13, 11], [10, -50, 4, 15, 11, 10],
      [-79, -29, 3, 14, 10, 8],
    ],
    sites: [['meadow', 2, -72, 22, 14], ['hillCaves', 8, 48, 95, 29]],
    districts: [['Склон с пещерами', '#908673', [-50, 34, 66, 66]]],
  },
  3529: {
    style: 'ugluk-kettles',
    roads: [
      [6, [[-124, -13], [-62, -5], [-27, -1], [41, -2], [79, 7], [113, 18]]],
      [4, [[41, -2], [52, -21], [65, -47]]],
    ],
    rows: [
      [-62, 16, 4, 16, 14, 12], [-52, 38, 6, 16, 15, 12],
      [-80, -23, 7, 17, 14, 11], [-57, -42, 6, 16, 14, 12],
      [75, -24, 2, 16, 14, 11], [69, 25, 2, 16, 14, 12],
    ],
    sites: [['kettles', 30, 20, 28, 17], ['stores', -63, 63, 35, 18]],
    districts: [['Котловая слобода', '#b39b74', [-95, 8, 97, 77]]],
  },
  3541: {
    style: 'ugluk-stone',
    roads: [
      [6, [[8, -104], [4, -71], [0, -52], [0, -26], [6, 1]]],
      [4, [[6, 1], [24, 7], [39, 10]]],
    ],
    remains: [
      [-48, -22, 62, 6, Math.PI / 2], [-44, 37, 35, 7, Math.PI / 2],
      [-18, 59, 42, 7, 0.13], [32, 63, 29, 7, -0.12],
      [54, 41, 31, 6, Math.PI / 2], [55, -29, 42, 7, Math.PI / 2],
      [-32, -52, 23, 7, 0.08], [36, -50, 23, 7, 0.05],
      [-25, 21, 19, 10], [30, 38, 15, 8], [26, -29, 17, 9],
    ],
    sites: [['gate', 13, -52, 16, 7], ['stone', -13, 42, 16, 10]],
    districts: [],
  },
}

export const landmarks = {
  bowl: 'Яма для добычи с чёрными плитами по краям. Отсюда Хранительница раздаёт куски.',
  caves: 'На входах стоят отпечатки рук хозяев.',
  westCaves: 'Низкие входы у западного подхода к лагерю.',
  hillCaves: 'Ряд пещер над поляной Углукиша.',
  meadow: 'Здесь Ургла пересчитывает полянных, а на жердях сушатся тряпки.',
  kettles: 'Над котлами Ватаги Котла висят верёвки с узлами.',
  stores: 'Сюда приносят мешки и припасы для котловой слободы.',
  gate: 'Каменная кладка ворот крепости, стоявшей здесь до троллей.',
  stone: 'Каменный стол у старой ватаги. Рядом плита с отпечатком и спуск к первой Миске.',
}

export const campFor = (id) => camps[id]

function rectangle(x, y, length, width, angle = 0) {
  const c = Math.cos(angle), s = Math.sin(angle)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [
    x + u * length / 2 * c - v * width / 2 * s,
    y + u * length / 2 * s + v * width / 2 * c,
  ])
}

function ring(points) {
  const rounded = points.map((point) => point.map((n) => Math.round(n * 100) / 100))
  return [...rounded, rounded[0]]
}

function roadAngle(x, y, roads) {
  let distance = 48, angle = 0
  for (const [, points] of roads) {
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i]
      const dx = bx - ax, dy = by - ay
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
      const gap = Math.hypot(x - ax - t * dx, y - ay - t * dy)
      if (gap >= distance) continue
      distance = gap
      angle = Math.atan2(dy, dx)
    }
  }
  return angle - Math.round(angle / (Math.PI / 2)) * (Math.PI / 2)
}

export default function makePlan({ provId }) {
  const camp = campFor(provId)
  const buildings = (camp.remains ?? []).map((r) => rectangle(...r))
  for (const [x, y, count, step, length, width] of camp.rows ?? []) {
    for (let i = 0; i < count; i++) {
      const cx = x + i * step, cy = y + Math.sin(i * 1.8) * 1.8
      buildings.push(rectangle(cx, cy, length * (0.85 + (i % 3) * 0.06),
        width * (0.85 + (i % 4) * 0.05), roadAngle(cx, cy, camp.roads) + Math.sin(i) * 0.08))
    }
  }
  const prisms = camp.sites.map(([, ...shape]) => rectangle(...shape))
  return {
    type: 'FeatureCollection', provId,
    features: [
      { type: 'Feature', id: 'values', generator: 'gleuderoff-organic', roadWidth: 5, towerRadius: 2 },
      { type: 'Polygon', id: 'earth', coordinates: [ring(rectangle(0, 0, 420, 360))] },
      { type: 'GeometryCollection', id: 'roads', geometries: camp.roads.map(([width, coordinates]) => ({ type: 'LineString', width, coordinates })) },
      { type: 'MultiPolygon', id: 'buildings', coordinates: buildings.map((r) => [ring(r)]) },
      { type: 'MultiPolygon', id: 'prisms', coordinates: prisms.map((r) => [ring(r)]) },
      { type: 'GeometryCollection', id: 'districts', geometries: camp.districts.map(([name, fill, [x0, y0, x1, y1]]) => ({
        type: 'Polygon', name, ru: name, fill, coordinates: [ring([[x0, y0], [x1, y0], [x1, y1], [x0, y1]])],
      })) },
      { type: 'Feature', id: 'landmarks', items: camp.sites.map(([key], i) => ({ name: uglukNames[key], b: buildings.length + i })) },
    ],
  }
}

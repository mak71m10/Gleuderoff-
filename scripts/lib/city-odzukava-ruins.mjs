// Спецплан руин Сококихары (1164): без жилых домов, без стен, без полей и кварталов.
// Только цоколь имперского форта, обвалившийся мол, линия приливных камней, подъездная дорога,
// маленькая каменистая площадка-двор перед фортом и надломленный 18-метровый причал у уреза.

const ring = (pts) => [...pts, pts[0]]
const rect = (cx, cy, ux, uy, L, W) =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [
    cx + ((a * L) / 2) * ux - ((b * W) / 2) * uy,
    cy + ((a * L) / 2) * uy + ((b * W) / 2) * ux,
  ])

const DEFAULT_LANDMARKS = [
  'Цоколь имперского форта Сококихары',
  'Обвалившийся мол Сококихары',
  'Линия приливных камней Сококихары',
]

export default function buildSokokiharaRuins(c, sea) {
  const axis = c.grow?.axis ?? (sea != null ? (270 - sea * 180 + 360) % 360 : 95)
  const a = (axis * Math.PI) / 180
  const ca = Math.cos(a)
  const sa = Math.sin(a)
  // Перевод из локальных координат (u вдоль берега, v > 0 к морю) в GeoJSON (y вверх)
  const T = (r) =>
    r.map(([u, v]) => [
      +(u * ca - v * sa).toFixed(2),
      +(-(u * sa + v * ca)).toFixed(2),
    ])
  const poly = (list) => list.map((r) => [ring(T(r))])
  const lines = (list) => list.map((m) => ({ type: 'LineString', width: m.w, coordinates: T(m.r) }))

  const D = 14
  const U = 115
  const E = 900
  const fade = (u) => Math.min(1, Math.max(0, (U - Math.abs(u)) / (0.28 * U)))
  const shoreV = (u) => D + fade(u) * (2.2 * Math.sin(u / 26 + 0.7) + 1.1 * Math.sin(u / 13 + 2.1))

  const shorePts = []
  for (let u = -U; u <= U; u += 10) shorePts.push([u, shoreV(u)])
  const water = [[[-E, D], ...shorePts, [E, D], [E, D + E], [-E, D + E]]]

  // Три каменных руинных объекта (медианная площадь ~62.1 м² -> 1:1 масштаб в city3d и city-check)
  const fortPlinth = rect(0, -22, 1, 0, 13.5, 11)
  const moleAngle = 0.34
  const collapsedMole = rect(-36, 3.5, Math.cos(moleAngle), Math.sin(moleAngle), 13.5, 4.6)
  const rocksAngle = -0.14
  const tideRocks = rect(34, 4.5, Math.cos(rocksAngle), Math.sin(rocksAngle), 12, 4.6)
  const prisms = [fortPlinth, collapsedMole, tideRocks]

  // Маленькая каменистая площадка-двор перед фортом и одна сухая подъездная дорога
  const yard = rect(0, -4.5, 1, 0, 3.1, 3.1)
  const roads = [
    {
      r: [
        [26, -115],
        [22, -80],
        [18, -45],
        [16, -22],
        [11, -9],
        [1.5, -4.5],
      ],
      w: 4.5,
    },
  ]

  // Надломленный 18-метровый причал у уреза воды
  const svPier = shoreV(-12)
  const planks = [
    {
      r: [
        [-12, +(svPier - 4.5).toFixed(2)],
        [-11.5, +(svPier + 13.5).toFixed(2)],
      ],
      w: 3.2,
    },
  ]

  const lmNames = c.landmarks?.length
    ? c.landmarks.slice(0, 3).map(([name]) => name)
    : DEFAULT_LANDMARKS
  const fixedLm = lmNames.map((name, b) => ({ name, b }))

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'values',
        ...(c.provId != null ? { provId: c.provId } : {}),
        roadWidth: 4.5,
        towerRadius: 7,
        wallThickness: 8,
        riverWidth: 18,
        generator: 'gleuderoff-odzukava-ruins',
      },
      {
        type: 'Polygon',
        id: 'earth',
        coordinates: [ring(T([[-E, -E], [E, -E], [E, E], [-E, E]]))],
      },
      { type: 'GeometryCollection', id: 'roads', geometries: lines(roads) },
      { type: 'GeometryCollection', id: 'walls', geometries: [] },
      { type: 'GeometryCollection', id: 'rivers', geometries: [] },
      { type: 'GeometryCollection', id: 'planks', geometries: lines(planks) },
      { type: 'GeometryCollection', id: 'bridges', geometries: [] },
      { type: 'MultiPolygon', id: 'buildings', coordinates: [] },
      { type: 'MultiPolygon', id: 'prisms', coordinates: poly(prisms) },
      { type: 'MultiPolygon', id: 'squares', coordinates: poly([yard]) },
      { type: 'MultiPolygon', id: 'greens', coordinates: [] },
      { type: 'MultiPolygon', id: 'fields', coordinates: [] },
      { type: 'MultiPoint', id: 'trees', coordinates: [] },
      { type: 'GeometryCollection', id: 'districts', geometries: [] },
      { type: 'MultiPolygon', id: 'water', coordinates: poly(water) },
      { type: 'Feature', id: 'landmarks', items: fixedLm },
    ],
  }
}

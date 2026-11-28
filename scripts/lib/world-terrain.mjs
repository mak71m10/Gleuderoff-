// Извлечение локального патча рельефа из карты мира (terrain.png) для 2D-планов и 3D-городов.
// Одна точка карты мира = 400 м (KM_PER_UNIT = 0.4). terrain.png: 4096x2336 при мире 8192x4672 (k = 0.5 px/ед.).
import sharp from 'sharp'

let cache = null

export async function loadWorldTerrain(worldWidth = 8192) {
  if (cache) return cache
  const { data, info } = await sharp('resources/default-world/maps/terrain.png').raw().toBuffer({ resolveWithObject: true })
  cache = { data, w: info.width, h: info.height, ch: info.channels, k: info.width / worldWidth }
  return cache
}

/** Билинейное чтение канала R (высота 0..255), G (биом) и A (суша >= 128) в координатах мира (wx, wy) */
export function sampleTerrain(t, wx, wy) {
  const fx = Math.max(0, Math.min(t.w - 1.001, wx * t.k))
  const fy = Math.max(0, Math.min(t.h - 1.001, wy * t.k))
  const ix = Math.floor(fx), iy = Math.floor(fy)
  const ux = fx - ix, uy = fy - iy
  const at = (x, y, c) => t.data[(y * t.w + x) * t.ch + c]
  const bil = (c) =>
    (at(ix, iy, c) * (1 - ux) + at(ix + 1, iy, c) * ux) * (1 - uy) +
    (at(ix, iy + 1, c) * (1 - ux) + at(ix + 1, iy + 1, c) * ux) * uy
  return {
    h: bil(0),
    cls: Math.round(at(Math.round(fx), Math.round(fy), 1) / 40),
    land: bil(3) >= 128
  }
}

/**
 * Компактный патч рельефа вокруг точки (wx, wy) в мире.
 * gridN=33, stepW=1.4 ед. мира (=560 м) -> покрывает 17.92 x 17.92 км вокруг города (и сам город, и 3D-горизонт).
 */
export async function extractTerrainPatch(wx, wy, worldWidth = 8192, gridN = 33, stepW = 1.4) {
  const t = await loadWorldTerrain(worldWidth)
  const half = (gridN - 1) / 2
  const h = new Array(gridN * gridN)
  const land = new Array(gridN * gridN)
  for (let j = 0; j < gridN; j++) {
    for (let i = 0; i < gridN; i++) {
      const x = wx + (i - half) * stepW
      const y = wy + (j - half) * stepW
      const s = sampleTerrain(t, x, y)
      h[j * gridN + i] = +s.h.toFixed(1)
      land[j * gridN + i] = s.land ? 1 : 0
    }
  }
  const center = sampleTerrain(t, wx, wy)
  return {
    wx: +wx.toFixed(1),
    wy: +wy.toFixed(1),
    mPerWorld: 400,
    gridN,
    stepW,
    h0: +center.h.toFixed(1),
    cls: center.cls,
    h,
    land
  }
}

export type P2 = [number, number]
export type V3 = [number, number, number]

export interface BucketLike {
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, rot?: number): void
  cyl(x: number, y: number, z: number, r: number, h: number, n: number, col: string, r2?: number, cap?: boolean, rot?: number): void
  quad(a: V3, b: V3, d: V3, e: V3, col: string, k?: number): void
  tri(a: V3, b: V3, d: V3, col: string, k?: number, uva?: number[]): void
}

export interface ChunkLike {
  solid: BucketLike
  roof: BucketLike
  glow: BucketLike
}

export interface StylePalette {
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

export interface CustomMonInfo {
  i: number
  kind: string
  name: string
  x: number
  z: number
  rot: number
  L: number
  W: number
  y: number
}

export interface CityCustomCtx {
  seedName: string
  style: string
  st: StylePalette
  W: number
  H: number
  k: number
  center: P2
  radius: number
  detail: number
  mobile: boolean
  hasWater: boolean
  DECK: number
  N: number
  blds: { d: number; special: boolean; r: P2[] }[]
  squares: P2[][]
  dists: P2[][]
  waters: P2[][]
  rivers: { r: P2[]; w: number }[]
  roads: { r: P2[]; w: number }[]
  bridges: { a: P2; ux: number; uz: number; L: number; w: number; ya: number; yb: number }[]
  walls: { r: P2[]; w: number }[]
  marks: Map<number, string>
  heightAt: (x: number, z: number) => number
  gridAt: (x: number, z: number) => number
  fillPoly: (r: P2[], v: number) => void
  fillLine: (r: P2[], w: number, v: number) => void
  blockProp: (x: number, z: number, rad: number) => void
  chunkAt: (x: number, z: number) => ChunkLike
  smokeSrc: V3[]
  glows: number[]
  sunGlints: number[]
  addClimb: (ax: number, az: number, bx: number, bz: number, w: number, ya: number, yb: number) => void
  rng: (seed: number) => () => number
  hashOf: (s: string) => number
  mixHex: (a: string, b: string, t: number) => string
  centerOf: (r: P2[]) => P2
  areaOf: (r: P2[]) => number
  pointIn: (p: P2, r: P2[]) => boolean
  obbOf: (r: P2[]) => { ux: number; uz: number; cx: number; cz: number; L: number; W: number }
}

export interface Country3dModule {
  customMonSize?: (name: string, N: number, style: string) => [number, number] | null
  buildCustomLandmark?: (ctx: CityCustomCtx, m: CustomMonInfo) => number | null
  buildCountryFeatures: (ctx: CityCustomCtx) => void
}
